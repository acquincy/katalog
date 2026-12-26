import { Suspense } from "react";
import { Board } from "@/components/admin/board";
import { Card, Funnel, Meanings, PeriodPicker, QuietShops, Sources, Stats, TopShops } from "@/components/admin/metrics";
import { PanelSkeleton } from "@/components/admin/parts";
import { kpisOf, percent, periodFrom, pointDays, pointsOf, ratio } from "@/lib/metrics";
import { getMetrics } from "@/lib/server/admin";

type Search = Promise<{ days?: string | string[] }>;

export default function AdminHomePage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

const DAY = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });
const words = (day: string) => DAY.format(new Date(`${day}T00:00:00Z`));
const span = ({ from, to }: { from: string; to: string }) => (from === to ? words(from) : `${words(from)} – ${words(to)}`);

/** Is Katalog growing or failing? In numbers. GATE: IDEA-WP-22-20 */
async function Overview({ searchParams }: { searchParams: Search }) {
  const m = await getMetrics(periodFrom((await searchParams).days));
  const points = pointsOf(m.today, m.days);
  const n = (value: number) => value.toLocaleString("en-NG");
  const quiet = m.quiet !== null && m.quiet.count > 0;

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl leading-tight font-extrabold tracking-[-0.03em]">Overview</h1>
          <p className="text-[13px] text-muted-foreground tabular-nums">{span({ from: points[0].from, to: m.today })}</p>
        </div>
        <PeriodPicker days={m.days} />
      </div>

      <Board kpis={kpisOf(m)} points={points.map(span)} before={pointsOf(m.today, m.days, 1).map(span)} partial={pointDays(m.days) === 1}>
        <Card title="Traffic">
          <Sources rows={m.sources} />
        </Card>
      </Board>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Card title="Customer funnel">
          <Funnel steps={m.customerSteps} />
        </Card>
        <Card title="Seller funnel" className="md:row-span-2">
          <Funnel steps={m.sellerSteps} />
        </Card>
        <Card title="Top shops">
          <TopShops rows={m.top} />
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Stats
          narrow={quiet}
          rows={[
            { label: "Sellers", value: n(m.totals.sellers) },
            { label: "Shops", value: n(m.totals.shops), href: "/admin/shops" },
            { label: "Products", value: n(m.totals.products), href: "/admin/products" },
            { label: "Quiet shops", value: m.quiet ? n(m.quiet.count) : "–" },
            { label: "Abandoned", value: percent(ratio(m.carts.filled - m.carts.bought, m.carts.filled)) },
            { label: "Week 2", value: percent(ratio(m.cameBack.back, m.cameBack.joined)) },
            { label: "Open reports", value: n(m.problems.reported), href: "/admin/feedback" },
            { label: "Errors", value: n(m.problems.errors) },
          ]}
        />
        {quiet && (
          <Card title="Quiet shops">
            <QuietShops quiet={m.quiet} />
          </Card>
        )}
      </div>
      <Meanings />
    </>
  );
}
