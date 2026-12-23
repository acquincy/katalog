import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowseProducts, type Show } from "@/components/admin/browse";
import { PanelSkeleton, Title } from "@/components/admin/parts";
import { toCard } from "@/lib/admin-view";
import { getAdminShops } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Products" };

type Search = Promise<{ show?: string | string[] }>;

export default function AdminProductsPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <Title>Products</Title>
      <Suspense fallback={<PanelSkeleton />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const SHOWS: Show[] = ["all", "flagged", "down", "hidden"];

async function Products({ searchParams }: { searchParams: Search }) {
  const [{ shops }, { show }] = await Promise.all([getAdminShops(), searchParams]);
  const products = shops.flatMap((s) => s.products).sort((a, b) => b.product.updated_at.localeCompare(a.product.updated_at));
  const initial = SHOWS.find((s) => s === show) ?? "all";
  return <BrowseProducts key={initial} cards={products.map(toCard)} initial={initial} />;
}
