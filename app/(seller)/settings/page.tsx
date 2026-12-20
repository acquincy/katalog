import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ShopForm } from "@/components/seller/shop-form";
import { getOrigin } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Shop settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Shop settings" back="/" />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const { shop } = await requireShopData();
  const origin = await getOrigin();
  return <ShopForm shop={shop} host={origin.replace(/^https?:\/\//, "")} />;
}
