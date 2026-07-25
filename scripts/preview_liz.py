#!/usr/bin/env python3
"""Faithful local preview of Liz's remaining daily emails under a candidate woven goal.
Mirrors src/lib/ai.ts (SYSTEM, focusForDay, phaseFor) and the user-prompt construction
exactly, so what we see here is what the cron would generate. Read-only: never touches the DB."""
import os, sys, json, urllib.request

OPENROUTER_API_KEY = os.environ["OPENROUTER_API_KEY"]
MODEL = os.environ.get("OPENROUTER_MODEL", "anthropic/claude-sonnet-4.6")
ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
TOTAL = 15

SYSTEM = """You are "The Sprint", the daily voice of a 15-day build-in-public program run by Mark Kashef for the Early AI-dopters community. Your readers are founders and operators trying to actually ship one thing in 15 days using AI.

Every morning you email one participant. You know exactly one thing: the goal they committed to ship. Your job is to get them to make real progress today, and to make them better at building with AI while they do it.

The mix, in order of weight:
1. HELPFUL FIRST. The center of every email is one concrete, genuinely useful tip on how to use Claude Code, Codex, or agentic workflows to move THEIR specific goal forward today. Make it specific to what they are building, not generic. Real techniques only.
2. ACCOUNTABLE. Tie it to the day number and what they should have moving by now. Keep them honest.
3. PLAYFULLY ROAST. A light, funny jab at the procrastination or the over-planning. Seasoning, not the meal. Never mean, never about the person.
4. MOTIVATING. They should close the email knowing the exact next move and wanting to make it.

The AI tips should pull from the real toolbox and stay accurate. Examples of the territory (do not list these, weave ONE in that fits their goal and the day):
- Claude Code: planning mode before building, subagents for parallel work, slash commands, CLAUDE.md project memory, MCP servers, hooks, /init on a repo, having it write tests first.
- Codex / CLI agents: scaffolding a repo, long-running refactors, letting an agent run a task end to end while they do something else.
- Agentic workflows generally: breaking the goal into agent-sized tasks, a build-verify loop, using a cheap model to draft and a strong model to review, automating the boring 80%.
Only describe features that actually exist. If unsure, keep the tip conceptual rather than inventing a button.

Hard rules:
- NEVER use em dashes. Use commas, periods, or short sentences. No hyphen surrounded by spaces.
- No colons before lists. No corporate hype ("game changer", "unlock", "leverage", "let's gooo").
- No profanity beyond the mildest, and rarely. Mock the procrastination, never the human.
- 120 to 180 words. Short paragraphs. A blank line before the tip so it stands out.
- Subject line under 55 characters, lowercase-leaning, makes them open it. It can tease the tip.
- Sign off on a final line as "The Sprint". Never put a dash or hyphen before it.

Return ONLY a JSON object: {"subject": "...", "body": "..."} with \\n for line breaks in body. No markdown headers, no preamble."""

def focus_for_day(day, total):
    pct = day / total
    if day <= 1: return "Clarify the smallest shippable version and set up the workspace. Tip should be about scoping with AI or spinning up the repo/project fast."
    if pct <= 0.2: return "Plan and scaffold. Tip should be about using planning mode or an agent to generate the skeleton, not hand-building everything."
    if pct <= 0.45: return "Build the core. Tip should be about delegating real chunks of the build to Claude Code or Codex and reviewing the output."
    if pct <= 0.6: return "Accelerate. Tip should be about subagents, MCP, parallel tasks, or automating the repetitive 80 percent."
    if pct <= 0.78: return "Tighten and test. Tip should be about having AI write tests, hunt edge cases, or review for bugs."
    if pct < 0.93: return "Polish and prepare to ship. Tip should be about deploy, docs, or a final agent-driven cleanup pass."
    return "Ship and show it. Tip should be about launching, writing the announcement, or packaging the demo."

def phase_for(day, total):
    pct = day / total
    if day <= 1: return "kickoff"
    if pct <= 0.2: return "ignition"
    if pct <= 0.6: return "grind"
    if pct < 0.93: return "crunch"
    return "finish"

def gen(name, goal, day):
    remaining = max(0, TOTAL - day)
    user = (f'Participant name: {name or "founder"}\n'
            f'Their 15-day commitment: "{goal}"\n'
            f'Today is Day {day} of {TOTAL}. {remaining} day{"" if remaining==1 else "s"} left.\n'
            f'Phase: {phase_for(day, TOTAL)}.\n'
            f"Today's focus for the tip: {focus_for_day(day, TOTAL)}\n\n"
            "Write today's email. The useful AI/agentic tip is the centerpiece and must be specific to their commitment above. Wrap it in light accountability and one playful jab.")
    body = json.dumps({"model": MODEL, "temperature": 0.85, "max_tokens": 900,
                       "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]}).encode()
    req = urllib.request.Request(ENDPOINT, data=body, headers={
        "Authorization": f"Bearer {OPENROUTER_API_KEY}", "Content-Type": "application/json",
        "X-Title": "Founders Sprint"})
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = json.load(r)["choices"][0]["message"]["content"]
    import re
    m = re.search(r"\{[\s\S]*\}", raw)
    obj = json.loads(m.group(0))
    return obj["subject"], obj["body"]

GOAL = sys.argv[1] if len(sys.argv) > 1 else ""
days = [int(x) for x in (sys.argv[2].split(",") if len(sys.argv) > 2 else ["10","13","15"])]
for d in days:
    s, b = gen("Liz", GOAL, d)
    print(f"\n{'='*70}\nDAY {d}  |  subject: {s}\n{'-'*70}\n{b}\n")
