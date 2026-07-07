import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function page(title: string, body: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
  body{margin:0;background:#0b0a09;color:#efe7d6;font-family:Helvetica,Arial,sans-serif;
    display:flex;min-height:100dvh;align-items:center;justify-content:center;text-align:center;padding:24px}
  .k{font-family:'Courier New',monospace;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#9b8f78;margin-bottom:18px}
  h1{font-size:28px;font-weight:700;letter-spacing:-0.02em;margin:0 0 12px}
  p{color:#9b8f78;font-size:15px;line-height:1.6;max-width:34ch;margin:0 auto}
  .e{color:#fb4d1a}
</style></head><body><div>
  <div class="k">Founders Sprint</div>${body}
</div></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("u");
  if (!id) return page("Unsubscribe", `<h1>Missing link</h1><p>This unsubscribe link is incomplete.</p>`);

  try {
    const supabase = supabaseAdmin();
    await supabase
      .from("participants")
      .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
      .eq("id", id);
  } catch {
    return page("Unsubscribe", `<h1>Something broke</h1><p>We couldn't process that just now. Reply to any email and we'll sort it.</p>`);
  }

  return page(
    "Unsubscribed",
    `<h1>The emails will <span class="e">stop</span>.</h1><p>You're off the daily Founders Sprint list. No hard feelings. The work is still there when you want it.</p>`
  );
}
