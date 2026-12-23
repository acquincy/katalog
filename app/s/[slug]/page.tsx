import type { Metadata } from "next";
import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";
import { Phone } from "lucide-react";
import { CountStep, ReachLink } from "@/components/count-step";
import { ShopAvatar } from "@/components/shop-avatar";
import { ShopFront, SignDetails, SignName } from "@/components/signboard";
import { ShopBrowser } from "@/components/store/shop-browser";
import { ShopMore } from "@/components/store/shop-more";
import { PoweredBy, ShopMissing, ShopTheme, StoreBar, StoreSkeleton } from "@/components/store/store-header";
import { localPhone } from "@/lib/phone";
import { getOrigin } from "@/lib/server/origin";
import { getPublicShop } from "@/lib/server/store";
import { keepMark } from "@/lib/source";

type Params = Promise<{ slug: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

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

export default function ShopPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <Shop params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Shop({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return <ShopMissing />;
  // an old username: forward to the shop's current one
  if (data.shop.slug !== slug.toLowerCase()) permanentRedirect(`/s/${data.shop.slug}${keepMark(await searchParams)}`);
  const { shop, products } = data;

  return (
    <ShopTheme shop={shop}>
      <CountStep slug={shop.slug} step="visit" />
      <StoreBar shop={shop} back={false} chatText={`Hi ${shop.name}, I saw your shop on Katalog.`} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-5 md:px-8">
        {/* the shop front, the same one the seller sees. GATE: IDEA-WP-22-14 */}
        <ShopFront
          picture={<ShopAvatar shop={shop} />}
          right={
            <ShopMore
              name={shop.name}
              share={{ title: shop.name, text: shop.tagline || `Shop ${shop.name}`, path: `/s/${shop.slug}` }}
            />
          }
        >
          <SignName as="h1">{shop.name}</SignName>
          {shop.tagline && <p className="shop-about">{shop.tagline}</p>}
          <SignDetails
            location={shop.location}
            phone={
              <ReachLink
                slug={shop.slug}
                href={`tel:+${shop.phone}`}
                className="relative inline-flex items-center gap-1.5 whitespace-nowrap outline-none after:absolute after:-inset-x-2 after:-inset-y-3 focus-visible:underline"
              >
                <Phone aria-hidden className="size-4 shrink-0" strokeWidth={2} />
                {localPhone(shop.phone)}
              </ReachLink>
            }
          />
        </ShopFront>

        <ShopBrowser shop={shop} products={products} />
        <PoweredBy />
      </main>
    </ShopTheme>
  );
}
