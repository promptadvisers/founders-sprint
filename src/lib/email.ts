import { TOTAL_DAYS } from "./sprint";

const COMMUNITY_URL =
  process.env.SKOOL_COMMUNITY_URL ?? "https://www.skool.com/earlyaidopters";

const C = {
  paper: "#0b0a09",
  panel: "#131008",
  ink: "#efe7d6",
  dim: "#9b8f78",
  faint: "#5a513f",
  line: "#2b2418",
  ember: "#fb4d1a",
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function bodyToHtml(text: string): string {
  return esc(text)
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 18px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:${C.ink}">${p.replace(/\n/g, "<br>")}</p>`
    )
    .join("");
}

function layout(opts: {
  preheader: string;
  dayLabel: string;
  innerHtml: string;
  manageUrl: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const { preheader, dayLabel, innerHtml, manageUrl, ctaLabel, ctaUrl } = opts;
  const cta =
    ctaLabel && ctaUrl
      ? `<tr><td style="padding:8px 0 4px">
           <a href="${ctaUrl}" style="display:inline-block;background:${C.ember};color:#160b05;font-family:'Courier New',monospace;font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;text-decoration:none;padding:14px 26px">${ctaLabel} &rarr;</a>
         </td></tr>`
      : "";

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"></head>
<body style="margin:0;padding:0;background:${C.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}">
<tr><td align="center" style="padding:40px 20px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${C.panel};border:1px solid ${C.line}">
    <tr><td style="padding:30px 34px 0">
      <table role="presentation" width="100%"><tr>
        <td style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${C.dim}">Founders Sprint</td>
        <td align="right" style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:2px;color:${C.ember}">${esc(dayLabel)}</td>
      </tr></table>
      <div style="height:1px;background:${C.line};margin:18px 0 26px"></div>
    </td></tr>
    <tr><td style="padding:0 34px 26px">
      ${innerHtml}
      <table role="presentation" cellpadding="0" cellspacing="0">${cta}</table>
    </td></tr>
    <tr><td style="padding:22px 34px 30px;border-top:1px solid ${C.line}">
      <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:${C.faint}">
        You opted into the 15-day Founders Sprint. One email a day until you ship.<br>
        <a href="${manageUrl}" style="color:${C.dim};text-decoration:underline">Turn off or manage your emails</a>
      </p>
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

export function renderDaily(opts: {
  name: string | null;
  day: number;
  total: number;
  bodyText: string;
  manageUrl: string;
}): { html: string; text: string } {
  const { day, total, bodyText, manageUrl } = opts;
  const dayLabel = `Day ${String(day).padStart(2, "0")} / ${total}`;
  const html = layout({
    preheader: bodyText.replace(/\n+/g, " ").slice(0, 110),
    dayLabel,
    innerHtml: bodyToHtml(bodyText),
    manageUrl,
    ctaLabel: "Post today's progress",
    ctaUrl: COMMUNITY_URL,
  });
  const text = `${dayLabel}\n\n${bodyText}\n\nPost today's progress: ${COMMUNITY_URL}\n\nTurn off or manage your emails: ${manageUrl}`;
  return { html, text };
}

export function renderWelcome(opts: {
  name: string | null;
  goal: string;
  total?: number;
  manageUrl: string;
}): { subject: string; html: string; text: string } {
  const total = opts.total ?? TOTAL_DAYS;
  const first = opts.name ? opts.name.split(/\s+/)[0] : "founder";
  const inner = `
    <p style="margin:0 0 18px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:${C.ink}">${esc(first)}, you're in. The clock starts now.</p>
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.dim}">Your commitment</p>
    <p style="margin:0 0 20px;font-family:Georgia,serif;font-size:21px;line-height:1.35;color:${C.ink};border-left:2px solid ${C.ember};padding-left:16px">${esc(opts.goal)}</p>
    <p style="margin:0 0 18px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:${C.ink}">For the next ${total} mornings, one email lands in this inbox. It knows that goal and it will not let you coast. Some days it nudges. Some days it roasts. Every day it asks the same question. What did you ship?</p>
    <p style="margin:0 0 22px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:${C.ink}">Day 1 lands tomorrow morning. Today, just tell someone what you're building.</p>`;
  const html = layout({
    preheader: `The clock starts now. ${total} days to ship: ${opts.goal}`,
    dayLabel: `Day 00 / ${total}`,
    innerHtml: inner,
    manageUrl: opts.manageUrl,
    ctaLabel: "Tell the community",
    ctaUrl: COMMUNITY_URL,
  });
  const text = `${first}, you're in. The clock starts now.\n\nYour commitment:\n${opts.goal}\n\nFor the next ${total} mornings, one email lands here. It knows that goal and it will not let you coast. Every day it asks the same question. What did you ship?\n\nDay 1 lands tomorrow. Today, tell someone what you're building: ${COMMUNITY_URL}\n\nTurn off or manage your emails: ${opts.manageUrl}`;
  return { subject: `you're in. ${total} days starts now`, html, text };
}
