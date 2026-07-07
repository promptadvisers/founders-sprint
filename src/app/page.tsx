import SignupForm from "@/components/SignupForm";
import { getStats } from "@/lib/supabase";

const LEDGER = Array.from({ length: 15 }, (_, i) => i);

export const dynamic = "force-dynamic";

function statusLine(
  stats: { joined: number; capacity: number; left: number | null } | null
): string {
  if (stats?.left != null) return `${stats.left} / ${stats.capacity} spots left`;
  if (stats && stats.joined > 0) return `${stats.joined} building`;
  return "Early AI‑dopters / 15 days";
}

export default async function Home() {
  const stats = await getStats();

  return (
    <main className="relative z-10 flex min-h-[100dvh] flex-col">
      {/* top bar */}
      <header className="flex h-16 items-center justify-between border-b border-line px-6 lg:px-12">
        <span className="label text-ink">Founders Sprint</span>
        <span className="label hidden sm:block">{statusLine(stats)}</span>
      </header>

      {/* hero split */}
      <div className="grid flex-1 lg:grid-cols-[1.05fr_0.95fr]">
        {/* left — the commitment */}
        <section className="flex flex-col justify-center px-6 py-10 lg:px-12 lg:py-0">
          <div className="w-full max-w-[560px]">
            <p className="label rise d1 mb-5 text-ember">June 13 / 15&#8209;day build sprint</p>

            <h1 className="display rise d2 mb-5 text-[clamp(2.1rem,4.5vw,3.5rem)] text-ink">
              Ship something <span className="text-ember">real</span> in 15 days.
            </h1>

            <p className="rise d3 mb-6 max-w-[42ch] text-base leading-relaxed text-ink-dim">
              Every morning, one email. It knows your goal, hands you the next AI
              move, and roasts your excuses.
            </p>

            <SignupForm />
          </div>
        </section>

        {/* right — the ledger */}
        <aside className="relative flex min-h-[52vh] flex-col justify-between overflow-hidden border-t border-line bg-paper-2/40 p-8 lg:min-h-0 lg:border-l lg:border-t-0 lg:p-12">
          {/* ghost numeral */}
          <div
            aria-hidden
            className="ghost-num pointer-events-none absolute -right-[3vw] bottom-[-6vh] hidden select-none text-[46vh] lg:block"
          >
            15
          </div>

          {/* sample of the daily email */}
          <div className="rise d5 relative z-10">
            <p className="label mb-4">What lands in your inbox</p>
            <div className="max-w-[420px] border border-line bg-panel/70 p-6 backdrop-blur-sm">
              <div className="mb-4 flex items-center justify-between">
                <span className="mono text-xs tracking-[0.2em] text-ember">DAY 07 / 15</span>
                <span className="mono text-xs text-ink-faint">06:02</span>
              </div>
              <p className="mb-4 text-[1.02rem] leading-snug text-ink">
                &ldquo;Three days of &lsquo;research&rsquo; is just hiding. Today&rsquo;s
                move: open Claude Code in planning mode, point it at your notes, and
                have it draft the landing page so you can ship it by noon.&rdquo;
              </p>
              <span className="mono text-xs text-ink-dim">The Sprint</span>
            </div>
          </div>

          {/* 15-day ledger */}
          <div className="rise d6 relative z-10 mt-10">
            <div className="mb-3 flex items-center justify-between">
              <span className="label">The 15&#8209;day ledger</span>
              <span className="mono text-xs text-ink-faint tnum">01 &rarr; 15</span>
            </div>
            <div className="flex gap-1.5">
              {LEDGER.map((i) => (
                <span
                  key={i}
                  className={`h-9 flex-1 ${i < 4 ? "bg-ember" : "bg-line"}`}
                />
              ))}
            </div>
            <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-ink-faint">
              Accountability, one playful roast, and a real AI tip every single day.
            </p>
          </div>
        </aside>
      </div>

      {/* footer */}
      <footer className="flex flex-col gap-2 border-t border-line px-6 py-5 sm:flex-row sm:items-center sm:justify-between lg:px-12">
        <span className="label">Run by {process.env.NEXT_PUBLIC_SPRINT_HOST ?? "you"}</span>
        <span className="text-xs text-ink-faint">
          15 mornings. One thing shipped. Turn it off anytime.
        </span>
      </footer>
    </main>
  );
}
