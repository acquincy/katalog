import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../files";
import { uuidv7 } from "../ids";
import type { Mail } from "./templates";

/**
 * The only way the web app sends an email: Resend, from the business address in
 * KATALOG_EMAIL_FROM. Without a key on your own machine, nothing is sent and each email is
 * saved under .data/web/outbox to open instead. Addresses and codes are never logged.
 * GATE: IDEA-WP-22-19
 */
export class EmailError extends Error {}

export async function sendEmail(to: string, mail: Mail, options: { replyTo?: string } = {}): Promise<void> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.KATALOG_EMAIL_FROM?.trim();
  if (!key || !from) {
    if (process.env.VERCEL) throw new EmailError("RESEND_API_KEY or KATALOG_EMAIL_FROM is not set");
    return saveLocally(to, mail);
  }
  const replyTo = options.replyTo ?? process.env.KATALOG_EMAIL_REPLY_TO?.trim();
  const body = JSON.stringify({ from, to: [to], subject: mail.subject, text: mail.text, html: mail.html, ...(replyTo ? { reply_to: replyTo } : {}) });
  // The same key on both tries, so a slow first answer never means two emails.
  const idempotencyKey = uuidv7();
  for (let attempt = 1; ; attempt++) {
    const answer = await post(key, body, idempotencyKey);
    if (answer === "sent") return;
    if (!answer.retry || attempt === 2) throw new EmailError(answer.why);
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
}

async function post(key: string, body: string, idempotencyKey: string): Promise<"sent" | { why: string; retry: boolean }> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
        "User-Agent": "web-app/1.0",
      },
      body,
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) return "sent";
    // name only ("validation_error"): the message can repeat the address
    const { name } = (await response.json().catch(() => ({}))) as { name?: string };
    const quota = name?.endsWith("quota_exceeded") ?? false;
    return { why: `Resend answered ${response.status} ${name ?? ""}`.trim(), retry: !quota && (response.status === 429 || response.status >= 500) };
  } catch (err) {
    return { why: `Resend could not be reached (${(err as Error).name})`, retry: true };
  }
}

async function saveLocally(to: string, mail: Mail): Promise<void> {
  const dir = path.join(/*turbopackIgnore: true*/ DATA_DIR, "outbox");
  await fs.mkdir(dir, { recursive: true });
  const name = uuidv7();
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ dir, `${name}.html`), mail.html, "utf8");
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ dir, `${name}.txt`), `To: ${to}\nSubject: ${mail.subject}\n\n${mail.text}\n`, "utf8");
  console.info(`email not sent (no RESEND_API_KEY): saved as outbox/${name}.txt`);
}
