import type { Product, Shop } from "../types";
import { samplePhotoName, type SamplePhoto } from "../sample-photos";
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

  const photo = (key: SamplePhoto) => [samplePhotoName(key)];
  const sizes = (...names: string[]) =>
    names.map((name, i) => ({ id: uuidv7(), code: `V${i + 1}`, name, price_kobo: null, stock: null }));

  return [
    base(1, "Printed Shirt", 3_500_000, "Short sleeves, all-over print, easy fit.", {
      images: photo("shirt"),
      category: "Clothing",
      variants: sizes("S", "M", "L"),
    }),
    base(2, "Wax Print Fabric", 2_850_000, "Soft cotton wax print. Pick your yards.", {
      images: photo("fabric"),
      category: "Fabric",
      variants: sizes("5 yd", "6 yd"),
    }),
    base(3, "Yellow Handbag", 1_200_000, "Croc-pattern handbag with a top handle.", { category: "Other", images: photo("handbag") }),
    base(4, "Print Head Wrap", 850_000, "Easy to tie. One size fits all.", { category: "Clothing", stock: 0, images: photo("headwrap") }),
    base(5, "Block Heel Pumps", 2_200_000, "Black pumps on a patterned block heel. Sizes 37 to 42.", {
      images: photo("heels"),
      category: "Shoes",
      variants: sizes("37", "38", "39", "40", "41", "42"),
    }),
    base(6, "Oud Perfume 100ml", 1_800_000, "Warm oud and vanilla. Lasts all day.", {
      category: "Beauty and perfume",
      images: photo("perfume"),
    }),
    base(7, "Gold Strappy Heels", 2_700_000, "Gold sandals with a slim heel. Sizes 37 to 41.", {
      images: photo("gold-heels"),
      category: "Shoes",
      variants: sizes("37", "38", "39", "40", "41"),
    }),
    base(8, "Denim Shorts", 800_000, "Light blue denim with turned-up hems.", {
      images: photo("shorts"),
      category: "Clothing",
      variants: sizes("S", "M", "L", "XL"),
    }),
    base(9, "Wireless Headphones", 4_500_000, "Over-ear, soft pads. Black.", { category: "Phones and gadgets", images: photo("headphones") }),
    base(10, "Leather Strap Watch", 3_500_000, "Steel case on a brown leather strap.", { category: "Other", images: photo("watch") }),
  ];
}
