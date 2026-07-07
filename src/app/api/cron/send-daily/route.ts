import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin, type Participant } from "@/lib/supabase";
import { generateDailyEmail } from "@/lib/ai";
import { renderDaily } from "@/lib/email";
import { sendEmail } from "@/lib/resend";
import { dayNumber, TOTAL_DAYS, SITE_URL } from "@/lib/sprint";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// How many participants to generate+send for at once. The old loop ran strictly
// one at a time, so the per-person LLM call stacked up and the function hit the
// 300s wall after ~30 people, silently dropping everyone past that point. A small
// pool clears the whole cohort well inside the limit.
const CONCURRENCY = Number(process.env.SPRINT_SEND_CONCURRENCY ?? 5);
// Stop starting new work this far before the hard limit, so in-flight sends and
// DB writes finish cleanly instead of being killed. Whatever is left is picked up
// on the next trigger (every send is idempotent), it is never lost.
const TIME_BUDGET_MS = Number(process.env.SPRINT_SEND_BUDGET_MS ?? 250_000);
// Where the daily "today's send is out" receipt goes. Unset = no receipt.
const REPORT_TO = process.env.SPRINT_REPORT_EMAIL ?? "";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // local/dev convenience when no secret is configured
  const header = req.headers.get("authorization");
  const qs = new URL(req.url).searchParams.get("secret");
  return header === `Bearer ${secret}` || qs === secret;
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Dry run generates and renders for everyone due (so we can measure real timing)
  // but never sends an email or writes to the DB. Use it to verify a run completes
  // inside the time budget without touching anyone's inbox.
  const reqUrl = new URL(req.url);
  const dryRun =
    reqUrl.searchParams.get("dry") === "1" ||
    reqUrl.searchParams.get("dryRun") === "1";
  // In dry mode, return the fully rendered html+text for the first N due people
  // so the emails can be eyeballed before any live send.
  const samplesWanted = Number(reqUrl.searchParams.get("samples") ?? 0);

  let supabase: SupabaseClient;
  try {
    supabase = supabaseAdmin();
  } catch {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const { data: participants, error } = await supabase
    .from("participants")
    .select("*")
    .eq("status", "active")
    .eq("emails_enabled", true)
    .is("unsubscribed_at", null)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Idempotency: anyone who already has a "sent" row for the day we're about to
  // send is skipped, so re-triggering the endpoint (or an overlapping run) can
  // never double-send. This leans on the unique(participant_id, day) index.
  const { data: sentRows } = await supabase
    .from("email_log")
    .select("participant_id, day")
    .eq("status", "sent");
  const alreadySent = new Set(
    (sentRows ?? []).map((r) => `${r.participant_id}:${r.day}`)
  );

  const started = Date.now();
  const results = {
    dryRun,
    active: (participants ?? []).length,
    eligible: 0,
    sent: 0,
    skipped: 0,
    completed: 0,
    failed: 0,
    deferred: 0,
    elapsed_ms: 0,
    sentByDay: {} as Record<number, number>,
    failures: [] as string[],
    would_send: [] as string[],
    samples: [] as { email: string; day: number; subject: string; html: string; text: string }[],
  };

  // Build the work list first (cheap, no network). This also marks finished
  // participants complete and counts everyone who is already current.
  const work: { p: Participant; day: number }[] = [];
  for (const p of (participants ?? []) as Participant[]) {
    const day = dayNumber(p.sprint_start_date);

    if (day < 1) {
      results.skipped++;
      continue;
    }
    if (day > TOTAL_DAYS) {
      if (!dryRun) {
        await supabase.from("participants").update({ status: "completed" }).eq("id", p.id);
      }
      results.completed++;
      continue;
    }
    if (p.last_sent_day >= day || alreadySent.has(`${p.id}:${day}`)) {
      results.skipped++;
      continue;
    }
    work.push({ p, day });
  }
  results.eligible = work.length;

  async function processOne(p: Participant, day: number): Promise<void> {
    const { subject, body } = await generateDailyEmail({
      name: p.name,
      goal: p.goal,
      day,
      totalDays: TOTAL_DAYS,
    });
    const manageUrl = `${SITE_URL}/preferences?u=${p.id}`;
    const { html, text } = renderDaily({
      name: p.name,
      day,
      total: TOTAL_DAYS,
      bodyText: body,
      manageUrl,
    });

    if (dryRun) {
      results.would_send.push(`${p.email} -> day ${day} | ${subject}`);
      if (results.samples.length < samplesWanted) {
        results.samples.push({ email: p.email, day, subject, html, text });
      }
      return;
    }

    const resendId = await sendEmail({ to: p.email, subject, html, text });

    // Upsert (not insert) so a prior "error" row for this (participant, day) is
    // promoted to "sent" instead of tripping the unique constraint.
    await supabase
      .from("email_log")
      .upsert(
        { participant_id: p.id, day, subject, resend_id: resendId, status: "sent" },
        { onConflict: "participant_id,day" }
      );

    await supabase
      .from("participants")
      .update({
        last_sent_day: day,
        ...(day >= TOTAL_DAYS ? { status: "completed" } : {}),
      })
      .eq("id", p.id);
  }

  // Bounded-concurrency worker pool over the work list, with a wall-clock budget.
  let cursor = 0;
  async function worker(): Promise<void> {
    for (;;) {
      const i = cursor++;
      if (i >= work.length) return;
      const { p, day } = work[i];

      if (Date.now() - started > TIME_BUDGET_MS) {
        // Out of time. Leave the rest for the next trigger.
        results.deferred++;
        continue;
      }

      try {
        await processOne(p, day);
        results.sent++;
        results.sentByDay[day] = (results.sentByDay[day] ?? 0) + 1;
      } catch (e) {
        results.failed++;
        results.failures.push(`${p.email}: ${(e as Error).message}`);
        if (!dryRun) {
          await supabase
            .from("email_log")
            .upsert(
              { participant_id: p.id, day, subject: "(failed)", status: "error" },
              { onConflict: "participant_id,day" }
            )
            .then(
              () => {},
              () => {}
            );
        }
      }
    }
  }

  const pool = Math.max(1, Math.min(CONCURRENCY, work.length || 1));
  await Promise.all(Array.from({ length: pool }, () => worker()));

  results.elapsed_ms = Date.now() - started;

  // Daily receipt so a human confirmation lands every day without checking
  // anything. Only fires on a real run that actually did something, so the 13:30
  // backup stays silent when the 13:00 primary already sent. Best-effort, a
  // failed receipt never fails the send run.
  if (!dryRun && REPORT_TO && (results.sent > 0 || results.failed > 0)) {
    try {
      const date = new Date().toISOString().slice(0, 10);
      const byDay =
        Object.keys(results.sentByDay)
          .map(Number)
          .sort((a, b) => a - b)
          .map((d) => `day ${d} x${results.sentByDay[d]}`)
          .join(", ") || "none";
      const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const failBlock =
        results.failed > 0
          ? `<p style="margin:0 0 12px;color:#b00020"><b>${results.failed} failed</b><br>${results.failures.map(esc).join("<br>")}</p>`
          : `<p style="margin:0 0 12px">0 failed.</p>`;
      const failText =
        results.failed > 0 ? `\nFailed ${results.failed}\n${results.failures.join("\n")}` : `\nFailed 0`;
      const subject = `Founders Sprint sent ${date}, ${results.sent} email${results.sent === 1 ? "" : "s"}${results.failed ? `, ${results.failed} FAILED` : ""}`;
      const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#1a1a1a">
<p style="margin:0 0 12px">Today's Founders Sprint emails are out.</p>
<p style="margin:0 0 12px"><b>Sent</b> ${results.sent} (${byDay})<br><b>Active subscribers</b> ${results.active}<br><b>Already current, skipped</b> ${results.skipped}<br><b>Deferred to next run</b> ${results.deferred}<br><b>Run time</b> ${Math.round(results.elapsed_ms / 1000)}s</p>
${failBlock}
<p style="margin:0 0 12px;color:#777;font-size:12px">Automated from the daily send job. Inbox placement and Resend bounces are tracked separately in Resend.</p>
</div>`;
      const text = `Today's Founders Sprint emails are out.\n\nSent ${results.sent} (${byDay})\nActive subscribers ${results.active}\nAlready current, skipped ${results.skipped}\nDeferred to next run ${results.deferred}\nRun time ${Math.round(results.elapsed_ms / 1000)}s${failText}`;
      await sendEmail({ to: REPORT_TO, subject, html, text });
    } catch {
      // receipt is best-effort
    }
  }

  return NextResponse.json({ ok: true, day_run_at: new Date().toISOString(), ...results });
}
