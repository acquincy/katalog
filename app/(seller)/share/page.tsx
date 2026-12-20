import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import QRCode from "qrcode";
import { Download, ExternalLink, Plus } from "lucide-react";
import { CatalogueCover, ItemNo, PriceTag } from "@/components/catalogue";
import { ShopAvatar } from "@/components/shop-avatar";
import { CopyButton } from "@/components/copy-button";
import { ProductImage } from "@/components/product-image";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ShareButton, SharePanel } from "@/components/share-sheet";
import { buttonVariants } from "@/components/ui/button";
import { priceLabel, productShareTarget, shopPath, shopShareTarget } from "@/lib/catalog";
import { getOrigin, isLocalOnly } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Share" };

export default function SharePage() {
  return (
    <>
      <PageHeader title="Share" subtitle="One link for everywhere you sell" />
      <Suspense fallback={<ListSkeleton />}>
        <Share />
      </Suspense>
    </>
  );
}

async function Share() {
  const { shop, products } = await requireShopData();
  const origin = await getOrigin();
  const shopUrl = `${origin}${shopPath(shop)}`;
  const qr = await QRCode.toDataURL(shopUrl, {
    width: 640,
    margin: 2,
    color: { dark: "#1d1d38", light: "#ffffff" },
  });
  const live = products.filter((p) => p.is_active);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4">
          <CatalogueCover
            kicker="Your shop link"
            name={shop.name}
            tagline={shop.tagline || undefined}
            heading="p"
            avatar={<ShopAvatar shop={shop} className="size-14 text-lg bg-jacket-foreground/15 ring-2 ring-jacket-foreground/30" />}
          >
            <p className="font-mono text-xs break-all opacity-85">{shopUrl.replace(/^https?:\/\//, "")}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <CopyButton
                value={shopUrl}
                label="Copy link"
                size="touch-sm"
                className="bg-jacket-foreground text-jacket hover:bg-jacket-foreground/90"
              />
              <Link
                href={shopPath(shop)}
                target="_blank"
                className={cn(
                  buttonVariants({ size: "touch-sm" }),
                  "bg-jacket-foreground/15 text-jacket-foreground hover:bg-jacket-foreground/25",
                )}
              >
                <ExternalLink /> See my shop
              </Link>
            </div>
            {isLocalOnly(origin) && (
              <p className="mt-3 text-xs leading-snug opacity-75">
                This link points at this computer, so only you can open it for now. It works for customers once
                the app is online.
              </p>
            )}
          </CatalogueCover>

          <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <h2 className="mb-3 text-lg font-bold">Post your whole shop</h2>
            <SharePanel target={shopShareTarget(shop, origin)} />
          </section>
        </div>

        <section className="flex items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 lg:flex-col lg:items-stretch lg:text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt={`QR code for ${shop.name}`}
            className="size-28 shrink-0 rounded-xl ring-1 ring-foreground/10 lg:size-auto lg:w-full"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">QR code</h2>
            <p className="text-sm text-muted-foreground">
              Print it for your stall, packaging or flyers. Customers scan it to open your shop.
            </p>
            <a
              href={qr}
              download={`${shop.slug}-qr.png`}
              className={cn(buttonVariants({ variant: "secondary", size: "touch-sm" }), "mt-3 lg:w-full")}
            >
              <Download /> Save QR code
            </a>
          </div>
        </section>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-bold">Share one product</h2>
        {live.length === 0 ? (
          <div className="mx-auto max-w-md rounded-2xl border-2 border-dashed border-input bg-card/70 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Products you add show up here, each with its own link, photo and caption.
            </p>
            <Link href="/products/new" className={cn(buttonVariants({ size: "touch" }), "mt-4 w-full")}>
              <Plus /> Add product
            </Link>
          </div>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((product) => (
              <li
                key={product.id}
                className="flex items-center gap-3 rounded-2xl bg-card p-2.5 ring-1 ring-foreground/10"
              >
                <ProductImage
                  image={product.images[0]}
                  name={product.name}
                  sizes="thumb"
                  className="size-16 shrink-0 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <ItemNo code={product.code} />
                  <p className="truncate text-sm font-semibold">{product.name}</p>
                  <PriceTag size="sm" className="mt-0.5">
                    {priceLabel(product)}
                  </PriceTag>
                </div>
                <ShareButton
                  target={productShareTarget(shop, product, origin)}
                  variant="secondary"
                  size="touch-sm"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
