import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Empty } from "@/components/admin/parts";
import { biggestDrop, PERIODS, share, trendOf, trendWords, type FunnelStep, type Metrics, type PeriodDays, type Pulse, type Verdict } from "@/lib/metrics";
import { SOURCES } from "@/lib/source";
import { cn } from "@/lib/utils";

/** The pieces of the owner's front page. GATE: IDEA-WP-22-20 */

const n = (value: number) => value.toLocaleString("en-NG");

export function PeriodPicker({ days }: { days: PeriodDays }) {
  return (
    <nav aria-label="Period" className="flex gap-1.5">
      {PERIODS.map((p) => (
        <Link
          key={p.days}
          href={p.days === 7 ? "/admin" : `/admin?days=${p.days}`}
          aria-current={p.days === days ? "true" : undefined}
          className={cn(
            "relative flex h-9 items-center rounded-full px-3.5 text-sm font-semibold outline-none after:absolute after:inset-x-0 after:-inset-y-1 focus-visible:ring-2 focus-visible:ring-ring",
            p.days === days ? "bg-ink text-white" : "ink-line bg-card hover:bg-secondary",
          )}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}

const list = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

export function VerdictCard({ verdict, period, note }: { verdict: Verdict; period: string; note?: string }) {
  return (
    <section className="sticker rounded-xl bg-primary p-5 text-white md:p-6">
      <p className="text-sm font-semibold">{period}</p>
      <p className="mt-2 font-heading text-3xl leading-none font-extrabold tracking-[-0.04em] md:text-4xl">{verdict.state}</p>
      {verdict.up.length > 0 && <p className="mt-3 text-[15px]">Up: {list(verdict.up)}</p>}
      {verdict.down.length > 0 && <p className={cn("text-[15px]", verdict.up.length ? "mt-1" : "mt-3")}>Down: {list(verdict.down)}</p>}
      {note && <p className="mt-3 text-[15px]">{note}</p>}
    </section>
  );
}

export function PulseTile({ label, hint, pulse }: { label: string; hint: string; pulse: Pulse }) {
  const trend = trendOf(pulse);
  const Arrow = trend === "up" ? ArrowUp : trend === "down" ? ArrowDown : null;
  return (
    <li className="sticker flex min-w-0 flex-col rounded-xl bg-card p-4">
      <h2 className="font-sans text-sm leading-snug font-bold tracking-normal">{label}</h2>
      <p className="mt-2 font-heading text-3xl leading-none font-extrabold tracking-[-0.04em] tabular-nums">{n(pulse.now)}</p>
      <p className={cn("mt-2 flex items-start gap-1 text-sm leading-snug", Arrow ? "font-semibold" : "text-muted-foreground")}>
        {Arrow && <Arrow aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2.6} />}
        {trendWords(pulse)}
      </p>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">{n(pulse.today)} today so far</p>
      <p className="mt-auto pt-3 text-[13px] leading-snug text-muted-foreground">{hint}</p>
    </li>
  );
}

/** How far people get, one row a step. The step where most of them stop is named. */
export function Funnel({ steps, empty }: { steps: FunnelStep[]; empty: string }) {
  const most = Math.max(...steps.map((s) => s.count));
  if (most === 0) return <Empty>{empty}</Empty>;
  const drop = biggestDrop(steps);
  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">Today included. % is out of the step before</p>
      <ol className="grid gap-3">
        {steps.map((step, i) => (
          <li key={step.label}>
            <div className="flex items-baseline justify-between gap-3 text-[15px]">
              <span className="min-w-0">{step.label}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {n(step.count)}
                {i > 0 && steps[i - 1].count > 0 && step.count <= steps[i - 1].count && (
                  <span className="ml-2 inline-block w-10 text-right font-normal text-muted-foreground">{share(step.count, steps[i - 1].count)}</span>
                )}
                {(i === 0 || steps[i - 1].count === 0 || step.count > steps[i - 1].count) && <span aria-hidden className="ml-2 inline-block w-10" />}
              </span>
            </div>
            <div aria-hidden className="mt-1 h-2.5 rounded-r-[4px] bg-muted">
              <div className="h-full rounded-r-[4px] bg-primary" style={{ width: `${(step.count / most) * 100}%` }} />
            </div>
            {i === drop && (
              <p className="mt-1.5 w-fit rounded-full bg-ink px-2.5 py-0.5 text-[13px] font-semibold text-white">
                Most stop before this: {n(steps[i - 1].count - step.count)}
              </p>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}

/** Which apps bring visitors, and which of those bring buyers. */
export function Sources({ rows }: { rows: Metrics["sources"] }) {
  const all = rows.reduce((sum, r) => sum + r.visitors, 0);
  if (all === 0) return <Empty>No visitors with a source yet</Empty>;
  return (
    <>
      <table className="w-full text-[15px]">
        <thead className="text-left text-sm text-muted-foreground">
          <tr>
            <th className="pb-2 font-normal">From</th>
            <th className="pb-2 pl-3 text-right font-normal">Visitors</th>
            <th className="pb-2 pl-3 text-right font-normal">Share</th>
            <th className="pb-2 pl-3 text-right font-normal">Buyers</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r.source}>
              <th scope="row" className="py-2 text-left font-semibold">
                {SOURCES[r.source]}
              </th>
              <td className="pl-3 text-right tabular-nums">{n(r.visitors)}</td>
              <td className="pl-3 text-right text-muted-foreground tabular-nums">{share(r.visitors, all)}</td>
              <td className="pl-3 text-right font-semibold tabular-nums">{n(r.reached)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[13px] leading-snug text-muted-foreground">Today included. Unknown is mostly copied links: the app did not say.</p>
    </>
  );
}

export function Facts({ rows }: { rows: { label: string; value: React.ReactNode; href?: string }[] }) {
  return (
    <dl className="divide-y divide-border">
      {rows.map(({ label, value, href }) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-2.5 text-[15px] first:pt-0 last:pb-0">
          <dt className="min-w-0">
            {href ? (
              <Link href={href} className="underline-offset-4 hover:underline">
                {label}
              </Link>
            ) : (
              label
            )}
          </dt>
          <dd className="shrink-0 font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
