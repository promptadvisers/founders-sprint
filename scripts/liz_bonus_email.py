#!/usr/bin/env python3
"""Build (and optionally send) Liz's one-off bonus 'gold nuggets' email.
Renders in the Founders Sprint dark house style with monospace code boxes.
Preview by default. Pass --send to actually send via Resend (guarded)."""
import os, sys, json, html, urllib.request

TO = "liz@sweetbot.ai"
FROM = os.environ.get("SPRINT_FROM_EMAIL", "Founders Sprint <sprint@aiexpertnetwork.com>")
SUBJECT = "liz, a few power moves i kept out of the dailies"
COMMUNITY = "https://www.skool.com/earlyaidopters"
MANAGE = "https://founders-sprint.vercel.app/preferences?u=0bc10cd4-b1ee-4f51-95a3-da552ffa098f"

C = dict(paper="#0b0a09", panel="#131008", ink="#efe7d6", dim="#9b8f78",
         faint="#5a513f", line="#2b2418", ember="#fb4d1a",
         code_bg="#0f0c06", code_border="#3a2f17", code_ink="#e9d9b8")

# Content as ordered blocks. Types: p (paragraph), h (bold header), code, arrows.
BLOCKS = [
    ("p", "Hey Liz,"),
    ("p", "You said the switch made you lose the thread. You didn't lose it. You actually have one cleaner goal now, not two."),
    ("p", "The content engine and the website are the same finish line. The site is the front door, the engine is what runs behind it, and unknown to known is what happens when the two go live together. Days 1 to 7 built the engine. Day 8 on is giving it a home. Same project, one ship."),
    ("p", "Since you wrote in, here are a few moves i left out of the daily emails. These are the ones that make SweetStories feel less like a project you keep pushing and more like a machine that runs."),

    ("h", "1. Turn your engine into one command."),
    ("p", "Right now your generation steps live in your head and you re-explain them every time. Stop doing that. Make a file at .claude/commands/new-story.md, paste your full pipeline into it, and drop $ARGUMENTS where the brand input goes. Now the whole engine is one line."),
    ("code", "/new-story a cozy candle brand for tired parents"),
    ("p", "Claude runs the entire brief-and-variations pipeline from that. You just turned a prompt you retype daily into a reusable command you own."),

    ("h", "2. Run the whole catalog while you sleep."),
    ("p", "The engine does not have to go one story at a time. Put your brand inputs in a CSV, then run Claude Code straight from your terminal, no chat window open."),
    ("code", 'while IFS=, read -r brand voice audience; do\n  claude -p "Generate SweetStories briefs and three story variations for $brand. Voice: $voice. Audience: $audience. Return JSON." \\\n    --output-format json >> stories.jsonl\ndone < brands.csv'),
    ("p", "That loops your engine over every brand on the list, unattended, and writes clean JSON your site can read. Fifty brands, one command, you go make coffee."),

    ("h", "3. Give it a brand-voice guardian."),
    ("p", "Make a file at .claude/agents/brand-voice.md that looks like this."),
    ("code", "---\nname: brand-voice\ndescription: Checks stories against the SweetStories voice. Use after any draft.\ntools: Read\n---\nYou guard the SweetStories voice. Read @design.md, then flag any line that drifts and rewrite it on brand."),
    ("p", "Now a second agent reviews every draft against your actual design.md, on its own. The @design.md pulls your real brand doc into the check, so the voice rules you wrote on day 6 start enforcing themselves on day 14."),

    ("h", "4. Build fearlessly this week."),
    ("p", "Ship week is when people get scared to let the agent move fast. You don't have to be. Two nets."),
    ("arrows", [
        "Type /rewind, or tap Escape twice on an empty line, and Claude shows every step it took so you can roll the code back to any point if something goes sideways.",
        "Tap Shift+Tab until you are in plan mode before a big change, and Claude lays out the full plan and waits for your yes before it touches a file.",
    ]),
    ("p", "Let it run hard. You can always rewind."),

    ("p", "One bonus, if you want to feel like you're cheating. Give Claude eyes on your live site."),
    ("code", "claude mcp add playwright -- npx @playwright/mcp@latest"),
    ("p", "Then ask it to open your homepage, screenshot it, and click through the story cards. It QAs the real site for you while you watch."),

    ("p", "That's the kit. Pick one, run it today, post what comes out. Six days left. Plenty of time to go from unknown to known."),
    ("p", "The Sprint"),
]

def p_html(t):
    return (f'<p style="margin:0 0 18px;font-family:Helvetica,Arial,sans-serif;'
            f'font-size:16px;line-height:1.6;color:{C["ink"]}">{html.escape(t)}</p>')

