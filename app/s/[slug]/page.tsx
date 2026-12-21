import type { Metadata } from "next";
import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";
import { MapPin, Phone } from "lucide-react";
import { InstallButton } from "@/components/pwa/install-button";
import { ChatIcon, ShopCard, ShopName } from "@/components/sticker";
import { ShareLink } from "@/components/store/share-link";
import { ShopBrowser } from "@/components/store/shop-browser";
import { PoweredBy, ShopMissing, ShopTheme, StoreBar, StoreSkeleton } from "@/components/store/store-header";
import { localPhone, whatsappLink } from "@/lib/phone";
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
  // pills on the violet card: white outline, white words
  const onViolet =
    "h-10 shrink-0 text-white shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.7)] hover:bg-white/10 focus-visible:ring-white";

  return (
    <ShopTheme shop={shop}>
      <StoreBar shop={shop} back={false} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 sm:px-5 md:px-8 md:pt-6">
        {/* The shop card, the same one the seller sees: roof, checker, name with its K badge. GATE: IDEA-WP-22-5 */}
        <ShopCard className="mr-[3px] mb-[3px]">
          <div className="flex flex-col items-start gap-2 px-4 pt-3 pb-4">
            <h1 className="max-w-full font-heading text-[1.625rem] leading-[1.12] font-extrabold tracking-[-0.03em] break-words">
              <ShopName name={shop.name} />
            </h1>
            {shop.tagline && <p className="text-sm leading-snug">{shop.tagline}</p>}
            <div className="flex max-w-full flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] font-semibold">
              {shop.location && (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <MapPin aria-hidden className="size-[15px] shrink-0" strokeWidth={2.2} />
                  <span className="truncate">{shop.location}</span>
                </span>
              )}
              <a
                href={`tel:+${shop.phone}`}
                className="relative inline-flex items-center gap-1.5 whitespace-nowrap outline-none after:absolute after:-inset-x-2 after:-inset-y-3 focus-visible:underline"
              >
                <Phone aria-hidden className="size-[15px] shrink-0" strokeWidth={2.2} />
                {localPhone(shop.phone)}
              </a>
            </div>
            <div className="mt-2 flex max-w-full flex-wrap items-center gap-2">
              <a
                href={whatsappLink(shop.phone, `Hi ${shop.name}, I saw your shop on Katalog.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-white pr-[18px] pl-[13px] text-sm font-semibold text-ink outline-none transition-transform focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary active:scale-95"
              >
                <ChatIcon className="text-primary" />
                Chat
              </a>
              <ShareLink
                title={shop.name}
                text={shop.tagline || `Shop ${shop.name}`}
                path={`/s/${shop.slug}`}
                label="Share"
                className={`${onViolet} pr-[18px] pl-[13px]`}
              />
              <InstallButton name={shop.name} iconOnly className={`${onViolet} w-10`} />
            </div>
          </div>
        </ShopCard>

        <ShopBrowser shop={shop} products={products} />
        <PoweredBy />
      </main>
    </ShopTheme>
  );
}
