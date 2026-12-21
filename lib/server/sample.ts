import type { Product, Shop } from "../types";
import { samplePhotoName } from "../sample-photos";
import { uuidv7 } from "./store";

/**
 * Sample catalogue for a first look, built on the canonical example in
 * CLAUDE.md §3 (Amaka Styles; ₦35,000 = 3500000 kobo). Each sample sits in one
 * of the ready-made categories, with sizes from that category's set
 * (lib/categories.ts, IDEA-WP-22-5).
 */
export function sampleProducts(shop: Shop, now: string): Product[] {
  const base = (
    n: number,
    name: string,
    price_kobo: number,
    description: string,
    extra: Partial<Product> = {},
  ): Product => ({
    id: uuidv7(),
    shop_id: shop.id,
    code: `P${n}`,
    name,
    description,
    price_kobo,
    stock: null,
    is_active: true,
    images: [],
    variants: [],
    created_at: new Date(Date.parse(now) - n * 60_000).toISOString(),
    updated_at: now,
    ...extra,
  });

  const photo = (key: string) => [samplePhotoName(key)];
  return [
    base(1, "Ankara Wrap Dress", 3_500_000, "Hand-cut Ankara, fully lined. Made to order in 3 days.", {
      images: photo("dress"),
      category: "Clothing",
      variants: ["S", "M", "L"].map((size, i) => ({
        id: uuidv7(),
        code: `V${i + 1}`,
        name: size,
        price_kobo: null,
        stock: null,
      })),
    }),
    base(2, "Adire Two-Piece Set", 2_850_000, "Top and palazzo trousers in indigo adire.", { category: "Clothing", images: photo("set") }),
    base(3, "Beaded Clutch Bag", 1_200_000, "Handmade beadwork with a gold chain strap.", { category: "Other", images: photo("clutch") }),
    base(4, "Aso-Oke Head Wrap", 850_000, "Ready-tied gele. One size fits all.", { category: "Clothing", stock: 0, images: photo("gele") }),
    base(5, "Block Heel Pumps", 2_200_000, "Patent leather, 6 cm block heel. Sizes 37 to 42.", {
      images: photo("heels"),
      category: "Shoes",
      variants: ["37", "38", "39", "40", "41", "42"].map((size, i) => ({
        id: uuidv7(),
        code: `V${i + 1}`,
        name: size,
        price_kobo: null,
        stock: null,
      })),
    }),
    base(6, "Oud Perfume 100ml", 1_800_000, "Warm oud and vanilla. Lasts all day.", {
      category: "Beauty and perfume",
      images: photo("perfume"),
    }),
  ];
}
