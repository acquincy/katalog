import { isLocalOnly } from "./origin";

/**
 * Cloudflare Turnstile: whether a person is asking, checked before an email is sent to an
 * address someone typed. Without it one computer could use up the day's emails, or send
 * ours to strangers. Not used on your own machine unless its keys are set. GATE: IDEA-WP-22-19
 */
export type HumanAction = "sign-up" | "reset-password";

export async function isHuman(token: unknown, action: HumanAction, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET?.trim();
  if (!secret) {
    if (process.env.VERCEL) throw new Error("TURNSTILE_SECRET is not set: see .env.example");
    return true;
  }
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const site = process.env.KATALOG_PUBLIC_URL?.trim();
  if (!site || (process.env.VERCEL && isLocalOnly(site))) throw new Error("KATALOG_PUBLIC_URL is not set: see .env.example");
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`answered ${response.status}`);
    const result = (await response.json()) as { success?: boolean; action?: string; hostname?: string; "error-codes"?: string[] };
    if (result["error-codes"]?.some((code) => code.endsWith("-input-secret"))) console.error("Turnstile does not know TURNSTILE_SECRET");
    return result.success === true && result.action === action && sameSite(result.hostname, new URL(site).hostname);
  } catch (err) {
    console.error("Turnstile could not be asked", (err as Error).message);
    return false;
  }
}

const bare = (host: string) => host.replace(/^www\./, "");
const sameSite = (host: string | undefined, site: string) => host !== undefined && bare(host) === bare(site);
