import { Suspense } from "react";
import { SellerTopBar } from "@/components/seller/top-bar";
import { getShopData } from "@/lib/server/store";

async function TopBar() {
  const data = await getShopData();
  const shop = data?.shop;
  return (
    <SellerTopBar shop={shop && { name: shop.name, slug: shop.slug, phone: shop.phone, logo: shop.logo ?? null }} />
  );
}

/** One scrolling app: the top bar, then the page. No tab bar. */
export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={<SellerTopBar />}>
        <TopBar />
      </Suspense>
      <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-28 sm:px-5 md:px-8 md:pt-6 md:pb-16">{children}</main>
    </div>
  );
}
