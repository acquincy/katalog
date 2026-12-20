import { Suspense } from "react";
import { SellerNav, SellerNavView } from "@/components/seller/nav";
import { SellerTopBar } from "@/components/seller/top-bar";
import { getShopData } from "@/lib/server/store";

async function Nav() {
  const data = await getShopData();
  const shop = data?.shop;
  return (
    <>
      <SellerTopBar
        shop={shop && { name: shop.name, slug: shop.slug, phone: shop.phone, logo: shop.logo ?? null }}
      />
      <SellerNav />
    </>
  );
}

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh md:pl-60">
      <Suspense
        fallback={
          <>
            <SellerTopBar />
            <SellerNavView pathname={null} />
          </>
        }
      >
        <Nav />
      </Suspense>
      <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-16">
        {children}
      </main>
    </div>
  );
}
