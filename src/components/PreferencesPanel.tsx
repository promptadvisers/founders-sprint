"use client";

import { useState } from "react";

export default function PreferencesPanel(props: {
  id: string;
  email: string;
  goal: string;
  initialEnabled: boolean;
  initialRemoved: boolean;
}) {
  const [enabled, setEnabled] = useState(props.initialEnabled);
  const [removed, setRemoved] = useState(props.initialRemoved);
  const [busy, setBusy] = useState(false);

  async function call(action: "enable" | "disable" | "remove") {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: props.id, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (action === "remove") setRemoved(true);
        else setEnabled(Boolean(data.emails_enabled));
      }
    } finally {
      setBusy(false);
    }
  }

  if (removed) {
    return (
      <>
        <h1 className="display mb-4 text-[clamp(1.9rem,4vw,2.6rem)] text-ink">
          You&rsquo;re removed.
        </h1>
        <p className="mb-7 leading-relaxed text-ink-dim">
          No more emails, and your spot is freed. The work is still there whenever you
          want to come back.
        </p>
        <button onClick={() => call("enable")} disabled={busy} className="btn-ember">
          {busy ? "Bringing you back…" : "Actually, bring me back"}
        </button>
      </>
    );
  }

  return (
    <>
      <h1 className="display mb-3 text-[clamp(1.9rem,4vw,2.6rem)] text-ink">
        Your daily email is{" "}
        <span className={enabled ? "text-ember" : "text-ink-dim"}>
          {enabled ? "on" : "paused"}
        </span>
        .
      </h1>

      <p className="label mb-2 mt-7">Your commitment</p>
      <p
        className="mb-8 pl-4 text-lg leading-snug text-ink"
        style={{ borderLeft: "2px solid var(--color-ember)" }}
      >
        {props.goal}
      </p>

      {/* on/off toggle */}
      <div className="mb-6 flex items-center justify-between border border-line p-5">
        <div>
          <p className="text-ink">Daily email</p>
          <p className="text-sm text-ink-dim">
            {enabled ? "Arriving every morning" : "Paused, nothing will send"}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={enabled}
          disabled={busy}
          onClick={() => call(enabled ? "disable" : "enable")}
          className={`relative h-8 w-14 shrink-0 border transition-colors ${
            enabled ? "border-ember bg-ember" : "border-line bg-transparent"
          }`}
        >
          <span
            className={`absolute top-1 h-5 w-5 transition-all ${
              enabled ? "left-8 bg-[#160b05]" : "left-1 bg-ink-faint"
            }`}
          />
        </button>
      </div>

      <button
        onClick={() => call("remove")}
        disabled={busy}
        className="text-sm text-ink-dim underline underline-offset-4 transition-colors hover:text-ember"
      >
        Remove me from the sprint completely
      </button>
    </>
  );
}
