import { describe, expect, it } from "vitest";
import { cartMessage, cartTotal, decodeCart, encodeCart, resolveCart } from "./cart-link";
import type { Product } from "./types";

const product = (over: Partial<Product>): Product => ({
  id: "id",
  shop_id: "shop",
  code: "P1",
  name: "Item",
  description: "",
  price_kobo: 100_000,
  stock: null,
  is_active: true,
  images: [],
  variants: [],
  created_at: "2026-12-19T00:00:00.000Z",
  updated_at: "2026-12-19T00:00:00.000Z",
  ...over,
});

const dress = product({
  id: "dress",
  code: "P1",
  name: "Ankara Wrap Dress",
  price_kobo: 3_500_000,
  variants: [
    { id: "s8", code: "V1", name: "Size 8", price_kobo: null, stock: 3 },
    { id: "s10", code: "V2", name: "Size 10", price_kobo: 3_800_000, stock: 5 },
  ],
});
const clutch = product({ id: "clutch", code: "P3", name: "Beaded Clutch Bag", price_kobo: 1_200_000, stock: 2 });
const products = [dress, clutch];

describe("cart link", () => {
  const rows = resolveCart(
    [
      { product_id: "dress", variant_id: "s10", qty: 2 },
      { product_id: "clutch", variant_id: null, qty: 1 },
    ],
    products,
  );

  it("prices each line from the catalogue, in kobo", () => {
    expect(rows.map((r) => r.unit)).toEqual([3_800_000, 1_200_000]);
    expect(cartTotal(rows)).toBe(8_800_000);
  });

  it("drops lines whose product or option is gone", () => {
    const kept = resolveCart(
      [
        { product_id: "deleted", variant_id: null, qty: 1 },
        { product_id: "dress", variant_id: null, qty: 1 },
        { product_id: "clutch", variant_id: null, qty: 1 },
      ],
      products,
    );
    expect(kept.map((r) => r.product.id)).toEqual(["clutch"]);
  });

  it("round-trips through the link", () => {
    const param = encodeCart(rows);
    expect(param).toBe("p1-v2x2.p3x1");
    expect(decodeCart(param, products)).toEqual(rows.map((r) => r.line));
  });

  it("ignores anything it does not recognise", () => {
    expect(decodeCart("p9x1.p1x1.p1-v9x1.p3x0.nonsense.<script>.P3X2", products)).toEqual([
      { product_id: "clutch", variant_id: null, qty: 2 },
    ]);
  });

  it("merges repeats and caps quantities", () => {
    expect(decodeCart("p3x60.p3x60", products)).toEqual([{ product_id: "clutch", variant_id: null, qty: 99 }]);
  });

  it("writes the WhatsApp message with items, total and the cart link", () => {
    expect(cartMessage("Amaka Styles", rows, "https://k.test/s/amaka-styles/cart?items=p1-v2x2.p3x1")).toBe(
      [
        "Hi Amaka Styles, I'd like these from your Katalog shop:",
        "",
        "2 × Ankara Wrap Dress (Size 10) - ₦76,000",
        "1 × Beaded Clutch Bag - ₦12,000",
        "",
        "Total: ₦88,000",
        "My cart: https://k.test/s/amaka-styles/cart?items=p1-v2x2.p3x1",
      ].join("\n"),
    );
  });
});
