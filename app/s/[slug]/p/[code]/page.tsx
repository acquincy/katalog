import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MessageCircle } from "lucide-react";
import { ItemNo, PriceTag } from "@/components/catalogue";
import { ProductImage } from "@/components/product-image";
import { AddToCart } from "@/components/store/add-to-cart";
import { FloatingCart } from "@/components/store/floating-cart";
import { ShopMissing, ShopTheme, StoreBar, StoreSkeleton } from "@/components/store/store-header";
import { buttonVariants } from "@/components/ui/button";
import { mediaPath, priceLabel, productPath, shopPath, stockLabel, totalStock } from "@/lib/catalog";
import { whatsappLink } from "@/lib/phone";
import { getOrigin } from "@/lib/server/origin";
import { getPublicShop } from "@/lib/server/store";
import { cn } from "@/lib/utils";

type Params = Promise<{ slug: string; code: string }>;

async function load(params: Params) {
  const { slug, code } = await params;
  const data = await getPublicShop(slug);
  if (!data) return null;
  const product = data.products.find((p) => p.code.toLowerCase() === code.toLowerCase()) ?? null;
  return { shop: data.shop, product };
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
      images: product.images[0] ? [{ url: `${origin}${mediaPath(product.images[0])}` }] : undefined,
    },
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
  const { shop, product } = data;

  if (!product) {
    return (
      <ShopTheme shop={shop}>
        <StoreBar shop={shop} />
        <main className="mx-auto w-full max-w-md flex-1 px-6 py-20 text-center">
          <h1 className="text-2xl font-bold">This product is no longer available</h1>
          <Link href={shopPath(shop)} className={cn(buttonVariants({ size: "touch" }), "mt-6")}>
            See what else {shop.name} has
          </Link>
        </main>
      </ShopTheme>
    );
  }

  const stock = totalStock(product);
  const question = `Hi ${shop.name}, I have a question about ${product.name} (${shop.code}-${product.code}).`;

  return (
    <ShopTheme shop={shop}>
      <StoreBar shop={shop} />
      <main className="mx-auto w-full max-w-5xl flex-1 pb-32 md:grid md:grid-cols-2 md:items-start md:gap-8 md:px-4 md:pt-6">
        <div className="md:sticky md:top-20">
        <div data-fly-source>
        {product.images.length > 1 ? (
          <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto md:rounded-2xl">
            {product.images.map((image, i) => (
              <ProductImage
                key={image}
                image={image}
                name={`${product.name}, photo ${i + 1}`}
                priority={i === 0}
                className="aspect-square w-full shrink-0 snap-center"
              />
            ))}
          </div>
        ) : (
          <ProductImage
            image={product.images[0]}
            name={product.name}
            sizes="full"
            priority
            className="aspect-square w-full md:rounded-2xl"
          />
        )}
        </div>
        {product.images.length > 1 && (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Swipe for {product.images.length} photos
          </p>
        )}
        </div>

        <div className="px-4 pt-4 md:px-0 md:pt-0">
          <ItemNo code={product.code} className="text-xs" />
          <h1 className="mt-0.5 text-[1.7rem] leading-tight font-bold text-balance md:text-4xl">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <PriceTag size="lg">{priceLabel(product)}</PriceTag>
            {stock !== null && stock > 0 && stock <= 5 && (
              <span className="text-sm font-semibold text-stamp">Only {stockLabel(product)}</span>
            )}
          </div>

          <AddToCart slug={shop.slug} product={product} />
          <FloatingCart slug={shop.slug} />

          {product.description && (
            <p className="mt-5 leading-relaxed whitespace-pre-line text-foreground/85">{product.description}</p>
          )}

          <a
            href={whatsappLink(shop.phone, question)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "touch-sm" }), "mt-6 w-full")}
          >
            <MessageCircle className="text-whatsapp" /> Ask the seller on WhatsApp
          </a>
        </div>
      </main>
    </ShopTheme>
  );
}
