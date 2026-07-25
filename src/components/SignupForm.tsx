"use client";

import { useState } from "react";

type State = "idle" | "submitting" | "success" | "error";

const MAX = 280;

export default function SignupForm() {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<string>("");
  const [goal, setGoal] = useState("");
  const [consent, setConsent] = useState(false);
  const [committed, setCommitted] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "submitting") return;
    setState("submitting");
    setError("");

    const form = e.currentTarget;
    const fd = new FormData(form);
    const payload = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      goal: String(fd.get("goal") ?? ""),
      consent,
      timezone:
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : undefined,
    };

    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        setState("error");
        return;
      }
      setCommitted(data.goal ?? payload.goal);
      setState("success");
    } catch {
      setError("Network hiccup. Try that again.");
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <div className="rise" aria-live="polite">
        <div className="mono text-ember text-sm tracking-[0.2em] mb-5">
          DAY 01 / 15 — LOADED
        </div>
        <h2 className="display text-[clamp(2rem,4.5vw,3rem)] text-ink mb-6">
          You&rsquo;re in.
          <br />
          The clock starts now.
        </h2>
        <p className="label mb-2">Your commitment</p>
        <p
          className="text-ink text-xl leading-snug mb-7 pl-4"
          style={{ borderLeft: "2px solid var(--color-ember)", fontFamily: "var(--font-body)" }}
        >
          {committed}
        </p>
        <p className="text-ink-dim leading-relaxed max-w-[46ch]">
          A welcome email just hit your inbox. Tomorrow morning, Day 1 arrives,
          and it already knows what you said you&rsquo;d ship. It will not be
          gentle about it.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rise d4" noValidate>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="name" className="field-label label">
            Name <span className="text-ink-faint normal-case tracking-normal">(optional)</span>
          </label>
          <input id="name" name="name" type="text" className="field" placeholder="What should it call you?" autoComplete="name" />
        </div>

        <div className="grid gap-2">
          <label htmlFor="email" className="field-label label">
            Email
          </label>
          <input id="email" name="email" type="email" required className="field" placeholder="you@where-it-finds-you.com" autoComplete="email" />
        </div>

        <div className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <label htmlFor="goal" className="field-label label">
              What will you ship in 15 days?
            </label>
            <span className="mono text-xs text-ink-faint tnum">
              {goal.length}/{MAX}
            </span>
          </div>
          <textarea
            id="goal"
            name="goal"
            required
            rows={2}
            maxLength={MAX}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="field"
            placeholder="One real thing. A product, an offer, a system you can show, sell, or use."
          />
        </div>

        <label className="flex cursor-pointer select-none items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="accent-ember mt-0.5 h-4 w-4 shrink-0"
          />
          <span className="text-sm leading-relaxed text-ink-dim">
            Yes, email me the daily push for 15 days. I can turn it off anytime.
          </span>
        </label>

        {state === "error" && (
          <p className="text-ember text-sm" role="alert">
            {error}
          </p>
        )}

        <div className="grid gap-3 pt-1">
          <button
            type="submit"
            className="btn-ember"
            disabled={state === "submitting" || !consent}
          >
            {state === "submitting" ? "Locking in…" : "Lock in my 15 days"}
          </button>
          <p className="text-ink-faint text-xs leading-relaxed">
            One email every morning for 15 days. No spam, no drip funnel. Turn it off or remove yourself in one click, anytime.
          </p>
        </div>
      </div>
    </form>
  );
}
