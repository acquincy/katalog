"use client";

import { useRef, useState } from "react";
import { ChangeMark } from "@/components/admin/metrics";
import { axisTop, show, type Kpi } from "@/lib/metrics";
import { cn } from "@/lib/utils";

/** The numbers, and one chart for whichever of them is picked, as Shopify and WooCommerce do it. GATE: IDEA-WP-22-20 */
export function Board({
  kpis,
  points,
  before,
  partial,
  children,
}: {
  kpis: Kpi[];
  /** what each point covers, in words, for this period and the one before */
  points: string[];
  before: string[];
  /** the last point is today, which is not over */
  partial: boolean;
  /** what sits beside the chart */
  children: React.ReactNode;
}) {
  const [picked, setPicked] = useState(kpis[0].key);
  const chart = useRef<HTMLElement>(null);
  const kpi = kpis.find((k) => k.key === picked) ?? kpis[0];
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => (
          <button
            key={k.key}
            type="button"
            aria-pressed={k === kpi}
            onClick={() => {
              setPicked(k.key);
              // on a phone the chart is below the numbers; where it is in view already, nothing moves
              chart.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }}
            className={cn(
              "min-w-0 rounded-lg border bg-card p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-4",
              k === kpi ? "border-primary ring-1 ring-primary" : "hover:border-primary",
            )}
          >
            <span className="block truncate text-[13px] font-medium text-muted-foreground">{k.label}</span>
            <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-[28px] leading-none font-bold tracking-[-0.03em] tabular-nums">{show(k.value, k.kind)}</span>
              <ChangeMark change={k.change} kind={k.kind} />
            </span>
            <Spark values={k.series} />
          </button>
        ))}
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <section ref={chart} className="min-w-0 scroll-mb-4 rounded-lg border bg-card p-4 lg:col-span-2">
          <Chart key={kpi.key} kpi={kpi} points={points} before={before} partial={partial} />
        </section>
        {children}
      </div>
    </>
  );
}

/** The middle of a point's column, where the pointer finds it. */
const across = (i: number, n: number) => ((i + 0.5) / n) * 100;
const edgeToEdge = (i: number, n: number) => (i / (n - 1)) * 100;

/** Lines through the points that have a value; a gap where there is nothing to take a share of. */
function linePath(values: (number | null)[], top: number, { from = 0, to = values.length - 1, x = across } = {}): string {
  let path = "";
  let pen = false;
  for (let i = from; i <= to; i++) {
    const v = values[i];
    if (v === null) pen = false;
    else {
      path += `${pen ? "L" : "M"}${x(i, values.length).toFixed(2)} ${(100 - (v / top) * 100).toFixed(2)}`;
      pen = true;
    }
  }
  return path;
}

function Spark({ values }: { values: (number | null)[] }) {
  const top = Math.max(...values.map((v) => v ?? 0));
  return (
    <svg aria-hidden viewBox="0 -6 100 112" preserveAspectRatio="none" className="mt-3 h-7 w-full overflow-visible">
      <path d={linePath(values, top || 1, { x: edgeToEdge })} fill="none" stroke="var(--primary)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Chart({ kpi, points, before, partial }: { kpi: Kpi; points: string[]; before: string[]; partial: boolean }) {
  const { series, previous, kind, label } = kpi;
  const n = series.length;
  const top = axisTop([...series, ...(previous ?? [])], kind);
  const whole = partial ? n - 2 : n - 1; // up to here the days are over
  const area = series.every((v) => v !== null) ? `${linePath(series, top)}L${across(n - 1, n)} 100L${across(0, n)} 100Z` : null;
  const alone = (i: number) => series[i] !== null && (series[i - 1] ?? null) === null && (series[i + 1] ?? null) === null;
  const line = { fill: "none", strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round", vectorEffect: "non-scaling-stroke" } as const;

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-sans text-[15px] leading-tight font-bold tracking-normal">{label}</h2>
        {previous && (
          <span aria-hidden className="flex gap-3 text-xs text-muted-foreground">
            <Key className="bg-primary">Now</Key>
            <Key className="bg-[#a9a3bf]">Before</Key>
          </span>
        )}
      </figcaption>
      <div aria-hidden className="mt-4 flex">
        <div className="relative h-52 w-10 shrink-0 text-[11px] text-muted-foreground tabular-nums md:h-60">
          {[1, 0.5, 0].map((at) => (
            <span key={at} className="absolute left-0 -translate-y-1/2" style={{ top: `${100 - at * 100}%` }}>
              {show(top * at, kind)}
            </span>
          ))}
        </div>
        <div className="relative h-52 min-w-0 flex-1 md:h-60">
          {[0, 50, 100].map((at) => (
            <span key={at} className={cn("absolute inset-x-0 border-t", at === 100 && "border-ink/30")} style={{ top: `${at}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {area && <path d={area} fill="var(--primary)" opacity="0.08" />}
            {previous && <path d={linePath(previous, top)} stroke="#a9a3bf" {...line} />}
            <path d={linePath(series, top, { to: whole })} stroke="var(--primary)" {...line} />
            {partial && <path d={linePath(series, top, { from: whole })} stroke="var(--primary)" strokeDasharray="2 5" {...line} />}
          </svg>
          <div className="absolute inset-0 flex">
            {series.map((v, i) => (
              <div key={points[i]} className="group relative h-full flex-1">
                <span className="absolute inset-y-0 left-1/2 hidden border-l border-ink/40 group-hover:block" />
                {v !== null && (
                  <span
                    className={cn("absolute left-1/2 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary ring-2 ring-card group-hover:block", !alone(i) && "hidden")}
                    style={{ bottom: `${(v / top) * 100}%` }}
                  />
                )}
                <span
                  className={cn(
                    "pointer-events-none absolute top-0 z-10 hidden rounded-md bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white tabular-nums group-hover:block",
                    i < n / 2 ? "left-[calc(50%+8px)]" : "right-[calc(50%+8px)]",
                  )}
                >
                  <span className="block font-bold">{show(v, kind)}</span>
                  {points[i]}
                  {previous && (
                    <span className="mt-1 block text-white/75">
                      <b>{show(previous[i], kind)}</b> {before[i]}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div aria-hidden className="mt-2 ml-10 flex justify-between text-[11px] text-muted-foreground">
        <span>{points[0]}</span>
        <span>{points[Math.floor(n / 2)]}</span>
        <span>{points[n - 1]}</span>
      </div>
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>
            {series.map((v, i) => (
              <tr key={points[i]}>
                <th scope="row">{points[i]}</th>
                <td>{show(v, kind)}</td>
                {previous && <td>{`${show(previous[i], kind)} on ${before[i]}`}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function Key({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-0.5 w-3.5 rounded-full", className)} />
      {children}
    </span>
  );
}
