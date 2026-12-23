import type { Source } from "./source";

/**
 * How Katalog itself is doing, for its owner. Pure: what the numbers mean, with the database
 * left to lib/server/db/metrics.ts. GATE: IDEA-WP-22-20
 */

/** Whole weeks, so a period never has one weekend more than the one it is compared with. */
export const PERIODS = [
  { days: 7, label: "7 days" },
  { days: 28, label: "4 weeks" },
  { days: 84, label: "12 weeks" },
] as const;

export type PeriodDays = (typeof PERIODS)[number]["days"];

export const periodFrom = (value: unknown): PeriodDays => PERIODS.find((p) => String(p.days) === value)?.days ?? 7;

/** Full days only: `now` is the period up to last midnight, `before` the one before it. */
export type Pulse = {
  now: number;
  before: number;
  /** so far today, not part of `now` */
  today: number;
  /** false while Katalog has not been counting for both periods */
  comparable: boolean;
};

export type Trend = "early" | "up" | "down" | "flat";

/**
 * Whether a number really moved. Small counts jump about by chance, so a change only counts
 * when it is bigger than chance would often make it: 10 then 13 is "about the same".
 */
export function trendOf({ now, before, comparable }: Pulse): Trend {
  const sum = now + before;
  if (!comparable || sum < 10) return "early";
  if (Math.abs(now - before) < 1.5 * Math.sqrt(sum)) return "flat";
  return now > before ? "up" : "down";
}

export function trendWords(pulse: Pulse): string {
  const trend = trendOf(pulse);
  if (trend === "early") return "Too early to compare";
  if (trend === "flat") return `About the same (was ${pulse.before.toLocaleString("en-NG")})`;
  const change = pulse.before === 0 ? "" : ` ${Math.round((Math.abs(pulse.now - pulse.before) / pulse.before) * 100)}%`;
  return `${trend === "up" ? "Up" : "Down"}${change} (was ${pulse.before.toLocaleString("en-NG")})`;
}

export type Verdict = { state: "Growing" | "Slipping" | "Mixed" | "Steady" | "Too early to tell"; up: string[]; down: string[] };

/** One word for all of it, and which numbers made it so. */
export function verdictOf(pulses: { label: string; pulse: Pulse }[]): Verdict {
  const having = (t: Trend) => pulses.filter((p) => trendOf(p.pulse) === t).map((p) => p.label);
  const [up, down, flat] = [having("up"), having("down"), having("flat")];
  const state = up.length && down.length ? "Mixed" : up.length ? "Growing" : down.length ? "Slipping" : flat.length ? "Steady" : "Too early to tell";
  return { state, up, down };
}

export type FunnelStep = { label: string; count: number };

/** The step where the most people stopped, when enough reached the one before it to say. */
export function biggestDrop(steps: FunnelStep[]): number | null {
  let worst: number | null = null;
  let most = 0;
  for (let i = 1; i < steps.length; i++) {
    const lost = steps[i - 1].count - steps[i].count;
    if (steps[i - 1].count >= 10 && lost > most) [worst, most] = [i, lost];
  }
  return worst;
}

export const share = (part: number, whole: number) => (whole === 0 ? "0%" : `${Math.round((part / whole) * 100)}%`);

export type Bar = { from: string; to: string; count: number };

/** One bar a day, or one a week for the long period. `last` is the last full day, YYYY-MM-DD. */
export function bars(counts: Record<string, number>, last: string, days: PeriodDays): Bar[] {
  const size = days > 28 ? 7 : 1;
  const end = Date.parse(`${last}T00:00:00Z`);
  const day = (back: number) => new Date(end - back * 86_400_000).toISOString().slice(0, 10);
  return Array.from({ length: days / size }, (_, i) => {
    const back = days - (i + 1) * size; // how many days before `last` this bar ends
    const inside = Array.from({ length: size }, (_, d) => day(back + size - 1 - d));
    return { from: inside[0], to: inside[size - 1], count: inside.reduce((sum, d) => sum + (counts[d] ?? 0), 0) };
  });
}

export type ShopLine = { id: string; name: string; slug: string };

export type Metrics = {
  days: PeriodDays;
  /** the last full day in Lagos */
  last: string;
  /** the first day anything a customer did was counted; null = nothing yet */
  countingSince: string | null;
  reached: Pulse;
  visitors: Pulse;
  sellers: Pulse;
  active: Pulse;
  daily: { visitors: Record<string, number>; reached: Record<string, number> };
  /** these, `sources`, `top` and `problems` take in today as well */
  customerSteps: FunnelStep[];
  /** front page and sign-ups started, then how far the sellers who joined in this period have got */
  sellerSteps: FunnelStep[];
  /** of sellers who joined 2 weeks to 12 weeks ago, how many worked on their shop in their second week */
  cameBack: { joined: number; back: number };
  /** null until there are two weeks of counts to say so */
  quiet: { count: number; shops: (ShopLine & { lastSeen: string })[] } | null;
  /** most visitors first, the unknown last */
  sources: { source: Source; visitors: number; reached: number }[];
  top: (ShopLine & { visitors: number; reached: number })[];
  totals: { sellers: number; shops: number; products: number; shared: number };
  problems: { errors: number; reported: number };
};
