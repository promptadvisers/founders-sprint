import { NextResponse } from "next/server";
import { generateDailyEmail } from "@/lib/ai";
import { TOTAL_DAYS } from "@/lib/sprint";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Dev-only: preview a generated daily email without sending it.
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }
  const url = new URL(req.url);
  const goal = url.searchParams.get("goal") ?? "Launch a SaaS landing page and get the first 10 signups";
  const day = Number(url.searchParams.get("day") ?? 1);
  const name = url.searchParams.get("name") ?? "founder";
  try {
    const email = await generateDailyEmail({ name, goal, day, totalDays: TOTAL_DAYS });
    return NextResponse.json({ day, ...email });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
