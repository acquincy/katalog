import { isStep } from "@/lib/count";
import { isAdmin } from "@/lib/server/admin-auth";
import { countInShop, countOne } from "@/lib/server/counts";
import { query } from "@/lib/server/db/client";
import { clientIp } from "@/lib/server/request";
import { currentSeller } from "@/lib/server/seller-session";
import { isSource } from "@/lib/source";

/**
 * Where lib/count.ts reports. Anyone can call it, so these are estimates for the owner to
 * watch and nothing may be decided or charged by them. GATE: IDEA-WP-22-20
 */
const BOTS = /(?<!cu)bot|crawl|spider|headless|lighthouse/i; // Cubot is a phone

/**
 * A lid on one address flooding the numbers. Kept in memory and dropped every ten minutes, so
 * no customer's address is ever stored. Loose, because a whole phone network can share one.
 */
const MOST = 600;
const WINDOW_MS = 10 * 60_000;
let tries = new Map<string, number>();
let windowEnds = 0;

function tooMany(ip: string): boolean {
  if (Date.now() > windowEnds) {
    tries = new Map();
    windowEnds = Date.now() + WINDOW_MS;
  }
  const n = (tries.get(ip) ?? 0) + 1;
  tries.set(ip, n);
  return n > MOST;
}

function fromThisSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin"); // older phones
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

const done = () => new Response(null, { status: 204 });

export async function POST(request: Request): Promise<Response> {
  if (!fromThisSite(request) || BOTS.test(request.headers.get("user-agent") ?? "") || tooMany(await clientIp())) return done();
  const body = await request.text();
  if (body.length > 500) return done();
  let slug: unknown, steps: unknown, source: unknown;
  try {
    ({ slug, steps, source } = JSON.parse(body));
  } catch {
    return done();
  }
  if (typeof slug !== "string" || !Array.isArray(steps) || !steps.every(isStep)) return done();
  try {
    const [seller, admin] = await Promise.all([currentSeller(), isAdmin()]);
    if (admin) return done();
    if (slug) await countInShop(query, slug, steps.filter((s) => s !== "front"), seller?.id ?? null, isSource(source) ? source : "unknown");
    else if (steps.includes("front") && !seller) await countOne(query, "front");
  } catch (err) {
    console.error("count failed", (err as Error).message);
  }
  return done();
}
