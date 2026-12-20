import type { Metadata } from "next";
import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";
import { MessageCircle, Package } from "lucide-react";
import { InstallButton } from "@/components/pwa/install-button";
import { ShopAvatar } from "@/components/shop-avatar";
import { ShareLink } from "@/components/store/share-link";
import { ShopBrowser } from "@/components/store/shop-browser";
import { PoweredBy, ShopMissing, ShopTheme, StoreBar, StoreSkeleton } from "@/components/store/store-header";
import { WhatsAppIcon } from "@/components/store/whatsapp-icon";
import { whatsappLink } from "@/lib/phone";
import { getOrigin } from "@/lib/server/origin";
import { getPublicShop } from "@/lib/server/store";

type Params = Promise<{ slug: string }>;

/** The preview card WhatsApp, Instagram and Facebook show when the link is pasted. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return { title: "Shop not available" };
  const origin = await getOrigin();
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
      // Katalog's branded card (lib/server/share-card.tsx)
      images: [{ url: `${origin}/s/${data.shop.slug}/preview.png`, width: 1200, height: 630, alt: data.shop.name }],
    },
    twitter: { card: "summary_large_image" },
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
  // an old username: forward to the shop's current one
  if (data.shop.slug !== slug.toLowerCase()) permanentRedirect(`/s/${data.shop.slug}`);
  const { shop, products } = data;
  const count = products.length;

  return (
    <ShopTheme shop={shop}>
      <StoreBar shop={shop} back={false} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 sm:px-5 md:px-8 md:pt-6">
        {/* The shop's front: a violet band, the profile photo over its edge, then name and actions. */}
        <section className="overflow-hidden rounded-3xl bg-card shadow-soft ring-1 ring-foreground/5">
          <div className="bg-hero relative h-28 sm:h-36 md:h-44">
            <svg aria-hidden className="absolute -top-10 right-6 size-56 opacity-[0.15]" viewBox="0 0 200 200">
              {[28, 48, 68, 88].map((r) => (
                <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="white" strokeWidth="1.2" />
              ))}
            </svg>
          </div>
          <div className="px-4 pb-5 sm:px-6 md:flex md:items-end md:gap-6 md:pb-6">
            <ShopAvatar
              shop={shop}
              className="relative z-10 -mt-11 size-22 border-4 border-card text-2xl shadow-soft sm:-mt-14 sm:size-28 sm:text-3xl"
            />
            <div className="mt-3 min-w-0 flex-1 md:mt-0">
              <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-balance sm:text-3xl">
                {shop.name}
              </h1>
              {shop.tagline && <p className="mt-1 text-[0.95rem] text-muted-foreground">{shop.tagline}</p>}
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Package className="size-4" />
                  {count} {count === 1 ? "product" : "products"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="size-4" />
                  Orders on WhatsApp
                </span>
              </p>
            </div>
            <div className="mt-4 grid grid-cols-[1fr_auto] gap-2 md:mt-0 md:flex md:shrink-0">
              <a
                href={whatsappLink(shop.phone, `Hi ${shop.name}, I saw your shop on Katalog.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-whatsapp px-6 font-semibold text-white shadow-soft transition-transform active:scale-[0.98]"
              >
                <WhatsAppIcon /> Chat with us
              </a>
              <ShareLink
                title={shop.name}
                text={shop.tagline || `Shop ${shop.name}`}
                path={`/s/${shop.slug}`}
                label={`Share ${shop.name}`}
                iconOnly
                className="size-12 border border-border bg-card text-foreground hover:bg-muted"
              />
            </div>
          </div>
          <InstallButton
            name={shop.name}
            className="mx-4 mb-4 flex h-11 w-[calc(100%-2rem)] bg-secondary text-sm text-secondary-foreground sm:mx-6 sm:w-auto sm:px-5"
          />
        </section>

        <ShopBrowser shop={shop} products={products} />
        <PoweredBy />
      </main>
    </ShopTheme>
  );
}
