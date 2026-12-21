import type { Metadata } from "next";
import { Suspense } from "react";
import { InstallKatalogCard } from "@/components/pwa/install-button";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ShopForm } from "@/components/seller/shop-form";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Shop settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Shop settings" back="/" />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <Settings />
      </Suspense>
      {/* moved here from the Share tab, which is now the QR card alone (IDEA-WP-22-5) */}
      <div className="mt-6">
        <InstallKatalogCard />
      </div>
    </>
  );
}

async function Settings() {
  const { shop } = await requireShopData();
  return <ShopForm shop={shop} />;
}
