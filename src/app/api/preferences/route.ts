import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

const schema = z.object({
  id: z.string().uuid(),
  action: z.enum(["enable", "disable", "remove"]),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 422 });
  }

  const { id, action } = parsed.data;

  let supabase;
  try {
    supabase = supabaseAdmin();
  } catch {
    return NextResponse.json({ error: "Not available." }, { status: 503 });
  }

  const patch =
    action === "remove"
      ? { status: "unsubscribed" as const, emails_enabled: false, unsubscribed_at: new Date().toISOString() }
      : { emails_enabled: action === "enable" };

  const { data, error } = await supabase
    .from("participants")
    .update(patch)
    .eq("id", id)
    .select("emails_enabled, status")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Could not update." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    emails_enabled: data.emails_enabled,
    status: data.status,
  });
}
