import type { Product, Shop } from "../types";
import { samplePhotoName } from "../sample-photos";
import { uuidv7 } from "./store";

/**
 * Sample catalogue for a first look, built on the canonical example in
 * CLAUDE.md §3 (Amaka Styles; ₦35,000 = 3500000 kobo).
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
      category: "Dresses",
      images: photo("dress"),
      compare_at_kobo: 4_000_000,
      variants: [
        { id: uuidv7(), code: "V1", name: "Size 8", price_kobo: null, stock: 3 },
        { id: uuidv7(), code: "V2", name: "Size 10", price_kobo: null, stock: 5 },
        { id: uuidv7(), code: "V3", name: "Size 12", price_kobo: null, stock: 2 },
      ],
    }),
    base(2, "Adire Two-Piece Set", 2_850_000, "Top and palazzo trousers in indigo adire.", { stock: 6, category: "Sets", images: photo("set") }),
    base(3, "Beaded Clutch Bag", 1_200_000, "Handmade beadwork with a gold chain strap.", { stock: 2, category: "Accessories", images: photo("clutch") }),
    base(4, "Aso-Oke Head Wrap", 850_000, "Ready-tied gele. One size fits all.", { stock: 0, category: "Accessories", images: photo("gele") }),
    base(5, "Block Heel Pumps", 2_200_000, "Patent leather, 6 cm block heel. Sizes 37 to 42.", {
      category: "Shoes",
      images: photo("heels"),
      variants: ["37", "38", "39", "40", "41", "42"].map((size, i) => ({
        id: uuidv7(),
        code: `V${i + 1}`,
        name: `Size ${size}`,
        price_kobo: null,
        stock: null,
      })),
    }),
    base(6, "Oud Perfume 100ml", 1_800_000, "Warm oud and vanilla. Lasts all day.", {
      category: "Accessories",
      compare_at_kobo: 2_200_000,
      images: photo("perfume"),
    }),
  ];
}