def h_html(t):
    return (f'<p style="margin:24px 0 12px;font-family:Helvetica,Arial,sans-serif;'
            f'font-size:16px;font-weight:700;line-height:1.5;color:{C["ink"]}">{html.escape(t)}</p>')

def code_html(t):
    return (f'<pre style="margin:0 0 18px;padding:14px 16px;background:{C["code_bg"]};'
            f'border:1px solid {C["code_border"]};border-left:2px solid {C["ember"]};'
            f'overflow-x:auto;font-family:\'Courier New\',monospace;font-size:13px;'
            f'line-height:1.55;color:{C["code_ink"]};white-space:pre">{html.escape(t)}</pre>')

def arrows_html(lines):
    out = ['<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px">']
    for ln in lines:
        out.append(
            f'<tr><td style="padding:0 0 10px;font-family:Helvetica,Arial,sans-serif;'
            f'font-size:16px;line-height:1.6;color:{C["ink"]}">'
            f'<span style="color:{C["ember"]}">&rarr;</span> {html.escape(ln)}</td></tr>')
    out.append("</table>")
    return "".join(out)

def render_inner():
    parts = []
    for kind, val in BLOCKS:
        if kind == "p": parts.append(p_html(val))
        elif kind == "h": parts.append(h_html(val))
        elif kind == "code": parts.append(code_html(val))
        elif kind == "arrows": parts.append(arrows_html(val))
    return "".join(parts)

PREHEADER = "Four moves i left out of the daily emails. The ones that turn SweetStories into a machine."

def render_html():
    inner = render_inner()
    cta = (f'<tr><td style="padding:8px 0 4px">'
           f'<a href="{COMMUNITY}" style="display:inline-block;background:{C["ember"]};color:#160b05;'
           f"font-family:'Courier New',monospace;font-size:13px;font-weight:700;letter-spacing:1.5px;"
           f'text-transform:uppercase;text-decoration:none;padding:14px 26px">Post what you ship &rarr;</a></td></tr>')
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"></head>
<body style="margin:0;padding:0;background:{C['paper']}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{html.escape(PREHEADER)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{C['paper']}">
<tr><td align="center" style="padding:40px 20px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:{C['panel']};border:1px solid {C['line']}">
    <tr><td style="padding:30px 34px 0">
      <table role="presentation" width="100%"><tr>
        <td style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:{C['dim']}">Founders Sprint</td>
        <td align="right" style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:2px;color:{C['ember']}">Bonus drop</td>
      </tr></table>
      <div style="height:1px;background:{C['line']};margin:18px 0 26px"></div>
    </td></tr>
    <tr><td style="padding:0 34px 26px">
      {inner}
      <table role="presentation" cellpadding="0" cellspacing="0">{cta}</table>
    </td></tr>
    <tr><td style="padding:22px 34px 30px;border-top:1px solid {C['line']}">
      <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:{C['faint']}">
        A one-off extra because you wrote in. Your normal daily lands tomorrow.<br>
        <a href="{MANAGE}" style="color:{C['dim']};text-decoration:underline">Turn off or manage your emails</a>
      </p>
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>"""

def render_text():
    lines = []
    for kind, val in BLOCKS:
        if kind in ("p", "h"): lines.append(val); lines.append("")
        elif kind == "code":
            for cl in val.split("\n"): lines.append("    " + cl)
            lines.append("")
        elif kind == "arrows":
            for a in val: lines.append("-> " + a)
            lines.append("")
    lines.append(f"Post what you ship: {COMMUNITY}")
    lines.append(f"Manage your emails: {MANAGE}")
    return "\n".join(lines)

def send():
    key = os.environ["RESEND_API_KEY"]
    payload = json.dumps({"from": FROM, "to": [TO], "subject": SUBJECT,
                          "html": render_html(), "text": render_text(),
                          "reply_to": "mark@promptadvisers.com"}).encode()
    req = urllib.request.Request("https://api.resend.com/emails", data=payload,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "User-Agent": "curl/8.7.1"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            print(json.dumps(json.load(r), indent=2))
    except urllib.error.HTTPError as e:
        print("HTTP", e.code)
        print(e.read().decode())

if __name__ == "__main__":
    out = os.path.join(os.path.dirname(__file__), "liz_bonus_preview.html")
    with open(out, "w") as f:
        f.write(render_html())
    print("PREVIEW HTML:", out)
    print("\n===== PLAIN TEXT =====\n")
    print(render_text())
    if "--send" in sys.argv:
        print("\n===== SENDING VIA RESEND =====\n")
        send()
