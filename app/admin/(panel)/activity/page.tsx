import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActivityList } from "@/components/admin/activity-list";
import { Empty, Panel, PanelSkeleton, Title } from "@/components/admin/parts";
import { buttonVariants } from "@/components/ui/button";
import { matchesFilter, type ActivityFilter } from "@/lib/audit";
import { getActivity } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Activity" };

type Search = Promise<{ show?: string | string[]; before?: string | string[] }>;

const FILTERS: { key: ActivityFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "products", label: "Products" },
  { key: "shops", label: "Shops" },
  { key: "admin", label: "Admin" },
];
const PAGE = 50;

export default function ActivityPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <Title>Activity</Title>
      <Suspense fallback={<PanelSkeleton />}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const address = (show: ActivityFilter, before?: string) => {
  const query = new URLSearchParams({ ...(show === "all" ? {} : { show }), ...(before ? { before } : {}) }).toString();
  return `/admin/activity${query ? `?${query}` : ""}`;
};

async function Activity({ searchParams }: { searchParams: Search }) {
  const [{ entries, now }, search] = await Promise.all([getActivity(), searchParams]);
  const show = FILTERS.find((f) => f.key === search.show)?.key ?? "all";
  const matching = entries.filter((e) => matchesFilter(e, show));
  const last = typeof search.before === "string" ? matching.findIndex((e) => e.id === search.before) : -1;
  const page = matching.slice(last + 1, last + 1 + PAGE);
  const older = matching.length > last + 1 + PAGE;

  return (
    <>
      <nav aria-label="Show" className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={address(f.key)}
            aria-current={f.key === show ? "true" : undefined}
            className={buttonVariants({ size: "chip", variant: f.key === show ? "ink" : "silver" })}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      <Panel title={last >= 0 ? "Older" : "Latest"}>
        {page.length === 0 ? <Empty>Changes show here as sellers make them</Empty> : <ActivityList entries={page} now={now} />}
      </Panel>
      {older && (
        <div className="mt-6 text-center">
          <Link href={address(show, page[page.length - 1].id)} className={buttonVariants({ variant: "silver", size: "touch-sm" })}>
            Older
          </Link>
        </div>
      )}
    </>
  );
}
