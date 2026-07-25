import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// This route exists because GitHub Actions' own cron scheduler delays runs by
// 2-6 hours and drops them outright for new/quiet repos, which made the 8am
// member export miss every morning. Vercel's cron (proven reliable by
// send-daily) does the timekeeping instead, and GitHub is only the worker: we
// ping the workflow_dispatch API and the run starts within seconds. No member
// data flows through here, this is purely a start button.
//
// vercel.json fires this at 12:05 AND 13:05 UTC so 8am ET survives DST with no
// edits: in summer 12:05 = 8:05am ET (sends) and 13:05 dedups; in winter 12:05
// = 7:05am ET (the workflow's own 8-10:59am ET window guard skips it) and
// 13:05 = 8:05am ET sends. The export's per-day Resend idempotency key
// collapses any double-trigger to one email.

const GITHUB_REPO = "promptadvisers/skool-member-export";
const DAILY_WORKFLOW = "daily.yml";
const WEEKLY_WORKFLOW = "weekly_digest.yml";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // local/dev convenience when no secret is configured
  const header = req.headers.get("authorization");
  const qs = new URL(req.url).searchParams.get("secret");
  return header === `Bearer ${secret}` || qs === secret;
}

function isMondayInToronto(): boolean {
  const weekday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    weekday: "short",
  }).format(new Date());
  return weekday === "Mon";
}

async function dispatchWorkflow(
  workflow: string,
  pat: string
): Promise<{ workflow: string; status: number; ok: boolean }> {
  const res = await fetch(
    `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        // GitHub's API rejects requests without a User-Agent.
        "User-Agent": "founders-sprint-cron-trigger",
      },
      // No inputs: an unforced dispatch keeps the workflow's own time-window
      // guard and canonical per-day idempotency key in effect.
      body: JSON.stringify({ ref: "main" }),
    }
  );
  // 204 No Content is GitHub's success response for a dispatch.
  return { workflow, status: res.status, ok: res.status === 204 };
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pat = process.env.SKOOL_EXPORT_GH_PAT;
  if (!pat) {
    return NextResponse.json(
      { error: "SKOOL_EXPORT_GH_PAT is not configured." },
      { status: 503 }
    );
  }

  const results = [await dispatchWorkflow(DAILY_WORKFLOW, pat)];
  // The dormancy digest only goes out Mondays; its workflow has its own
  // Monday-morning guard too, this check just avoids burning a pointless
  // Actions run the other six days.
  if (isMondayInToronto()) {
    results.push(await dispatchWorkflow(WEEKLY_WORKFLOW, pat));
  }

  const allOk = results.every((r) => r.ok);
  // A non-200 here surfaces in Vercel's cron logs; the export repo's watchdog
  // (daily verdict email to Mark) remains the end-to-end backstop.
  return NextResponse.json(
    { dispatched: results },
    { status: allOk ? 200 : 502 }
  );
}
