import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { PriceTag, Stamp } from "@/components/catalogue";
import { AddToCart } from "@/components/store/add-to-cart";
import { Gallery } from "@/components/store/gallery";
import { ProductCard } from "@/components/store/product-card";
import { ShareLink } from "@/components/store/share-link";
import { PoweredBy, ShopMissing, ShopTheme, StoreBar, StoreSkeleton } from "@/components/store/store-header";
import { WhatsAppIcon } from "@/components/store/whatsapp-icon";
import { buttonVariants } from "@/components/ui/button";
import {
  categoryOf,
  isSoldOut,
  percentOff,
  priceLabel,
  productPath,
  shopPath,
  wasPrice,
} from "@/lib/catalog";
import { whatsappLink } from "@/lib/phone";
import { getOrigin } from "@/lib/server/origin";
import { getPublicShop } from "@/lib/server/store";
import { cn } from "@/lib/utils";

type Params = Promise<{ slug: string; code: string }>;

async function load(params: Params) {
  const { slug, code } = await params;
  const data = await getPublicShop(slug);
  if (!data) return null;
  // an old username: forward to the shop's current one
  if (data.shop.slug !== slug.toLowerCase()) permanentRedirect(`/s/${data.shop.slug}/p/${code.toLowerCase()}`);
  const product = data.products.find((p) => p.code.toLowerCase() === code.toLowerCase()) ?? null;
  return { shop: data.shop, product, products: data.products };
}

/** The preview card shown when this product's link is posted or sent. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const data = await load(params);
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

export default function ProductPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <ProductView params={params} />
    </Suspense>
  );
}

async function ProductView({ params }: { params: Params }) {
  const data = await load(params);
  if (!data) return <ShopMissing />;
  const { shop, product, products } = data;

  if (!product) {
    return (
      <ShopTheme shop={shop}>
        <StoreBar shop={shop} />
        <main className="mx-auto w-full max-w-md flex-1 px-6 py-20 text-center">
          <h1 className="text-2xl font-extrabold">This product is no longer available</h1>
          <Link href={shopPath(shop)} className={cn(buttonVariants({ size: "touch" }), "mt-6 rounded-lg")}>
            See what else {shop.name} has
          </Link>
        </main>
      </ShopTheme>
    );
  }

  const off = percentOff(product);
  const soldOut = isSoldOut(product);
  const question = `Hi ${shop.name}, I have a question about ${product.name} (${shop.code}-${product.code}).`;
  const category = categoryOf(product);
  // More from the shop: the same category first, then the newest.
  const more = [
    ...products.filter((p) => p.id !== product.id && category && categoryOf(p) === category),
    ...products.filter((p) => p.id !== product.id && (!category || categoryOf(p) !== category)),
  ].slice(0, 8);

  return (
    <ShopTheme shop={shop}>
      <StoreBar shop={shop} />
      <main className="mx-auto w-full max-w-6xl flex-1 pb-36 sm:px-5 sm:pt-5 md:pb-16">
        <div className="md:grid md:grid-cols-2 md:items-start md:gap-10 lg:gap-14">
          <div className="md:sticky md:top-[calc(5.5rem+env(safe-area-inset-top))]">
            <Gallery
              images={product.images}
              name={product.name}
              badge={
                soldOut ? <Stamp tone="dark">Sold out</Stamp> : off !== null ? <Stamp>-{off}%</Stamp> : undefined
              }
            />
          </div>

          <div className="px-4 pt-5 sm:px-0 md:pt-2">
            {category && (
              <p className="text-xs font-bold tracking-wider text-primary uppercase">{category}</p>
            )}
            <h1 className="mt-1 text-2xl leading-tight font-extrabold tracking-tight text-balance sm:text-3xl lg:text-4xl">
              {product.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <PriceTag size="lg" was={wasPrice(product)}>
                {priceLabel(product)}
              </PriceTag>
              {off !== null && !soldOut && (
                <span className="rounded-lg bg-stamp/10 px-2.5 py-1 text-xs font-bold text-stamp">
                  You save {off}%
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {soldOut ? (
                <span className="font-semibold text-stamp">Sold out for now</span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  <span className="size-2 rounded-full bg-success" /> In stock
                </span>
              )}
            </div>

            <AddToCart slug={shop.slug} product={product} />

            {product.description && (
              <section className="mt-7">
                <h2 className="text-sm font-bold">Details</h2>
                <p className="mt-2 leading-relaxed whitespace-pre-line text-foreground/80">{product.description}</p>
              </section>
            )}

            <div className="mt-7 grid gap-2 rounded-2xl bg-muted/70 p-4 text-sm">
              <p className="flex gap-3">
                <MessageCircle className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  Your cart goes to {shop.name} on WhatsApp. You agree payment and delivery in the chat.
                </span>
              </p>
            </div>

            <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
              <a
                href={whatsappLink(shop.phone, question)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-semibold hover:bg-muted"
              >
                <WhatsAppIcon className="text-whatsapp" /> Ask about this
              </a>
              <ShareLink
                title={product.name}
                text={`${product.name} - ${priceLabel(product)}`}
                path={productPath(shop, product)}
                label="Share"
                className="h-12 border border-border bg-card px-5 text-sm hover:bg-muted"
              />
            </div>
          </div>
        </div>

        {more.length > 0 && (
          <section className="mt-12 px-4 sm:px-0">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold tracking-tight">More from {shop.name}</h2>
              <Link href={shopPath(shop)} className="text-sm font-semibold text-primary">
                See all
              </Link>
            </div>
            <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
              {more.map((p) => (
                <li key={p.id} className="w-[42%] shrink-0 snap-start sm:w-auto">
                  <ProductCard shop={shop} product={p} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <PoweredBy />
      </main>
    </ShopTheme>
  );
}
