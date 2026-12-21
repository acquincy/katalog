import { getPublicShop } from "@/lib/server/store";
import { cardPhoto, shareCard } from "@/lib/server/share-card";

/** The link preview for a whole shop. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return shareCard({ title: "Katalog" });
  const { shop, products } = data;
  const cover = products.find((p) => p.images.length > 0)?.images[0];
  const [photo, logo] = await Promise.all([cardPhoto(cover), cardPhoto(shop.logo)]);
  return shareCard({
    title: shop.name,
    line: shop.tagline || null,
    handle: `@${shop.slug}`,
    photo,
    avatar: { photo: logo, name: shop.name },
  });
}
