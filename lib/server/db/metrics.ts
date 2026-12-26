import { pointDays, type Count, type FunnelStep, type Metrics, type PeriodDays, type ShopLine } from "../../metrics";
import type { Query } from "./client";

/**
 * Reads the owner's numbers for the days up to and including today, in Lagos. It does no
 * checking: call it behind requireAdmin. GATE: IDEA-WP-22-20
 */
const day = (column: string) => `(${column} AT TIME ZONE 'Africa/Lagos')::date`;
const TODAY = day("now()");

/** $1 = days in the period */
const inPeriod = (on: string) => `${on} > ${TODAY} - $1::int AND ${on} <= ${TODAY}`;

/** A seller changing their shop. Signing in alone is not in the log. */
const WORKED = "a.actor_type = 'seller' AND (a.action LIKE 'shop.%' OR a.action LIKE 'product.%')";
const UP = "NOT EXISTS (SELECT 1 FROM moderation_decisions m WHERE m.target_id = s.id AND m.decision = 'taken_down')";
const hits = (event: string) => `SELECT c.day AS on_day, c.hits FROM daily_counts c WHERE c.event = '${event}'`;

export async function readMetrics(q: Query, days: PeriodDays): Promise<Metrics> {
  const P = [days];
  const size = pointDays(days);
  const points = days / size;

  /** Adds `what` up over `rows` (which have an on_day): for each point, and for the whole period. */
  async function counted(what: string, rows: string): Promise<Omit<Count, "comparable">> {
    const when = (filter: string) => `(COALESCE(${what} FILTER (WHERE ${filter}), 0))::int`;
    const found = await q<{ point: number | null; n: number; total: number; now: number; before: number }>(
      `SELECT point, COALESCE(${what}, 0)::int AS n, ${when("ago < $1")} AS total, ${when("ago > 0 AND ago < $1")} AS now, ${when("ago > $1")} AS before
         FROM (SELECT r.*, ${TODAY} - r.on_day AS ago, (${TODAY} - r.on_day) / $2::int AS point FROM (${rows}) r
                WHERE r.on_day > ${TODAY} - 2 * $1::int AND r.on_day <= ${TODAY}) x
        GROUP BY GROUPING SETS ((point), ())`, [days, size]);
    const at = new Map(found.map((r) => [r.point, r]));
    const line = (skip: number) => Array.from({ length: points }, (_, i) => at.get(skip + points - 1 - i)?.n ?? 0);
    const all = at.get(null);
    return { total: all?.total ?? 0, now: all?.now ?? 0, before: all?.before ?? 0, series: line(0), previous: line(points) };
  }

  /** Shops open at the end of each point, which the match rate is a share of. */
  async function openShops(): Promise<Omit<Count, "comparable">> {
    const found = await q<{ ago: number; n: number }>(
      `SELECT g.ago::int AS ago, (SELECT count(*) FROM shops s WHERE ${UP} AND ${day("s.created_at")} <= ${TODAY} - g.ago::int)::int AS n
         FROM (SELECT p * $2::int AS ago FROM generate_series(0, 2 * $1::int / $2::int - 1) p UNION SELECT 1 UNION SELECT $1::int + 1) g`, [days, size]);
    const at = new Map(found.map((r) => [r.ago, r.n]));
    const line = (skip: number) => Array.from({ length: points }, (_, i) => at.get((skip + points - 1 - i) * size) ?? 0);
    return { total: at.get(0) ?? 0, now: at.get(1) ?? 0, before: at.get(days + 1) ?? 0, series: line(0), previous: line(points) };
  }

  const [[clock], visitors, carts, buyers, sellers, active, listed, matched, shops, events, [steps], [back], quiet, sources, top, [totals], [problems]] = await Promise.all([
    q<{ today: string; prev: string; fortnight: string; counting: string | null; first_seller: string | null; first_line: string | null }>(
      `SELECT ${TODAY}::text AS today, (${TODAY} - 2 * $1::int + 1)::text AS prev, (${TODAY} - 14)::text AS fortnight,
              (SELECT min(day)::text FROM daily_counts) AS counting,
              (SELECT min(${day("created_at")})::text FROM sellers) AS first_seller,
              (SELECT min(${day("created_at")})::text FROM audit_log) AS first_line`, P),
    counted("sum(hits)", hits("visit")),
    counted("sum(hits)", hits("cart")),
    counted("sum(hits)", hits("reached")),
    counted("count(*)", `SELECT ${day("created_at")} AS on_day FROM sellers`),
    // the log has only the first time a shop is shared; the counts have every day it was
    counted("count(DISTINCT who)",
      `SELECT a.actor_id AS who, ${day("a.created_at")} AS on_day FROM audit_log a WHERE ${WORKED}
       UNION SELECT s.seller_id::text, c.day FROM daily_counts c JOIN shops s ON s.id = c.shop_id WHERE c.event = 'share'`),
    counted("count(*)", `SELECT ${day("a.created_at")} AS on_day FROM audit_log a WHERE a.actor_type = 'seller' AND a.action = 'product.created'`),
    counted("count(DISTINCT who)", `SELECT s.id AS who, c.day AS on_day FROM daily_counts c JOIN shops s ON s.id = c.shop_id WHERE c.event = 'reached' AND ${UP}`),
    openShops(),
    q<{ event: string; n: number }>(`SELECT event, sum(hits)::int AS n FROM daily_counts WHERE ${inPeriod("day")} GROUP BY event`, P),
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
          WHERE ${inPeriod(day("e.created_at"))})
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
    q<ShopLine & { idle: number; total: number }>(
      `WITH seen AS (
         SELECT s.id, s.name, GREATEST(${day("s.created_at")},
                (SELECT max(${day("a.created_at")}) FROM audit_log a WHERE a.shop_id = s.id AND a.actor_type = 'seller'),
                (SELECT max(c.day) FROM daily_counts c WHERE c.shop_id = s.id)) AS last_seen
           FROM shops s WHERE ${UP})
       SELECT id, name, (${TODAY} - last_seen)::int AS idle, (count(*) OVER ())::int AS total
         FROM seen WHERE last_seen < ${TODAY} - 14 ORDER BY last_seen DESC, name LIMIT 5`),
    q<Metrics["sources"][number]>(
      `SELECT c.source, (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'visit'), 0))::int AS visitors,
              (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'reached'), 0))::int AS buyers
         FROM daily_counts c WHERE c.source <> '' AND ${inPeriod("c.day")}
        GROUP BY c.source ORDER BY c.source = 'unknown', visitors DESC, buyers DESC, c.source`, P),
    q<Metrics["top"][number]>(
      `SELECT s.id, s.name, (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'visit'), 0))::int AS visitors,
              (COALESCE(sum(c.hits) FILTER (WHERE c.event = 'reached'), 0))::int AS buyers
         FROM daily_counts c JOIN shops s ON s.id = c.shop_id
        WHERE c.event IN ('visit', 'reached') AND ${inPeriod("c.day")}
        GROUP BY s.id ORDER BY buyers DESC, visitors DESC, s.name LIMIT 5`, P),
    q<Metrics["totals"]>(
      `SELECT (SELECT count(*) FROM sellers)::int AS sellers,
              (SELECT count(*) FROM shops s WHERE ${UP})::int AS shops,
              (SELECT count(*) FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.is_active AND ${UP}
                  AND NOT EXISTS (SELECT 1 FROM moderation_decisions m WHERE m.target_id = p.id AND m.decision = 'taken_down'))::int AS products`),
    q<{ reported: number }>("SELECT count(*)::int AS reported FROM feedback WHERE kind = 'problem' AND status IN ('new', 'looking')"),
  ]);

  const since = (first: string | null) => first !== null && first <= clock.prev;
  const [counting, joining, logging] = [since(clock.counting), since(clock.first_seller), since(clock.first_line)];
  const sum = (event: string) => events.find((e) => e.event === event)?.n ?? 0;
  const step = (label: string, count: number): FunnelStep => ({ label, count });

  return {
    days,
    today: clock.today,
    counts: {
      visitors: { ...visitors, comparable: counting },
      carts: { ...carts, comparable: counting },
      buyers: { ...buyers, comparable: counting },
      sellers: { ...sellers, comparable: joining },
      active: { ...active, comparable: logging },
      listed: { ...listed, comparable: logging },
      matched: { ...matched, comparable: counting },
      shops: { ...shops, comparable: counting },
    },
    customerSteps: [step("Visitors", sum("visit")), step("Viewed product", sum("product")), step("Added to cart", sum("cart")), step("Tapped BUY", sum("buy"))],
    sellerSteps: [
      step("Front page", sum("front")),
      step("Code sent", sum("sign_up")),
      step("Account", steps.joined),
      step("Shop", steps.shop),
      step("Product", steps.product),
      step("Shared", steps.shared),
      step("Visitor", steps.visited),
      step("Buyer", steps.reached),
    ],
    sources,
    top,
    quiet:
      clock.counting !== null && clock.counting <= clock.fortnight
        ? { count: quiet[0]?.total ?? 0, shops: quiet.map(({ id, name, idle }) => ({ id, name, idle })) }
        : null,
    cameBack: back,
    carts: { filled: sum("cart"), bought: sum("buy") },
    totals,
    problems: { errors: sum("error"), reported: problems.reported },
  };
}
