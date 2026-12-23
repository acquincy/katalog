import type { Metadata } from "next";
import { Suspense } from "react";
import { InstallKatalogCard } from "@/components/pwa/install-button";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ShopForm } from "@/components/seller/shop-form";
import { requireShopData } from "@/lib/server/session";

export const metadata: Metadata = { title: "Shop settings" };

/** What a step on the dashboard asked for: the form opens on that field. GATE: IDEA-WP-22-17 */
type Search = Promise<{ edit?: string }>;

export default function SettingsPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PageHeader title="Shop settings" back="/" />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <Settings searchParams={searchParams} />
      </Suspense>
      {/* moved here from the Share page, which is now the QR card alone (IDEA-WP-22-5) */}
      <div className="mt-6">
        <InstallKatalogCard />
      </div>
    </>
  );
}

async function Settings({ searchParams }: { searchParams: Search }) {
  const [{ shop }, { edit }] = await Promise.all([requireShopData(), searchParams]);
  // key: another account never sees this shop's details in the form, and a username changed
  // on the dashboard is not put back by a form that was open before
  return <ShopForm key={`${shop.id} ${shop.slug}`} shop={shop} edit={edit} />;
}
