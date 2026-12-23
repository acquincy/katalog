import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/seller/page-header";
import { NewProductForm } from "@/components/seller/product-form";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Add" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  const { shop } = await requireShopData();
  // key: another account never sees what this one was typing
  return <NewProductForm key={shop.id} />;
}
