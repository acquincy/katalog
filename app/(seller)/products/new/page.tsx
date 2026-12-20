import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ProductForm } from "@/components/seller/product-form";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="Add product" back="/products" />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <NewProduct />
      </Suspense>
    </>
  );
}

async function NewProduct() {
  await requireShopData();
  return <ProductForm />;
}
