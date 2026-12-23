import type { FunnelStep, Metrics, PeriodDays, Pulse, ShopLine } from "../../metrics";
import type { Query } from "./client";

/**
 * Reads the owner's numbers. Every period is whole days in Lagos ending last midnight, so a
 * half-finished today never looks like a fall. It does no checking: call it behind
 * requireAdmin. GATE: IDEA-WP-22-20
 */
const day = (column: string) => `(${column} AT TIME ZONE 'Africa/Lagos')::date`;
const TODAY = day("now()");

/** $1 = days. Adds up `what` over the rows of this period, the one before, and today. */
const three = (what: (when: string) => string, on: string) => `
  ${what(`${on} >= ${TODAY} - $1::int AND ${on} < ${TODAY}`)} AS now,
  ${what(`${on} >= ${TODAY} - 2 * $1::int AND ${on} < ${TODAY} - $1::int`)} AS before,
  ${what(`${on} = ${TODAY}`)} AS today`;

/** A seller changing their shop. Signing in alone is not in the log. */
const WORKED = "a.actor_type = 'seller' AND (a.action LIKE 'shop.%' OR a.action LIKE 'product.%')";
const UP = "NOT EXISTS (SELECT 1 FROM moderation_decisions m WHERE m.target_id = s.id AND m.decision = 'taken_down')";

type Counts = { now: number; before: number; today: number };

