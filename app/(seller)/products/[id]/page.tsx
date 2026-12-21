import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/seller/page-header";
import { ProductForm } from "@/components/seller/product-form";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Edit" };

type Params = Promise<{ id: string }>;

export default function EditProductPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: { params: Params }) {
  const [{ id }, { products }] = await Promise.all([params, requireShopData()]);
  const product = products.find((p) => p.id === id);
  if (!product) notFound();

  // key: a saved edit remounts the form with the fresh values
  return <ProductForm key={product.updated_at} product={product} />;
}
