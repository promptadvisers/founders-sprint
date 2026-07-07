import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase admin client (service role).
 * Never import this into a Client Component.
 */
let cached: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

/**
 * Cohort stats for the landing page. Returns null if the DB isn't reachable.
 * `left` is null when the sprint is uncapped.
 */
export async function getStats(): Promise<{
  joined: number;
  capacity: number;
  left: number | null;
} | null> {
  const { CAPACITY, IS_CAPPED } = await import("./sprint");
  try {
    const { count } = await supabaseAdmin()
      .from("participants")
      .select("*", { count: "exact", head: true })
      .neq("status", "unsubscribed");
    const joined = count ?? 0;
    return {
      joined,
      capacity: CAPACITY,
      left: IS_CAPPED ? Math.max(0, CAPACITY - joined) : null,
    };
  } catch {
    return null;
  }
}

export type Participant = {
  id: string;
  email: string;
  name: string | null;
  goal: string;
  timezone: string | null;
  sprint_start_date: string; // YYYY-MM-DD
  status: "active" | "completed" | "unsubscribed";
  emails_enabled: boolean;
  consent_at: string | null;
  last_sent_day: number;
  created_at: string;
  unsubscribed_at: string | null;
};
