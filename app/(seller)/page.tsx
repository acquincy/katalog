import type { Metadata } from "next";
import { Suspense } from "react";
import QRCode from "qrcode";
import { Send } from "lucide-react";
import { InstallKatalogCard } from "@/components/pwa/install-button";
import { ProductImage } from "@/components/product-image";
import { HomeTabs, type HomeTab } from "@/components/seller/home-tabs";
import { ProductBoard } from "@/components/seller/product-board";
import { ShopIdentity } from "@/components/seller/shop-identity";
import { ShopAvatar } from "@/components/shop-avatar";
import { ShareButton, ShareButtons } from "@/components/share-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { priceLabel, productShareTarget, shopPath, shopShareTarget } from "@/lib/catalog";
import { getOrigin, isLocalOnly } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";
import type { Product, Shop } from "@/lib/types";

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
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="mx-auto h-15 w-full max-w-md rounded-lg" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4] rounded-3xl" />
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
        count={products.length}
        products={<ProductBoard shop={shop} products={products} origin={origin} justAdded={added} />}
        share={<ShareTab shop={shop} products={products} origin={origin} shopUrl={shopUrl} />}
      />
    </div>
  );
}

async function ShareTab({
  shop,
  products,
  origin,
  shopUrl,
}: {
  shop: Shop;
  products: Product[];
  origin: string;
  shopUrl: string;
}) {
  // H keeps the code readable with the shop's photo over its middle.
  const qr = await QRCode.toDataURL(shopUrl, {
    width: 720,
    margin: 1,
    errorCorrectionLevel: "H",
    color: { dark: "#2a1a66", light: "#ffffff" },
  });
  const live = products.filter((p) => p.is_active);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 lg:max-w-4xl lg:flex-row lg:items-start">
      <section className="flex flex-col items-center rounded-3xl bg-card p-5 pt-7 text-center shadow-soft ring-1 ring-foreground/5 sm:p-7 lg:w-[26rem] lg:shrink-0">
        <div className="relative rounded-2xl bg-linear-to-br from-[#8b5cf6] via-primary to-[#ec4899] p-[3px] shadow-[0_14px_35px_-19px_rgb(91_52_217/.41)]">
          <div className="relative rounded-xl bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={`QR code for ${shop.name}`} className="size-56 sm:size-64" />
            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-1.5">
              <ShopAvatar shop={shop} className="size-12 rounded-xl text-base" />
            </span>
          </div>
        </div>
        <p className="mt-5 text-xl font-extrabold tracking-tight">{shop.name}</p>
        <p className="mt-0.5 max-w-full truncate text-sm font-semibold text-primary">@{shop.slug}</p>
        {isLocalOnly(origin) && (
          <p className="mt-2 rounded-lg bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            Works for customers once you’re online
          </p>
        )}
        <div className="mt-6 w-full">
          <ShareButtons target={shopShareTarget(shop, origin)} qr={qr} qrName={`${shop.slug}-qr.png`} />
        </div>
      </section>

      <div className="flex min-w-0 flex-1 flex-col gap-6">
        {live.length > 0 && (
          <section>
            <h2 className="mb-3 px-1 text-lg font-extrabold tracking-tight">Share one product</h2>
            <ul className="grid gap-2">
              {live.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center gap-3 rounded-2xl bg-card p-2 pr-2.5 shadow-soft ring-1 ring-foreground/5"
                >
                  <ProductImage
                    image={product.images[0]}
                    name={product.name}
                    sizes="thumb"
                    className="size-14 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{product.name}</p>
                    <p className="text-sm font-extrabold tabular-nums">{priceLabel(product)}</p>
                  </div>
                  <ShareButton
                    target={productShareTarget(shop, product, origin)}
                    size="icon-touch"
                    aria-label={`Share ${product.name}`}
                    className="size-11 rounded-full bg-secondary text-primary hover:bg-secondary/80"
                  >
                    <Send className="size-5" />
                  </ShareButton>
                </li>
              ))}
            </ul>
          </section>
        )}
        <InstallKatalogCard />
      </div>
    </div>
  );
}
