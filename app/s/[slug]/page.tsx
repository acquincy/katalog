import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MessageCircle } from "lucide-react";
import { CatalogueCover, ItemNo, PriceTag, Stamp } from "@/components/catalogue";
import { ShopAvatar } from "@/components/shop-avatar";
import { ProductImage } from "@/components/product-image";
import { FloatingCart } from "@/components/store/floating-cart";
import { PoweredBy, ShopMissing, ShopTheme, StoreSkeleton } from "@/components/store/store-header";
import { buttonVariants } from "@/components/ui/button";
import { isSoldOut, mediaPath, priceLabel, productPath } from "@/lib/catalog";
import { whatsappLink } from "@/lib/phone";
import { getOrigin } from "@/lib/server/origin";
import { getPublicShop } from "@/lib/server/store";
import { cn } from "@/lib/utils";

type Params = Promise<{ slug: string }>;

/** The preview card WhatsApp, Instagram and Facebook show when the link is pasted. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return { title: "Shop not available" };
  const origin = await getOrigin();
  const cover = data.products.find((p) => p.images.length > 0)?.images[0];
  const description =
    data.shop.tagline || `Browse and order from ${data.shop.name}. ${data.products.length} products.`;
  return {
    title: { absolute: data.shop.name },
    description,
    openGraph: {
      title: data.shop.name,
      description,
      url: `${origin}/s/${data.shop.slug}`,
      type: "website",
      images: cover ? [{ url: `${origin}${mediaPath(cover)}` }] : undefined,
    },
  };
}

export default function ShopPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <Shop params={params} />
    </Suspense>
  );
}

async function Shop({ params }: { params: Params }) {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return <ShopMissing />;
  const { shop, products } = data;

  return (
    <ShopTheme shop={shop}>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-6 md:pt-8">
        <CatalogueCover
          meta={`${products.length} ${products.length === 1 ? "item" : "items"}`}
          name={shop.name}
          tagline={shop.tagline || undefined}
          heading="h1"
          className="md:[&_h1]:text-5xl"
          avatar={<ShopAvatar shop={shop} className="size-16 text-xl md:size-20 md:text-2xl bg-jacket-foreground/15 ring-2 ring-jacket-foreground/30" />}
        >
          <a
            href={whatsappLink(shop.phone, `Hi ${shop.name}, I saw your shop on Katalog.`)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ size: "touch-sm" }),
              "bg-jacket-foreground text-jacket hover:bg-jacket-foreground/90",
            )}
          >
            <MessageCircle /> Chat on WhatsApp
          </a>
        </CatalogueCover>

        {products.length === 0 ? (
          <p className="py-20 text-center text-muted-foreground">
            {shop.name} has not added any products yet. Check back soon.
          </p>
        ) : (
          <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {products.map((product, index) => {
              const soldOut = isSoldOut(product);
              return (
                <li key={product.id}>
                  <Link
                    href={productPath(shop, product)}
                    className="block h-full overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 transition-shadow hover:shadow-lg hover:shadow-foreground/10"
                  >
                    <div className="relative">
                      <ProductImage
                        image={product.images[0]}
                        name={product.name}
                        priority={index < 4}
                        className={cn("aspect-[4/5] w-full", soldOut && "opacity-55 grayscale")}
                      />
                      {soldOut && (
                        <Stamp className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm">
                          Sold out
                        </Stamp>
                      )}
                      {/* the price hangs off the photo like a swing tag */}
                      <PriceTag className="absolute -bottom-3 left-3 shadow-sm">{priceLabel(product)}</PriceTag>
                    </div>
                    <div className="px-3 pt-5 pb-3">
                      <ItemNo code={product.code} />
                      <p className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <PoweredBy />
      </main>
      <FloatingCart slug={shop.slug} />
    </ShopTheme>
  );
}
