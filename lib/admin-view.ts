import { categoryOf, priceLabel } from "./catalog";
import type { Flag } from "./content-check";
import type { CheckedProduct, CheckedShop } from "./moderation";

/** What one card on the admin screens shows; plain values, so it can cross to the browser. GATE: IDEA-WP-22-18 */
export type AdminCard = {
  kind: "shop" | "product";
  id: string;
  fingerprint: string;
  title: string;
  /** a product's price and category; a shop's @username */
  line: string;
  text: string;
  photos: string[];
  shopId: string;
  shopName: string;
  flags: Flag[];
  reason: string | null;
  editedSince: boolean;
  waiting: boolean;
  /** off the site because the seller hid it */
  hidden: boolean;
};

export function toCard(item: CheckedShop | CheckedProduct): AdminCard {
  const common = {
    kind: item.kind,
    id: item.id,
    fingerprint: item.fingerprint,
    title: item.title,
    shopId: item.shop.id,
    shopName: item.shop.name,
    flags: item.flags,
    reason: item.takenDown?.reason ?? null,
    editedSince: item.editedSince,
    waiting: item.needsReview,
  };
  if (item.kind === "shop") {
    const { slug, tagline, logo } = item.shop;
    return { ...common, line: `@${slug}`, text: tagline, photos: logo ? [logo] : [], hidden: false };
  }
  const { product } = item;
  return {
    ...common,
    line: [priceLabel(product), categoryOf(product)].filter(Boolean).join(" · "),
    text: product.description,
    photos: product.images,
    hidden: !product.is_active,
  };
}
