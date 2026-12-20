import { priceLabel } from "@/lib/catalog";
import { getPublicShop } from "@/lib/server/store";
import { cardPhoto, shareCard } from "@/lib/server/share-card";

/** The link preview for one product: its photo, name and price. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; code: string }> }) {
  const { slug, code } = await params;
  const data = await getPublicShop(slug);
  const product = data?.products.find((p) => p.code.toLowerCase() === code.toLowerCase());
  if (!data || !product) return shareCard({ title: "Katalog" });
  return shareCard({
    title: product.name,
    line: priceLabel(product),
    handle: `@${data.shop.slug}`,
    photo: await cardPhoto(product.images[0]),
  });
}
