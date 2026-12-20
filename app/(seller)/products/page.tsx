import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ProductList } from "@/components/seller/product-list";
import { buttonVariants } from "@/components/ui/button";
import { getOrigin } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Products" };

type Search = Promise<{ added?: string; show?: string }>;

export default function ProductsPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PageHeader
        title="Products"
        action={
          <Link
            href="/products/new"
            className={cn(buttonVariants({ size: "touch-sm" }), "hidden md:inline-flex")}
          >
            <Plus /> Add product
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Products({ searchParams }: { searchParams: Search }) {
  const [{ shop, products }, origin, { added, show }] = await Promise.all([
    requireShopData(),
    getOrigin(),
    searchParams,
  ]);
  return <ProductList shop={shop} products={products} origin={origin} justAdded={added} show={show} />;
}
