import { Resend } from "resend";

const FROM = process.env.SPRINT_FROM_EMAIL ?? "Founders Sprint <sprint@aiexpertnetwork.com>";
const REPLY_TO = process.env.SPRINT_REPLY_TO;

let cached: Resend | null = null;
function client(): Resend {
  if (cached) return cached;
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set.");
  cached = new Resend(key);
  return cached;
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<string> {
  const { data, error } = await client().emails.send({
    from: FROM,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    ...(REPLY_TO ? { replyTo: REPLY_TO } : {}),
  });
  if (error) throw new Error(`Resend: ${error.message}`);
  return data?.id ?? "";
}
