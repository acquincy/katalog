import Link from "next/link";
import { changeWords, percent, PERIODS, ratio, type Change, type FunnelStep, type Kind, type Metrics, type PeriodDays } from "@/lib/metrics";
import { SOURCES } from "@/lib/source";
import { cn } from "@/lib/utils";

/** The pieces of the owner's front page. GATE: IDEA-WP-22-20 */

const n = (value: number) => value.toLocaleString("en-NG");

export function PeriodPicker({ days }: { days: PeriodDays }) {
  return (
    <nav aria-label="Period" className="flex rounded-lg border bg-card p-0.5">
      {PERIODS.map((p) => (
        <Link
          key={p.days}
          href={p.days === 7 ? "/admin" : `/admin?days=${p.days}`}
          aria-label={`${p.days} days`}
          aria-current={p.days === days ? "true" : undefined}
          className={cn(
            "relative flex h-8 items-center rounded-md px-3 text-[13px] font-semibold outline-none after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:ring-2 focus-visible:ring-ring",
            p.days === days ? "bg-ink text-white" : "hover:bg-secondary",
          )}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}

/** Dark when the move is bigger than luck, pale when it may not be. */
export function ChangeMark({ change, kind }: { change: Change; kind: Kind }) {
  const way = !change || change.by === 0 ? "" : change.by > 0 ? "▲" : "▼";
  return (
    <span className={cn("text-xs font-semibold whitespace-nowrap tabular-nums", change?.sure ? "text-ink" : "text-muted-foreground/80")}>
      {way && (
        <>
          <span aria-hidden className="text-[9px]">{way} </span>
          <span className="sr-only">{way === "▲" ? "up " : "down "}</span>
        </>
      )}
      {changeWords(change, kind)}
    </span>
  );
}

export function Card({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("min-w-0 rounded-lg border bg-card p-4", className)}>
      <h2 className="mb-3 font-sans text-[15px] leading-tight font-bold tracking-normal">{title}</h2>
      {children}
    </section>
  );
}

type Row = { key: string; label: React.ReactNode; bar?: number; cells: React.ReactNode[] };

/** Every list on the page: a name, sometimes a bar, then numbers. */
export function NumberTable({ heads, rows }: { heads?: string[]; rows: Row[] }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">No data</p>;
  return (
    <table className="w-full text-sm">
      {heads && (
        <thead>
          <tr className="text-xs text-muted-foreground">
            {heads.map((h, i) => (
              <th key={h} scope="col" className={cn("pb-1.5 font-medium", i === 0 ? "text-left" : "pl-3 text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row" className="w-full max-w-0 py-1.5 text-left font-medium">
              <span className="block truncate">{r.label}</span>
              {r.bar !== undefined && (
                <span aria-hidden className="mt-1 block h-1.5 rounded-r-[3px] bg-muted">
                  <span className="block h-full rounded-r-[3px] bg-primary" style={{ width: `${r.bar * 100}%` }} />
                </span>
              )}
            </th>
            {r.cells.map((cell, i) => (
              <td key={i} className={cn("min-w-12 pl-3 text-right align-top leading-8 whitespace-nowrap tabular-nums", i === 0 ? "font-bold" : "text-muted-foreground")}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Each step as a share of the first, the way Shopify works out its rates. */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const first = steps[0].count;
  const most = Math.max(...steps.map((s) => s.count));
  return (
    <NumberTable
      rows={(most === 0 ? [] : steps).map((s, i) => ({
        key: s.label,
        label: s.label,
        bar: s.count / most,
        cells: [n(s.count), i > 0 && s.count <= first ? percent(ratio(s.count, first)) : ""],
      }))}
    />
  );
}

export function Sources({ rows }: { rows: Metrics["sources"] }) {
  const most = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <NumberTable
      heads={["", "Visitors", "Conv."]}
      rows={rows.map((r) => ({ key: r.source, label: SOURCES[r.source], bar: r.visitors / most, cells: [n(r.visitors), percent(ratio(r.buyers, r.visitors))] }))}
    />
  );
}

const shopLink = (id: string, name: string) => (
  <Link href={`/admin/shops/${id}`} className="underline-offset-4 hover:underline">
    {name}
  </Link>
);

export function TopShops({ rows }: { rows: Metrics["top"] }) {
  return (
    <NumberTable
      heads={["", "Buyers", "Visitors", "Conv."]}
      rows={rows.map((s) => ({ key: s.id, label: shopLink(s.id, s.name), cells: [n(s.buyers), n(s.visitors), percent(ratio(s.buyers, s.visitors))] }))}
    />
  );
}

export function QuietShops({ quiet }: { quiet: Metrics["quiet"] }) {
  return (
    <NumberTable heads={["", "Days"]} rows={(quiet?.shops ?? []).map((s) => ({ key: s.id, label: shopLink(s.id, s.name), cells: [n(s.idle)] }))} />
  );
}

export function Stats({ rows, narrow }: { rows: { label: string; value: string; href?: string }[]; narrow: boolean }) {
  return (
    <dl className={cn("grid grid-cols-2 content-around gap-x-4 gap-y-5 rounded-lg border bg-card p-4 sm:grid-cols-4", narrow ? "lg:col-span-2" : "lg:col-span-3 lg:grid-cols-8")}>
      {rows.map(({ label, value, href }) => (
        <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
          <dt className="text-xs text-muted-foreground">
            {href ? (
              <Link href={href} className="underline underline-offset-4 hover:text-ink">
                {label}
              </Link>
            ) : (
              label
            )}
          </dt>
          <dd className="text-xl leading-tight font-bold tracking-[-0.02em] tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The only words on the page, folded away. */
const MEANS: [string, string][] = [
  ["Visitors", "Browsers that opened a shop, once a day per shop"],
  ["Add to cart", "Added to cart ÷ visitors"],
  ["Buyers", "Tapped BUY, Chat or the phone number. Not payments"],
  ["Conversion", "Buyers ÷ visitors"],
  ["Active sellers", "Changed or shared their shop"],
  ["Match rate", "Shops with a buyer ÷ shops open"],
  ["Code sent", "Sign-up form sent and code emailed"],
  ["Abandoned", "Carts where BUY was never tapped"],
  ["Week 2", "New sellers who worked on their shop in week 2"],
  ["Quiet", "No visitor and no change for 2 weeks"],
  ["Unknown", "The app did not say. Mostly copied links"],
  ["▲ ▼", "Full days, against the same weekdays before. Pale = may be luck"],
];

export function Meanings() {
  return (
    <details className="mt-4 text-[13px]">
      <summary className="w-fit cursor-pointer rounded-md py-1 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">Definitions</summary>
      <dl className="mt-2 grid gap-x-8 gap-y-1.5 md:grid-cols-2">
        {MEANS.map(([word, means]) => (
          <div key={word} className="flex gap-3">
            <dt className="w-28 shrink-0 font-semibold">{word}</dt>
            <dd className="text-muted-foreground">{means}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
