import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check, ChevronRight, ExternalLink, ImagePlus, Plus, Share2 } from "lucide-react";
import { CatalogueCover, ItemNo, PriceTag, Stamp } from "@/components/catalogue";
import { CopyButton } from "@/components/copy-button";
import { ProductImage } from "@/components/product-image";
import { ShopAvatar } from "@/components/shop-avatar";
import { ShareButton } from "@/components/share-sheet";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  isSoldOut,
  priceLabel,
  productShareTarget,
  shopPath,
  shopShareTarget,
  stockLabel,
} from "@/lib/catalog";
import { getOrigin } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-[4.5rem] rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

/** One cell of the figures strip: the number big, its label small. */
function Figure({ label, value, href, alert }: { label: string; value: number; href: string; alert?: boolean }) {
  return (
    <Link href={href} className="flex min-w-0 flex-col px-3.5 py-3 transition-colors hover:bg-muted/60">
      <span className={cn("truncate font-heading text-2xl leading-tight font-bold", alert && "text-stamp")}>
        {value}
      </span>
      <span className="truncate font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
        {label}
      </span>
    </Link>
  );
}

const HOW_IT_WORKS = [
  "They open your link and pick what they like.",
  "One tap sends you their list on WhatsApp, with a link to their cart.",
  "You agree payment and delivery in the chat.",
];

