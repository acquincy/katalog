import Link from "next/link";
import { Suspense } from "react";
import { DayChart } from "@/components/admin/day-chart";
import { Facts, Funnel, PeriodPicker, PulseTile, Sources, VerdictCard } from "@/components/admin/metrics";
import { Empty, Panel, PanelSkeleton } from "@/components/admin/parts";
import { bars, PERIODS, periodFrom, share, verdictOf } from "@/lib/metrics";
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

/**
 * Is Katalog growing or failing? The number that matters most is buyers who reached a
 * seller, because that is what the site is for; the rest say why it moves.
 * GATE: IDEA-WP-22-20
 */
async function Overview({ searchParams }: { searchParams: Search }) {
  const m = await getMetrics(periodFrom((await searchParams).days));
  const period = PERIODS.find((p) => p.days === m.days)!.label;
  const visitorBars = bars(m.daily.visitors, m.last, m.days);
  const verdict = verdictOf([
    { label: "buyers", pulse: m.reached },
    { label: "shop visitors", pulse: m.visitors },
    { label: "new sellers", pulse: m.sellers },
    { label: "active sellers", pulse: m.active },
  ]);
  const each = m.days === 84 ? "each week" : "each day";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl leading-tight font-extrabold tracking-[-0.03em] md:text-2xl">How Katalog is doing</h1>
        <PeriodPicker days={m.days} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="lg:col-span-2">
          <VerdictCard
            verdict={verdict}
            period={`${words(visitorBars[0].from)} to ${words(m.last)}, against the ${period} before`}
            note={verdict.state === "Too early to tell" ? `It needs ${m.days * 2} days of numbers, and enough people, to compare.` : undefined}
          />
        </div>
        <ul className="grid grid-cols-2 gap-3.5 lg:col-span-2 lg:grid-cols-4">
          <PulseTile label="Buyers who reached a seller" hint="Tapped BUY, Chat or the phone number" pulse={m.reached} />
          <PulseTile label="Shop visitors" hint="Counted once a day in each shop" pulse={m.visitors} />
          <PulseTile label="New sellers" hint="Made an account" pulse={m.sellers} />
          <PulseTile label="Active sellers" hint="Added, changed or shared something" pulse={m.active} />
        </ul>

        <Panel title={`Buyers who reached a seller, ${each}`}>
          <DayChart bars={bars(m.daily.reached, m.last, m.days)} caption={`Buyers who reached a seller, ${each}`} />
        </Panel>
        <Panel title={`Shop visitors, ${each}`}>
          <DayChart bars={visitorBars} caption={`Shop visitors, ${each}`} />
        </Panel>

        <Panel title="How far new sellers get">
          <Funnel steps={m.sellerSteps} empty="No new sellers in this period" />
        </Panel>
        <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
          <Panel title="How far customers get">
            <Funnel steps={m.customerSteps} empty="No shop visitors in this period" />
          </Panel>
          <Panel title="Where shop visitors come from" className="flex-1">
            <Sources rows={m.sources} />
          </Panel>
        </div>

        <Panel title="Best shops">
          {m.top.length === 0 ? (
            <Empty>No shop visitors in this period</Empty>
          ) : (
            <table className="w-full text-[15px]">
              <thead className="text-left text-sm text-muted-foreground">
                <tr>
                  <th className="pb-2 font-normal">Shop</th>
                  <th className="pb-2 pl-3 text-right font-normal">Visitors</th>
                  <th className="pb-2 pl-3 text-right font-normal">Buyers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {m.top.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 break-words">
                      <Link href={`/admin/shops/${s.id}`} className="font-semibold underline-offset-4 hover:underline">
                        {s.name}
                      </Link>
                    </td>
                    <td className="pl-3 text-right tabular-nums">{s.visitors.toLocaleString("en-NG")}</td>
                    <td className="pl-3 text-right font-semibold tabular-nums">{s.reached.toLocaleString("en-NG")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel title="Shops gone quiet">
          {m.quiet === null ? (
            <Empty>Shows after 2 weeks of counting</Empty>
          ) : m.quiet.count === 0 ? (
            <Empty>None</Empty>
          ) : (
            <>
              <p className="mb-3 text-[15px]">
                {m.quiet.count} of {m.totals.shops} had no visitor and no change for 2 weeks
              </p>
              <Facts rows={m.quiet.shops.map((s) => ({ label: s.name, href: `/admin/shops/${s.id}`, value: `Since ${words(s.lastSeen)}` }))} />
            </>
          )}
        </Panel>

        <Panel title="Watch for trouble">
          <Facts
            rows={[
              {
                label: "Sellers who came back in their second week",
                value: m.cameBack.joined === 0 ? "None due yet" : `${m.cameBack.back} of ${m.cameBack.joined} (${share(m.cameBack.back, m.cameBack.joined)})`,
              },
              { label: "Problems people reported, still open", value: m.problems.reported, href: "/admin/feedback" },
              { label: "Times something broke for someone", value: m.problems.errors },
            ]}
          />
        </Panel>
        <Panel title="In total">
          <Facts
            rows={[
              { label: "Sellers", value: m.totals.sellers.toLocaleString("en-NG") },
              { label: "Shops open", value: m.totals.shops.toLocaleString("en-NG"), href: "/admin/shops" },
              { label: "Shops shared", value: m.totals.shared.toLocaleString("en-NG") },
              { label: "Products live", value: m.totals.products.toLocaleString("en-NG"), href: "/admin/products" },
            ]}
          />
        </Panel>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        {m.countingSince ? `Visits counted since ${words(m.countingSince)}. ` : "No visits counted yet. "}
        Your own visits and sellers in their own shops are left out while signed in.
      </p>
    </>
  );
}
