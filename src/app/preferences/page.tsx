import { supabaseAdmin } from "@/lib/supabase";
import PreferencesPanel from "@/components/PreferencesPanel";

export const dynamic = "force-dynamic";

type SP = Promise<{ [k: string]: string | string[] | undefined }>;

export default async function PreferencesPage({ searchParams }: { searchParams: SP }) {
  const { u } = await searchParams;
  const id = typeof u === "string" ? u : "";

  let participant: {
    id: string;
    email: string;
    goal: string;
    emails_enabled: boolean;
    status: string;
  } | null = null;

  if (id) {
    try {
      const { data } = await supabaseAdmin()
        .from("participants")
        .select("id, email, goal, emails_enabled, status")
        .eq("id", id)
        .single();
      participant = data;
    } catch {
      participant = null;
    }
  }

  return (
    <main className="relative z-10 flex min-h-[100dvh] items-center justify-center px-6 py-16">
      <div className="w-full max-w-[460px]">
        <p className="label mb-8 text-ember">Founders Sprint / your emails</p>

        {!participant ? (
          <>
            <h1 className="display mb-4 text-[clamp(1.9rem,4vw,2.6rem)] text-ink">
              We couldn&rsquo;t find that.
            </h1>
            <p className="leading-relaxed text-ink-dim">
              This manage link looks broken or already removed. Reply to any email and
              we&rsquo;ll sort it out.
            </p>
          </>
        ) : (
          <PreferencesPanel
            id={participant.id}
            email={participant.email}
            goal={participant.goal}
            initialEnabled={participant.emails_enabled && participant.status !== "unsubscribed"}
            initialRemoved={participant.status === "unsubscribed"}
          />
        )}
      </div>
    </main>
  );
}
