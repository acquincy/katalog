import type { Product, Shop } from "../types";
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

  return [
    base(1, "Ankara Wrap Dress", 3_500_000, "Hand-cut Ankara, fully lined. Made to order in 3 days.", {
      variants: [
        { id: uuidv7(), code: "V1", name: "Size 8", price_kobo: null, stock: 3 },
        { id: uuidv7(), code: "V2", name: "Size 10", price_kobo: null, stock: 5 },
        { id: uuidv7(), code: "V3", name: "Size 12", price_kobo: null, stock: 2 },
      ],
    }),
    base(2, "Adire Two-Piece Set", 2_850_000, "Top and palazzo trousers in indigo adire.", { stock: 6 }),
    base(3, "Beaded Clutch Bag", 1_200_000, "Handmade beadwork with a gold chain strap.", { stock: 2 }),
    base(4, "Aso-Oke Head Wrap", 850_000, "Ready-tied gele. One size fits all.", { stock: 0 }),
  ];
}
