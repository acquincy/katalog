import { isSoldOut } from "./catalog";
import type { Product, Shop } from "./types";

/** What the seller's home tells them to do. Pure: it only reads the shop. GATE: IDEA-WP-22-17 */

export type SetupStep = {
  key: "photo" | "location" | "product" | "tagline" | "share";
  title: string;
  hint: string;
  /** the words on its button */
  action: string;
  href: string;
  done: boolean;
};

/**
 * What a shop needs before customers can use it, in the order to do it. The first one
 * not done is the seller's next step. A step comes back if it stops being true: hiding
 * every product, say, leaves customers an empty shop.
 */
export function setupSteps(
  shop: Pick<Shop, "logo" | "location" | "tagline" | "shared_at">,
  products: Pick<Product, "is_active">[],
): SetupStep[] {
  const allHidden = products.length > 0 && !products.some((p) => p.is_active);
  return [
    {
      key: "photo",
      title: "Add a profile photo",
      hint: "Your logo or a photo of you.",
      action: "Add photo",
      href: "/settings?edit=photo",
      done: Boolean(shop.logo),
    },
    {
      key: "location",
      title: "Add your location",
      hint: "Your city or area.",
      action: "Add location",
      href: "/settings?edit=location",
      done: Boolean(shop.location?.trim()),
    },
    allHidden
      ? {
          key: "product",
          title: "Show a product",
          hint: "All your products are hidden.",
          action: "See products",
          href: "/products",
          done: false,
        }
      : {
          key: "product",
          title: "Add a product",
          hint: "A photo, a name and a price.",
          action: "Add product",
          href: "/products/new",
          done: products.length > 0,
        },
    {
      key: "tagline",
      title: "Say what you sell",
      hint: "One line under your shop name.",
      action: "Write it",
      href: "/settings?edit=tagline",
      done: Boolean(shop.tagline.trim()),
    },
    {
      key: "share",
      title: "Share your shop",
      hint: "Post it where your customers are.",
      action: "Share shop",
      href: "/share",
      done: Boolean(shop.shared_at),
    },
  ];
}

export type Fix = { key: "sold-out" | "no-photo"; title: string; action: string; href: string };

/** Products customers can see but cannot buy or cannot picture. One opens itself; more open the list. */
export function thingsToFix(products: Product[]): Fix[] {
  const live = products.filter((p) => p.is_active);
  const fix = (key: Fix["key"], found: Product[], one: string, many: string, action: string): Fix[] =>
    found.length === 0
      ? []
      : found.length === 1
        ? [{ key, title: `${found[0].name} ${one}`, action, href: `/products/${found[0].id}` }]
        : [{ key, title: `${found.length} products ${many}`, action: "See them", href: "/products" }];
  return [
    ...fix("sold-out", live.filter(isSoldOut), "is sold out", "are sold out", "Update"),
    ...fix("no-photo", live.filter((p) => p.images.length === 0), "has no photo", "have no photo", "Add photo"),
  ];
}

/** The numbers on the home's Products button. */
export function productCounts(products: Product[]): { live: number; soldOut: number; hidden: number } {
  const live = products.filter((p) => p.is_active);
  return { live: live.length, soldOut: live.filter(isSoldOut).length, hidden: products.length - live.length };
}
