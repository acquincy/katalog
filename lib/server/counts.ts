import type { Step } from "../count";
import type { Source } from "../source";
import { database, type Query } from "./db/client";

/** Daily totals, table daily_counts. No row is ever about a person. GATE: IDEA-WP-22-20 */

const TODAY = "(now() AT TIME ZONE 'Africa/Lagos')::date";
const ADD = "ON CONFLICT (day, event, shop_id, source) DO UPDATE SET hits = daily_counts.hits + 1";

/** What a customer did in a shop. A seller looking at their own shop is not a customer. */
export async function countInShop(q: Query, slug: string, steps: Step[], sellerId: string | null, source: Source = "unknown"): Promise<void> {
  await q(
    `INSERT INTO daily_counts (day, event, shop_id, source, hits)
     SELECT ${TODAY}, e.event, s.id, CASE WHEN e.event IN ('visit', 'reached') THEN $4 ELSE '' END, 1
       FROM unnest($2::text[]) AS e(event), shop_slugs u JOIN shops s ON s.id = u.shop_id
      WHERE u.slug = $1 AND s.seller_id IS DISTINCT FROM $3::uuid
     ${ADD}`,
    [slug.toLowerCase(), [...new Set(steps)], sellerId, source],
  );
}

type SiteEvent = "front" | "sign_up" | "share" | "error";

/** One more of something that happened on the site, or to one shop. */
export async function countOne(q: Query, event: SiteEvent, shopId: string | null = null): Promise<void> {
  await q(`INSERT INTO daily_counts (day, event, shop_id, hits) VALUES (${TODAY}, $1, $2::uuid, 1) ${ADD}`, [event, shopId]);
}

/** For use beside real work, which a failed count must never undo or slow down. */
export async function tryCount(event: SiteEvent, shopId?: string): Promise<void> {
  try {
    await countOne((await database()).query, event, shopId);
  } catch (err) {
    console.error("count failed", (err as Error).message);
  }
}
