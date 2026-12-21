import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ProductForm } from "@/components/seller/product-form";
import { ShareButton } from "@/components/share-sheet";
import { productShareTarget, sectionsOf } from "@/lib/catalog";
import { getOrigin } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Edit product" };

type Params = Promise<{ id: string }>;

export default function EditProductPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Edit product" back="/" />
          <ListSkeleton rows={3} />
        </>
      }
    >
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: { params: Params }) {
  const [{ id }, { shop, products }, origin] = await Promise.all([
    params,
    requireShopData(),
    getOrigin(),
  ]);
  const product = products.find((p) => p.id === id);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        title="Edit product"
        back="/"
        action={
          <ShareButton target={productShareTarget(shop, product, origin)} variant="secondary" size="touch-sm" />
        }
      />
      {/* key: a saved edit remounts the form with the fresh values */}
      <ProductForm key={product.updated_at} product={product} categories={sectionsOf(shop, products).map((c) => c.name)} />
    </>
  );
}
