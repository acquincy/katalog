import type { Metadata } from "next";
import { Suspense } from "react";
import QRCode from "qrcode";
import { HomeTabs, type HomeTab } from "@/components/seller/home-tabs";
import { ProductBoard } from "@/components/seller/product-board";
import { ShopIdentity } from "@/components/seller/shop-identity";
import { ShopAvatar } from "@/components/shop-avatar";
import { ShareCard } from "@/components/share-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { shopPath, shopShareTarget } from "@/lib/catalog";
import { getOrigin, isLocalOnly } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";
import type { Shop } from "@/lib/types";

export const metadata: Metadata = { title: "My shop" };

type Search = Promise<{ tab?: string; added?: string }>;

export default function HomePage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-60 rounded-xl" />
      <div className="flex gap-1.5">
        <Skeleton className="h-[38px] w-24 rounded-full" />
        <Skeleton className="h-[38px] w-16 rounded-full" />
      </div>
      <div className="flex gap-3.5 overflow-hidden">
        {Array.from({ length: 2 }, (_, i) => (
          <Skeleton key={i} className="aspect-[262/470] w-[262px] shrink-0 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

async function Home({ searchParams }: { searchParams: Search }) {
  const [{ shop, products }, origin, { tab, added }] = await Promise.all([requireShopData(), getOrigin(), searchParams]);
  const shopUrl = `${origin}${shopPath(shop)}`;
  const initial: HomeTab = tab === "share" && !added ? "share" : "products";

  return (
    <div className="flex flex-col">
      <ShopIdentity shop={shop} shopUrl={shopUrl} shopPath={shopPath(shop)} />
      <HomeTabs
        initial={initial}
        products={<ProductBoard shop={shop} products={products} origin={origin} justAdded={added} />}
        share={<ShareTab shop={shop} origin={origin} shopUrl={shopUrl} />}
      />
    </div>
  );
}

/** The Share tab: the QR card, filling the screen. GATE: IDEA-WP-22-5 */
async function ShareTab({ shop, origin, shopUrl }: { shop: Shop; origin: string; shopUrl: string }) {
  // H keeps the code readable with the shop's photo over its middle.
  const qr = await QRCode.toDataURL(shopUrl, {
    width: 720,
    margin: 0,
    errorCorrectionLevel: "H",
    color: { dark: "#0b0b10", light: "#ffffff" },
  });

  return (
    <div className="mx-auto w-full max-w-md">
      <ShareCard
        target={shopShareTarget(shop, origin)}
        qr={qr}
        qrName={`${shop.slug}-qr.png`}
        name={shop.name}
        handle={`@${shop.slug}`}
        avatar={<ShopAvatar shop={shop} className="size-[58px] text-lg" />}
        note={isLocalOnly(origin) ? "Works for customers once you’re online" : undefined}
      />
    </div>
  );
}
