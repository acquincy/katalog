import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { HomeButtons } from "@/components/seller/home-buttons";
import { JustAdded } from "@/components/seller/just-added";
import { FixList, SetupGuide } from "@/components/seller/setup-guide";
import { ShopIdentity } from "@/components/seller/shop-identity";
import { TakenDownNotice } from "@/components/seller/taken-down";
import { Skeleton } from "@/components/ui/skeleton";
import { productShareTarget, shopPath } from "@/lib/catalog";
import { getOrigin } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";
import { productCounts, setupSteps, thingsToFix } from "@/lib/setup";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My shop" };

type Search = Promise<{ tab?: string; added?: string }>;

/** The seller's dashboard: their profile, what to do next, and the four buttons. GATE: IDEA-WP-22-17 */
export default function HomePage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="grid gap-5 lg:grid-cols-2 lg:gap-6">
      <Skeleton className="h-[248px] rounded-xl md:h-[320px]" />
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 md:gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[116px] rounded-xl md:h-[132px]" />
        ))}
      </div>
    </div>
  );
}

async function Home({ searchParams }: { searchParams: Search }) {
  const [{ shop, products, takenDown }, origin, { tab, added }] = await Promise.all([requireShopData(), getOrigin(), searchParams]);
  // Share was a tab here once, and an installed Katalog may still have a shortcut to it.
  if (tab === "share") redirect("/share");

  // the notice at the top says what to do about anything Katalog took down
  const showing = products.filter((p) => !takenDown.products[p.id]);
  const steps = setupSteps(shop, products);
  const ready = steps.every((s) => s.done);
  const fixes = ready ? thingsToFix(showing) : [];
  const fixing = fixes.length > 0;
  // a product saved a moment ago: its share sheet opens over the dashboard
  const fresh = added ? products.find((p) => p.id === added) : undefined;

  // On a phone: the ID card, what to do, the buttons. On a wide screen the card keeps an ID
  // card's shape in the left half: the setup guide stands to its right with the buttons
  // under the card; once set up, the buttons (and anything to fix) stand to its right.
  return (
    <>
      <TakenDownNotice takenDown={takenDown} products={products} className="mb-5 lg:mb-6" />
      <div className={cn("grid gap-5 lg:grid-cols-2 lg:gap-6", (!ready || fixing) && "lg:grid-rows-[auto_1fr] lg:items-start")}>
        <ShopIdentity shop={shop} className={fixing ? "lg:row-span-2" : undefined} />
        {!ready ? <SetupGuide steps={steps} className="lg:row-span-2" /> : fixing && <FixList fixes={fixes} />}
        <HomeButtons shopPath={shopPath(shop)} live={takenDown.shop ? 0 : productCounts(showing).live} />
        {fresh && <JustAdded key={fresh.id} name={fresh.name} target={productShareTarget(shop, fresh, origin)} />}
      </div>
    </>
  );
}
