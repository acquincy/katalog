import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ProductForm } from "@/components/seller/product-form";
import { sectionsOf } from "@/lib/catalog";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="Add product" back="/" />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <NewProduct />
      </Suspense>
    </>
  );
}

async function NewProduct() {
  const { shop, products } = await requireShopData();
  return <ProductForm categories={sectionsOf(shop, products).map((c) => c.name)} />;
}
