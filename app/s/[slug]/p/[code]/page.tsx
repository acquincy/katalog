import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";
import { Carousel } from "@/components/carousel";
import { Stamp } from "@/components/catalogue";
import { CountStep } from "@/components/count-step";
import { ShopAvatar } from "@/components/shop-avatar";
import { AddToCart } from "@/components/store/add-to-cart";
import { Gallery } from "@/components/store/gallery";
import { ProductCard } from "@/components/store/product-card";
import { ShareLink } from "@/components/store/share-link";
import { PoweredBy, ShopMissing, ShopTheme, StoreBar, StoreSkeleton } from "@/components/store/store-header";
import { buttonVariants } from "@/components/ui/button";
import {
  categoryOf,
  isSoldOut,
  priceLabel,
  productPath,
  shopPath,
} from "@/lib/catalog";
import { getOrigin } from "@/lib/server/origin";
import { getPublicShop } from "@/lib/server/store";
import { cn } from "@/lib/utils";
import { keepMark } from "@/lib/source";

type Params = Promise<{ slug: string; code: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

async function load(params: Params, searchParams: Search) {
  const { slug, code } = await params;
  const data = await getPublicShop(slug);
  if (!data) return null;
  // an old username: forward to the shop's current one
  if (data.shop.slug !== slug.toLowerCase()) permanentRedirect(`/s/${data.shop.slug}/p/${code.toLowerCase()}${keepMark(await searchParams)}`);
  const product = data.products.find((p) => p.code.toLowerCase() === code.toLowerCase()) ?? null;
  return { shop: data.shop, product, products: data.products };
}

/** The preview card shown when this product's link is posted or sent. */
export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: Search }): Promise<Metadata> {
  const data = await load(params, searchParams);
  if (!data?.product) return { title: "Not available" };
  const { shop, product } = data;
  const origin = await getOrigin();
  const title = `${product.name} - ${priceLabel(product)}`;
  const description = product.description || `Order from ${shop.name}.`;
  return {
    title: { absolute: `${title} · ${shop.name}` },
    description,
    openGraph: {
      title,
      description,
      siteName: shop.name,
      url: `${origin}${productPath(shop, product)}`,
      type: "website",
      // Katalog's branded card (lib/server/share-card.tsx)
      images: [{ url: `${origin}${productPath(shop, product)}/preview.png`, width: 1200, height: 630, alt: product.name }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function ProductPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <ProductView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProductView({ params, searchParams }: { params: Params; searchParams: Search }) {
  const data = await load(params, searchParams);
  if (!data) return <ShopMissing />;
  const { shop, product, products } = data;

  if (!product) {
    return (
      <ShopTheme shop={shop}>
        <StoreBar shop={shop} />
        <main className="mx-auto w-full max-w-md flex-1 px-6 py-20 text-center">
          <h1 className="text-xl leading-tight font-extrabold tracking-[-0.03em]">This product is no longer available</h1>
          <Link href={shopPath(shop)} className={cn(buttonVariants({ size: "touch" }), "mt-6")}>
            See what else {shop.name} has
          </Link>
        </main>
      </ShopTheme>
    );
  }

  const soldOut = isSoldOut(product);
  const question = `Hi ${shop.name}, I have a question about ${product.name} (${shop.code}-${product.code}).`;
  const category = categoryOf(product);
  // More from the shop: the same category first, then the newest; sold out goes last.
  const others = [
    ...products.filter((p) => p.id !== product.id && category && categoryOf(p) === category),
    ...products.filter((p) => p.id !== product.id && (!category || categoryOf(p) !== category)),
  ];
  const more = [...others.filter((p) => !isSoldOut(p)), ...others.filter(isSoldOut)].slice(0, 8);

  // GATE: IDEA-WP-22-5 - Sticker look: the price alone (no old price, no "You save"),
  // no note about WhatsApp; chat sits in the bar and opens with this product named.
  return (
    <ShopTheme shop={shop}>
      <CountStep slug={shop.slug} step="product" />
      <StoreBar shop={shop} chatText={question} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-32 sm:px-5 md:px-8 md:pt-6 md:pb-16">
        <div className="md:grid md:grid-cols-2 md:items-start md:gap-10 lg:gap-14">
          <div className="md:sticky md:top-[calc(5.5rem+env(safe-area-inset-top))]">
            <Gallery images={product.images} name={product.name} badge={soldOut ? <Stamp tone="dark">Sold out</Stamp> : undefined} />
          </div>

          <div className="pt-4 md:pt-1">
            {/* who is selling it: the bar says Katalog */}
            <Link
              href={shopPath(shop)}
              className="mb-3 flex min-h-11 w-fit max-w-full items-center gap-2.5 rounded-full pr-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ShopAvatar shop={shop} className="size-8 text-[11px]" />
              <span className="truncate">{shop.name}</span>
            </Link>
            {category && <p className="text-[11px] font-bold tracking-[0.1em] text-primary uppercase">{category}</p>}
            <h1 className="mt-1 text-[1.625rem] leading-[1.1] font-extrabold tracking-[-0.045em] text-balance break-words md:text-[2.5rem]">
              {product.name}
            </h1>
            <p className="mt-2 text-2xl font-bold tracking-[-0.025em] tabular-nums md:mt-3 md:text-[2rem]">{priceLabel(product)}</p>
            {soldOut && (
              <p className="mt-4 flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden className="size-2 rounded-full bg-ink" />
                Sold out
              </p>
            )}

            <AddToCart slug={shop.slug} product={product} />

            {product.description && (
              <section className="mt-5">
                <h2 className="text-sm font-semibold">Details</h2>
                <p className="mt-1.5 leading-relaxed whitespace-pre-line">{product.description}</p>
              </section>
            )}

            {/* on its own line, also when there are no details above it */}
            <div className="mt-5">
              <ShareLink
                title={product.name}
                text={`${product.name} - ${priceLabel(product)}`}
                path={productPath(shop, product)}
                label="Share"
                className="key h-10 bg-card pr-[18px] pl-[13px] text-ink hover:bg-secondary active:scale-100"
              />
            </div>
          </div>
        </div>

        {more.length > 0 && (
          <section className="mt-10">
            <div className="mb-3 flex items-baseline justify-between gap-3 pr-[3px]">
              <h2 className="min-w-0 truncate text-lg font-extrabold tracking-[-0.04em] md:text-2xl">More from {shop.name}</h2>
              <Link href={shopPath(shop)} className="shrink-0 text-sm font-semibold text-primary underline underline-offset-4">
                See all
              </Link>
            </div>
            <Carousel
              label={`More from ${shop.name}`}
              className="-mx-4 scroll-pl-4 px-4 sm:-mx-5 sm:scroll-pl-5 sm:px-5 md:mx-0 md:grid md:grid-cols-3 md:gap-x-6 md:gap-y-9 md:overflow-visible md:px-0 lg:grid-cols-4"
            >
              {more.map((p) => (
                <li key={p.id} className="w-[248px] shrink-0 snap-start md:w-auto">
                  <ProductCard shop={shop} product={p} />
                </li>
              ))}
            </Carousel>
          </section>
        )}
        <PoweredBy />
      </main>
    </ShopTheme>
  );
}
