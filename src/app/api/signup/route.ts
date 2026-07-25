import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";
import { sendEmail } from "@/lib/resend";
import { renderWelcome } from "@/lib/email";
import { SITE_URL, todayISO, CAPACITY, IS_CAPPED } from "@/lib/sprint";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().max(80).optional().or(z.literal("")),
  email: z.string().trim().toLowerCase().email("That email doesn't look right."),
  goal: z
    .string()
    .trim()
    .min(8, "Tell us what you'll actually ship.")
    .max(280, "Keep it under 280 characters."),
  timezone: z.string().trim().max(60).optional(),
  consent: z
    .boolean()
    .refine((v) => v === true, { message: "Check the box to start getting the daily email." }),
});

export async function POST(req: Request) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Check your details." },
      { status: 422 }
    );
  }

  const { email, goal } = parsed.data;
  const name = parsed.data.name ? parsed.data.name : null;
  const timezone = parsed.data.timezone ?? null;

  let supabase;
  try {
    supabase = supabaseAdmin();
  } catch {
    return NextResponse.json(
      { error: "Signups aren't live yet. The database isn't connected." },
      { status: 503 }
    );
  }

  // Capacity gate, only when scarcity is turned on (SPRINT_CAPACITY > 0).
  if (IS_CAPPED) {
    const { count } = await supabase
      .from("participants")
      .select("*", { count: "exact", head: true })
      .neq("status", "unsubscribed");
    if ((count ?? 0) >= CAPACITY) {
      return NextResponse.json(
        { error: `All ${CAPACITY} spots are taken. The cohort is full.`, full: true },
        { status: 409 }
      );
    }
  }

  const { data, error } = await supabase
    .from("participants")
    .insert({
      email,
      name,
      goal,
      timezone,
      sprint_start_date: todayISO(),
      status: "active",
      emails_enabled: true,
      consent_at: new Date().toISOString(),
      last_sent_day: 0,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { ok: true, already: true, message: "You're already locked in. Check your inbox." },
        { status: 200 }
      );
    }
    return NextResponse.json({ error: "Could not save your spot. Try again." }, { status: 500 });
  }

  const manageUrl = `${SITE_URL}/preferences?u=${data.id}`;
  try {
    const welcome = renderWelcome({ name, goal, manageUrl });
    await sendEmail({ to: email, subject: welcome.subject, html: welcome.html, text: welcome.text });
  } catch (e) {
    // Saved the participant; welcome email is best-effort.
    console.error("welcome email failed", e);
  }

  return NextResponse.json({ ok: true, goal }, { status: 200 });
}
