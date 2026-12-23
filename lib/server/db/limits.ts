import { createHash } from "node:crypto";
import type { Query } from "./client";

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * Counts one more try and says whether it is still allowed. Counted in the database, before
 * the slow work: many servers run at once on Vercel, and many tries at once must not slip by.
 */
export async function allow(q: Query, what: string, who: string, most: number, minutes: number, by = 1): Promise<boolean> {
  const [row] = await q<{ hits: number }>(
    `INSERT INTO rate_limits (key, hits, reset_at) VALUES ($1, $3::int, now() + make_interval(mins => $2::int))
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN rate_limits.reset_at <= now() THEN $3::int ELSE rate_limits.hits + $3::int END,
       reset_at = CASE WHEN rate_limits.reset_at <= now() THEN excluded.reset_at ELSE rate_limits.reset_at END
     RETURNING hits`,
    [`${what}:${sha256(who)}`, minutes, by],
  );
  return row.hits <= most;
}

export type Limit = [what: string, who: string, most: number, minutes: number];

/**
 * Several limits, the caller's own first. It stops at the first one that says no, so someone
 * who is over their own limit cannot go on using up one that other people share.
 */
export async function allowAll(q: Query, limits: Limit[]): Promise<boolean> {
  for (const limit of limits) if (!(await allow(q, ...limit))) return false;
  return true;
}

/** Counters whose time is up. Skips any being counted right now. */
export async function clearOldLimits(q: Query): Promise<void> {
  await q("DELETE FROM rate_limits WHERE key IN (SELECT key FROM rate_limits WHERE reset_at < now() LIMIT 5000 FOR UPDATE SKIP LOCKED)");
}

export async function forget(q: Query, what: string, who: string): Promise<void> {
  await q("DELETE FROM rate_limits WHERE key = $1", [`${what}:${sha256(who)}`]);
}