async function Home() {
  const { shop, products } = await requireShopData();
  const origin = await getOrigin();

  const shopUrl = `${origin}${shopPath(shop)}`;
  const live = products.filter((p) => p.is_active);
  const soldOut = live.filter(isSoldOut);
  const hidden = products.filter((p) => !p.is_active);

  // What is left before the catalogue is properly out in the world.
  const steps = [
    { done: true, label: "Open your shop", hint: "", href: "/settings" },
    {
      done: products.some((p) => p.images.length > 0),
      label: "Add a product with a photo",
      hint: "Photos are what sell on Status and Instagram",
      href: "/products/new",
    },
    {
      done: shop.tagline.trim() !== "",
      label: "Say what you sell",
      hint: "One line under your shop name",
      href: "/settings",
    },
    {
      done: Boolean(shop.shared_at),
      label: "Share your link",
      hint: "WhatsApp Status, Instagram bio, anywhere",
      href: "/share",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const nextStep = steps.find((s) => !s.done);

  return (
    <div
      className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-5">
        {/* The seller's own cover, and the one link they give to everybody. */}
        <CatalogueCover
          kicker={null}
          name={shop.name}
          tagline={shop.tagline || undefined}
          heading="h1"
          avatar={<ShopAvatar shop={shop} className="size-14 text-lg bg-jacket-foreground/15 ring-2 ring-jacket-foreground/30" />}
        >
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <ShareButton
              target={shopShareTarget(shop, origin)}
              size="touch-sm"
              className="bg-jacket-foreground text-jacket hover:bg-jacket-foreground/90"
            >
              <Share2 /> Share
            </ShareButton>
            <CopyButton
              value={shopUrl}
              label="Copy link"
              size="touch-sm"
              className="bg-jacket-foreground/15 text-jacket-foreground hover:bg-jacket-foreground/25"
            />
            <Link
              href={shopPath(shop)}
              target="_blank"
              aria-label="Open your shop as a customer sees it"
              className={cn(
                buttonVariants({ size: "icon-touch" }),
                "size-10 bg-jacket-foreground/15 text-jacket-foreground hover:bg-jacket-foreground/25",
              )}
            >
              <ExternalLink />
            </Link>
          </div>
        </CatalogueCover>

        <section
          aria-label="Your catalogue at a glance"
          className="grid grid-cols-3 divide-x divide-dashed divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10"
        >
          <Figure label="Live" value={live.length} href="/products?show=live" />
          <Figure label="Sold out" value={soldOut.length} href="/products?show=sold-out" alert={soldOut.length > 0} />
          <Figure label="Hidden" value={hidden.length} href="/products?show=hidden" />
        </section>

        {products.length === 0 ? (
          <section className="rounded-2xl border-2 border-dashed border-input bg-card/70 p-6 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-tag text-tag-foreground">
              <ImagePlus className="size-7" />
            </div>
            <h2 className="mt-4 text-xl font-bold">Your catalogue is empty</h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
              Snap a photo, type a name and a price. It takes less than a minute.
            </p>
            <Link href="/products/new" className={cn(buttonVariants({ size: "touch" }), "mx-auto mt-5 w-full max-w-xs")}>
              <Plus /> Add your first product
            </Link>
          </section>
        ) : (
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xl font-bold">Share a product</h2>
              <Link href="/products" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                All {products.length}
              </Link>
            </div>
            <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:grid lg:grid-cols-2 lg:overflow-visible xl:grid-cols-3">
              {live.slice(0, 6).map((product) => {
                const soldOut = isSoldOut(product);
                return (
                  <div
                    key={product.id}
                    className="relative w-40 shrink-0 snap-start overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 lg:w-auto"
                  >
                    <Link href={`/products/${product.id}`} className="block h-full">
                      <div className="relative">
                        <ProductImage image={product.images[0]} name={product.name} className="aspect-square w-full" />
                        {soldOut && <Stamp className="absolute top-2.5 left-2">Sold out</Stamp>}
                      </div>
                      <div className="px-3 pt-2.5 pb-3">
                        <ItemNo code={product.code} />
                        <p className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</p>
                        <PriceTag className="mt-2">{priceLabel(product)}</PriceTag>
                        <p className={cn("mt-1.5 truncate text-xs text-muted-foreground", soldOut && "font-medium text-stamp")}>
                          {stockLabel(product)}
                          {product.variants.length > 0 && ` · ${product.variants.length} options`}
                        </p>
                      </div>
                    </Link>
                    {/* Share sits on the photo's corner, so the card's body is all product. */}
                    <ShareButton
                      target={productShareTarget(shop, product, origin)}
                      size="icon-touch"
                      aria-label={`Share ${product.name}`}
                      className="absolute top-2 right-2 size-9 rounded-full bg-card/95 text-foreground shadow-md ring-1 shadow-foreground/20 ring-foreground/10 hover:bg-card"
                    >
                      <Share2 className="size-4" />
                    </ShareButton>
                  </div>
                );
              })}
              <Link
                href="/products/new"
                className="grid min-h-40 w-32 shrink-0 snap-start place-items-center rounded-xl border-2 border-dashed border-input text-sm font-medium text-primary lg:w-auto"
              >
                <span className="flex flex-col items-center gap-2">
                  <Plus className="size-6" /> Add product
                </span>
              </Link>
            </div>
          </section>
        )}
      </div>

      <aside className="flex min-w-0 flex-col gap-5">
        {nextStep && (
          <section className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
            <div className="p-4 pb-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-bold">Finish setting up</h2>
                <span className="font-mono text-xs text-muted-foreground">
                  {doneCount}/{steps.length}
                </span>
              </div>
              <div className="mt-2.5 flex gap-1" aria-hidden>
                {steps.map((s, i) => (
                  <span key={i} className={cn("h-1.5 flex-1 rounded-full", s.done ? "bg-success" : "bg-border")} />
                ))}
              </div>
            </div>
            <ul className="divide-y divide-dashed">
              {steps.map((s) => {
                const isNext = s === nextStep;
                return (
                  <li key={s.label}>
                    <Link
                      href={s.href}
                      className={cn(
                        "flex items-center gap-3 px-4 py-2.5",
                        isNext ? "bg-tag/25 py-3" : "hover:bg-muted/60",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-full border-2",
                          s.done ? "border-success bg-success text-white" : isNext ? "border-foreground" : "border-border",
                        )}
                      >
                        {s.done && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block text-sm",
                            s.done ? "text-muted-foreground line-through" : "font-semibold",
                          )}
                        >
                          {s.label}
                        </span>
                        {isNext && s.hint && <span className="block text-xs text-muted-foreground">{s.hint}</span>}
                      </span>
                      {!s.done && <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Katalog takes no orders itself: say plainly where they arrive. */}
        <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
          <h2 className="text-lg font-bold">How customers buy</h2>
          <ol className="mt-3 flex flex-col gap-2.5">
            {HOW_IT_WORKS.map((line, i) => (
              <li key={line} className="flex gap-3 text-sm leading-snug">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-tag font-mono text-xs font-bold text-tag-foreground">
                  {i + 1}
                </span>
                {line}
              </li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  );
}
