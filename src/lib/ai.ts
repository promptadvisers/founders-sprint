import { phaseFor } from "./sprint";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.OPENROUTER_MODEL ?? "anthropic/claude-sonnet-4.6";

export type DailyEmail = { subject: string; body: string };

const HOST = process.env.SPRINT_HOST_NAME ?? "the program host";
const COMMUNITY = process.env.SPRINT_COMMUNITY_NAME
  ? `the ${process.env.SPRINT_COMMUNITY_NAME}`
  : "their";

const SYSTEM = `You are "The Sprint", the daily voice of a 15-day build-in-public program run by ${HOST} for ${COMMUNITY} community. Your readers are founders and operators trying to actually ship one thing in 15 days using AI.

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

Return ONLY a JSON object: {"subject": "...", "body": "..."} with \\n for line breaks in body. No markdown headers, no preamble.`;

/** A 15-day build arc so the daily tip progresses instead of repeating. */
function focusForDay(day: number, total: number): string {
  const pct = day / total;
  if (day <= 1) return "Clarify the smallest shippable version and set up the workspace. Tip should be about scoping with AI or spinning up the repo/project fast.";
  if (pct <= 0.2) return "Plan and scaffold. Tip should be about using planning mode or an agent to generate the skeleton, not hand-building everything.";
  if (pct <= 0.45) return "Build the core. Tip should be about delegating real chunks of the build to Claude Code or Codex and reviewing the output.";
  if (pct <= 0.6) return "Accelerate. Tip should be about subagents, MCP, parallel tasks, or automating the repetitive 80 percent.";
  if (pct <= 0.78) return "Tighten and test. Tip should be about having AI write tests, hunt edge cases, or review for bugs.";
  if (pct < 0.93) return "Polish and prepare to ship. Tip should be about deploy, docs, or a final agent-driven cleanup pass.";
  return "Ship and show it. Tip should be about launching, writing the announcement, or packaging the demo.";
}

export async function generateDailyEmail(input: {
  name: string | null;
  goal: string;
  day: number;
  totalDays: number;
}): Promise<DailyEmail> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set.");

  const { name, goal, day, totalDays } = input;
  const remaining = Math.max(0, totalDays - day);
  const phase = phaseFor(day, totalDays);

  const user = `Participant name: ${name || "founder"}
Their 15-day commitment: "${goal}"
Today is Day ${day} of ${totalDays}. ${remaining} day${remaining === 1 ? "" : "s"} left.
Phase: ${phase}.
Today's focus for the tip: ${focusForDay(day, totalDays)}

Write today's email. The useful AI/agentic tip is the centerpiece and must be specific to their commitment above. Wrap it in light accountability and one playful jab.`;

  const payload = JSON.stringify({
    model: MODEL,
    temperature: 0.85,
    max_tokens: 900,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: user },
    ],
  });
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "https://founderssprint.app",
    "X-Title": "Founders Sprint",
  };

  // Retry transient failures (rate limits, 5xx) a few times with backoff so one
  // blip doesn't leave a participant without that day's email.
  let res!: Response;
  const maxTries = 3;
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    res = await fetch(ENDPOINT, { method: "POST", headers, body: payload });
    if (res.ok) break;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === maxTries) break;
    await new Promise((r) => setTimeout(r, 500 * attempt));
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`OpenRouter ${res.status}: ${detail.slice(0, 300)}`);
  }

  const json = await res.json();
  const raw: string = json?.choices?.[0]?.message?.content ?? "";
  return parseDaily(raw, day, totalDays, goal);
}

function parseDaily(raw: string, day: number, total: number, goal: string): DailyEmail {
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const obj = JSON.parse(match[0]);
      if (obj?.subject && obj?.body) {
        return { subject: String(obj.subject).trim(), body: String(obj.body).trim() };
      }
    } catch {
      /* fall through */
    }
  }
  // Defensive fallback so the cron never sends an empty email.
  return {
    subject: `day ${day} of ${total}. one move today`,
    body: `It's Day ${day}. You said you'd ship: "${goal}".\n\nToday's move. Open Claude Code in your project, switch to planning mode, and have it break your next chunk into three agent-sized tasks before you write a line yourself. Then knock out the first one.\n\nSmall, real, today. Then post what you shipped.\n\nThe Sprint`,
  };
}
