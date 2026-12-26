import type { Source } from "./source";

/**
 * Katalog's own numbers, for its owner. Pure: what each number means, with the database left to
 * lib/server/db/metrics.ts. The set follows dashboards that already exist: Shopify and WooCommerce
 * (visitors, add to cart, conversion, traffic, top lists), GA4 (the funnel), and for the seller
 * side Etsy, Stripe and a16z (active sellers, match rate, retention). Nothing here is money or
 * orders, because Katalog has neither. GATE: IDEA-WP-22-20
 */

/** Whole weeks, so a period never has one weekend more than the one it is compared with. */
export const PERIODS = [
  { days: 7, label: "7D" },
  { days: 28, label: "4W" },
  { days: 84, label: "12W" },
] as const;

export type PeriodDays = (typeof PERIODS)[number]["days"];

export const periodFrom = (value: unknown): PeriodDays => PERIODS.find((p) => String(p.days) === value)?.days ?? 7;

/** One point on the chart is a day, or a week in the long period. */
export const pointDays = (days: PeriodDays) => (days > 28 ? 7 : 1);

/**
 * One thing counted. The period ends today, so `total` and the last point include a day that is
 * not over. The change leaves today out on both sides: `now` is the full days so far, `before`
 * the same weekdays one period earlier.
 */
export type Count = {
  total: number;
  now: number;
  before: number;
  series: number[];
  previous: number[];
  /** false while Katalog has not been counting for both periods */
  comparable: boolean;
};

export type Change = {
  /** a fraction for a count (0.12 = 12% more), points for a rate (0.012 = 1.2 points more) */
  by: number;
  /** bigger than chance would often make it */
  sure: boolean;
} | null;

/** 10 then 13 is a 30% rise and may still be luck, so small moves are shown but not stressed. */
export function changeOf({ now, before, comparable }: Pick<Count, "now" | "before" | "comparable">): Change {
  if (!comparable || before === 0) return null;
  const sum = now + before;
  return { by: (now - before) / before, sure: sum >= 10 && Math.abs(now - before) >= 1.5 * Math.sqrt(sum) };
}

export function rateChange(part: Count, whole: Count): Change {
  if (!part.comparable || !whole.comparable || whole.now === 0 || whole.before === 0) return null;
  const by = part.now / whole.now - part.before / whole.before;
  const both = (part.now + part.before) / (whole.now + whole.before);
  const spread = Math.sqrt(both * (1 - both) * (1 / whole.now + 1 / whole.before));
  return { by, sure: Math.min(whole.now, whole.before) >= 10 && Math.abs(by) >= 1.5 * spread && by !== 0 };
}

/** null when there is nothing to take a share of. */
export const ratio = (part: number, whole: number): number | null => (whole === 0 ? null : part / whole);

const count = (value: number) => value.toLocaleString("en-NG");
/** 4.2%, 38%, 0% */
export function percent(value: number | null): string {
  if (value === null) return "–";
  const p = value * 100;
  return `${p > 0 && p < 10 ? p.toFixed(1).replace(/\.0$/, "") : Math.round(p)}%`;
}

export type Kind = "count" | "rate";
export const show = (value: number | null, kind: Kind) => (value === null ? "–" : kind === "rate" ? percent(value) : count(value));

export function changeWords(change: Change, kind: Kind): string {
  if (!change) return "–";
  const size = Math.abs(change.by) * 100;
  return kind === "rate" ? `${size.toFixed(1).replace(/\.0$/, "")}pt` : `${Math.round(size)}%`;
}

export type Kpi = {
  key: string;
  label: string;
  kind: Kind;
  value: number | null;
  change: Change;
  series: (number | null)[];
  /** null while there is no period before to draw */
  previous: (number | null)[] | null;
};

export function kpisOf(m: Pick<Metrics, "counts">): Kpi[] {
  const c = m.counts;
  const plain = (key: string, label: string, of: Count): Kpi => ({
    key, label, kind: "count", value: of.total, change: changeOf(of), series: of.series, previous: of.comparable ? of.previous : null,
  });
  const rate = (key: string, label: string, part: Count, whole: Count): Kpi => ({
    key, label, kind: "rate",
    value: ratio(part.total, whole.total),
    change: rateChange(part, whole),
    series: part.series.map((n, i) => ratio(n, whole.series[i])),
    previous: part.comparable && whole.comparable ? part.previous.map((n, i) => ratio(n, whole.previous[i])) : null,
  });
  return [
    plain("visitors", "Visitors", c.visitors),
    rate("cart", "Add to cart", c.carts, c.visitors),
    plain("buyers", "Buyers", c.buyers),
    rate("conversion", "Conversion", c.buyers, c.visitors),
    plain("sellers", "New sellers", c.sellers),
    plain("active", "Active sellers", c.active),
    plain("listed", "New products", c.listed),
    rate("match", "Match rate", c.matched, c.shops),
  ];
}

/** The top of the axis: a round number that halves cleanly, so the middle line has a real value. */
export function axisTop(values: (number | null)[], kind: Kind): number {
  const most = Math.max(0, ...values.map((v) => v ?? 0)) * (kind === "rate" ? 100 : 1);
  if (kind === "rate" && most > 80) return 1;
  const size = 10 ** Math.max(0, Math.ceil(Math.log10(Math.max(most, 1))) - 1);
  const steps = kind === "count" && size === 1 ? [2, 4, 6, 8, 10] : [2, 3, 4, 5, 6, 8, 10]; // half of 3 is not a count
  const top = steps.map((n) => n * size).find((n) => n >= most) ?? 10 * size;
  return kind === "rate" ? top / 100 : top;
}

const dayBefore = (day: string, back: number) => new Date(Date.parse(`${day}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);

/** The days each point covers, oldest first; `back` periods ago. */
export function pointsOf(today: string, days: PeriodDays, back = 0): { from: string; to: string }[] {
  const size = pointDays(days);
  return Array.from({ length: days / size }, (_, i) => {
    const end = days * (back + 1) - (i + 1) * size;
    return { from: dayBefore(today, end + size - 1), to: dayBefore(today, end) };
  });
}

export type FunnelStep = { label: string; count: number };
export type ShopLine = { id: string; name: string };

export type Metrics = {
  days: PeriodDays;
  /** today in Lagos, YYYY-MM-DD */
  today: string;
  /** `matched` = shops with a buyer. `shops` = shops open, at the end of each point. */
  counts: Record<"visitors" | "carts" | "buyers" | "sellers" | "active" | "listed" | "matched" | "shops", Count>;
  customerSteps: FunnelStep[];
  /** front page and codes sent, then how far the sellers who joined in this period have got */
  sellerSteps: FunnelStep[];
  /** most visitors first, the unknown last */
  sources: { source: Source; visitors: number; buyers: number }[];
  top: (ShopLine & { visitors: number; buyers: number })[];
  /** no visitor and no change for 2 weeks; null until there are two weeks of counts to say so */
  quiet: { count: number; shops: (ShopLine & { idle: number })[] } | null;
  /** of sellers who joined 2 to 12 weeks ago, how many worked on their shop in their second week */
  cameBack: { joined: number; back: number };
  /** carts where BUY was never tapped */
  carts: { filled: number; bought: number };
  totals: { sellers: number; shops: number; products: number };
  problems: { errors: number; reported: number };
};