export async function readMetrics(q: Query, days: PeriodDays): Promise<Metrics> {
  const P = [days];
  const inPeriod = (on: string) => `${on} >= ${TODAY} - $1::int AND ${on} < ${TODAY}`;
  // What is not compared with anything takes in today too, so a new site shows life at once.
  const andToday = (on: string) => `${on} >= ${TODAY} - $1::int`;

  const [[clock], events, daily, [joined], [active], [steps], [back], quiet, sources, top, [totals], [problems]] = await Promise.all([
    q<{ last: string; counting: string | null; first_seller: string | null; first_line: string | null; prev: string; fortnight: string }>(
      `SELECT (${TODAY} - 1)::text AS last, (${TODAY} - 2 * $1::int)::text AS prev, (${TODAY} - 14)::text AS fortnight,
              (SELECT min(day)::text FROM daily_counts) AS counting,
              (SELECT min(${day("created_at")})::text FROM sellers) AS first_seller,
              (SELECT min(${day("created_at")})::text FROM audit_log) AS first_line`, P),
    q<Counts & { event: string }>(
      `SELECT event, ${three((w) => `COALESCE(sum(hits) FILTER (WHERE ${w}), 0)::int`, "day")}
         FROM daily_counts WHERE day >= ${TODAY} - 2 * $1::int GROUP BY event`, P),
    q<{ event: "visit" | "reached"; day: string; hits: number }>(
      `SELECT event, day::text AS day, sum(hits)::int AS hits FROM daily_counts
        WHERE event IN ('visit', 'reached') AND ${inPeriod("day")} GROUP BY event, day`, P),
    q<Counts>(`SELECT ${three((w) => `(count(*) FILTER (WHERE ${w}))::int`, day("created_at"))} FROM sellers`, P),
    q<Counts>(
      // the log has only the first time a shop is shared; the counts have every day it was
      `WITH worked AS (
         SELECT a.actor_id AS seller, ${day("a.created_at")} AS on_day FROM audit_log a
          WHERE ${WORKED} AND ${day("a.created_at")} >= ${TODAY} - 2 * $1::int
         UNION SELECT s.seller_id::text, c.day FROM daily_counts c JOIN shops s ON s.id = c.shop_id
          WHERE c.event = 'share' AND c.day >= ${TODAY} - 2 * $1::int)
       SELECT ${three((w) => `(count(DISTINCT seller) FILTER (WHERE ${w}))::int`, "on_day")} FROM worked`, P),
    // Each step needs the ones before it. A visitor means the link got out, however it was shared.
    q<{ joined: number; shop: number; product: number; shared: number; visited: number; reached: number }>(
      `WITH one AS (
         SELECT s.id IS NOT NULL AS shop,
                EXISTS (SELECT 1 FROM products p WHERE p.shop_id = s.id)
                  OR EXISTS (SELECT 1 FROM audit_log a WHERE a.shop_id = s.id AND a.action = 'product.created') AS product,
                s.shared_at IS NOT NULL AS shared,
                EXISTS (SELECT 1 FROM daily_counts c WHERE c.shop_id = s.id AND c.event = 'visit') AS visited,
                EXISTS (SELECT 1 FROM daily_counts c WHERE c.shop_id = s.id AND c.event = 'reached') AS reached
           FROM sellers e LEFT JOIN shops s ON s.seller_id = e.id
          WHERE ${andToday(day("e.created_at"))})
       SELECT count(*)::int AS joined,
              (count(*) FILTER (WHERE shop))::int AS shop,
              (count(*) FILTER (WHERE shop AND product))::int AS product,
              (count(*) FILTER (WHERE shop AND product AND (shared OR visited)))::int AS shared,
              (count(*) FILTER (WHERE shop AND product AND visited))::int AS visited,
              (count(*) FILTER (WHERE shop AND product AND visited AND reached))::int AS reached
         FROM one`, P),
    q<{ joined: number; back: number }>(
      `SELECT count(*)::int AS joined,
              (count(*) FILTER (WHERE EXISTS (
                 SELECT 1 FROM audit_log a WHERE a.actor_id = e.id::text AND ${WORKED}
                    AND a.created_at >= e.created_at + interval '7 days' AND a.created_at < e.created_at + interval '14 days')))::int AS back
         FROM sellers e WHERE e.created_at <= now() - interval '14 days' AND e.created_at > now() - interval '84 days'`),
    q<ShopLine & { last_seen: string; total: number }>(
      `WITH seen AS (
         SELECT s.id, s.name, s.slug, GREATEST(${day("s.created_at")},
                (SELECT max(${day("a.created_at")}) FROM audit_log a WHERE a.shop_id = s.id AND a.actor_type = 'seller'),
                (SELECT max(c.day) FROM daily_counts c WHERE c.shop_id = s.id)) AS last_seen
           FROM shops s WHERE ${UP})
       SELECT id, name, slug, last_seen::text AS last_seen, (count(*) OVER ())::int AS total
         FROM seen WHERE last_seen < ${TODAY} - 14 ORDER BY last_seen DESC, name LIMIT 5`),
    q<Metrics["sources"][number]>(
      `SELECT c.source, (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'visit'), 0))::int AS visitors,
              (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'reached'), 0))::int AS reached
         FROM daily_counts c WHERE c.source <> '' AND ${andToday("c.day")}
        GROUP BY c.source ORDER BY c.source = 'unknown', visitors DESC, reached DESC, c.source`, P),
    q<ShopLine & { visitors: number; reached: number }>(
      `SELECT s.id, s.name, s.slug, (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'visit'), 0))::int AS visitors,
              (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'reached'), 0))::int AS reached
         FROM daily_counts c JOIN shops s ON s.id = c.shop_id
        WHERE c.event IN ('visit', 'reached') AND ${andToday("c.day")}
        GROUP BY s.id ORDER BY reached DESC, visitors DESC, s.name LIMIT 5`, P),
    q<Metrics["totals"]>(
      `SELECT (SELECT count(*) FROM sellers)::int AS sellers,
              (SELECT count(*) FROM shops s WHERE ${UP})::int AS shops,
              (SELECT count(*) FROM shops s WHERE ${UP} AND s.shared_at IS NOT NULL)::int AS shared,
              (SELECT count(*) FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.is_active AND ${UP}
                  AND NOT EXISTS (SELECT 1 FROM moderation_decisions m WHERE m.target_id = p.id AND m.decision = 'taken_down'))::int AS products`),
    q<{ reported: number }>("SELECT count(*)::int AS reported FROM feedback WHERE kind = 'problem' AND status IN ('new', 'looking')"),
  ]);

  const since = (first: string | null) => first !== null && first <= clock.prev;
  const pulse = (c: Counts | undefined, first: string | null): Pulse => ({
    now: c?.now ?? 0, before: c?.before ?? 0, today: c?.today ?? 0, comparable: since(first),
  });
  const event = (name: string) => events.find((e) => e.event === name);
  const sofar = (name: string) => (event(name)?.now ?? 0) + (event(name)?.today ?? 0);
  const step = (label: string, count: number): FunnelStep => ({ label, count });
  const perDay = (name: "visit" | "reached") => Object.fromEntries(daily.filter((d) => d.event === name).map((d) => [d.day, d.hits]));

  return {
    days,
    last: clock.last,
    countingSince: clock.counting,
    reached: pulse(event("reached"), clock.counting),
    visitors: pulse(event("visit"), clock.counting),
    sellers: pulse(joined, clock.first_seller),
    active: pulse(active, clock.first_line),
    daily: { visitors: perDay("visit"), reached: perDay("reached") },
    customerSteps: [
      step("Visited a shop", sofar("visit")),
      step("Looked at a product", sofar("product")),
      step("Added to cart", sofar("cart")),
      step("Tapped BUY", sofar("buy")),
    ],
    sellerSteps: [
      step("Saw the front page", sofar("front")),
      step("Started to sign up", sofar("sign_up")),
      step("Made an account", steps.joined),
      step("Opened a shop", steps.shop),
      step("Added a product", steps.product),
      step("Shared the shop", steps.shared),
      step("Got a visitor", steps.visited),
      step("Got a buyer on WhatsApp", steps.reached),
    ],
    cameBack: back,
    quiet:
      clock.counting !== null && clock.counting <= clock.fortnight
        ? { count: quiet[0]?.total ?? 0, shops: quiet.map(({ id, name, slug, last_seen }) => ({ id, name, slug, lastSeen: last_seen })) }
        : null,
    sources,
    top,
    totals,
    problems: { errors: sofar("error"), reported: problems.reported },
  };
}
