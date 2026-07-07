export const TOTAL_DAYS = Number(process.env.SPRINT_TOTAL_DAYS ?? 15);

// 0 (or unset) = uncapped. Set SPRINT_CAPACITY to a number to turn on scarcity.
export const CAPACITY = Number(process.env.SPRINT_CAPACITY ?? 0);
export const IS_CAPPED = CAPACITY > 0;

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "http://localhost:3000";

/** UTC midnight of a date value, as ms. */
function utcMidnight(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Day number of the sprint for a participant.
 * Signup day = Day 1. Returns >TOTAL_DAYS once the sprint is over.
 */
export function dayNumber(startDate: string | Date, now: Date = new Date()): number {
  const start = typeof startDate === "string" ? new Date(startDate) : startDate;
  const diff = utcMidnight(now) - utcMidnight(start);
  return Math.floor(diff / 86_400_000) + 1;
}

/** Narrative phase, drives the tone of the daily email. */
export function phaseFor(day: number, total: number = TOTAL_DAYS): string {
  const pct = day / total;
  if (day <= 1) return "kickoff";
  if (pct <= 0.2) return "ignition";
  if (pct <= 0.6) return "grind";
  if (pct < 0.93) return "crunch";
  return "finish";
}

export function todayISO(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
