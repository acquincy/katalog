import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ProductBoard } from "@/components/seller/product-board";
import { Button } from "@/components/ui/button";
import { getOrigin } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Products" };

/** Behind the Products button on the seller's home. GATE: IDEA-WP-22-15 */
export default function ProductsPage() {
  return (
    <>
      <PageHeader
        title="Products"
        back="/"
        action={
          <Button size="chip" nativeButton={false} render={<Link href="/products/new" />} className="mr-[3px] pr-4 pl-3 text-sm">
            <Plus aria-hidden className="size-[18px]" strokeWidth={2.4} />
            Add
          </Button>
        }
      />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <Products />
      </Suspense>
    </>
  );
}

async function Products() {
  const [{ shop, products }, origin] = await Promise.all([requireShopData(), getOrigin()]);
  return <ProductBoard key={shop.id} shop={shop} products={products} origin={origin} />;
}
