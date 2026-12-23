import { describe, expect, it } from "vitest";
import { categoriesOf, freeSlug, percentOff, productCaption, sectionsOf, tiktokCaption, wasPrice } from "./catalog";
import type { Product } from "./types";

describe("freeSlug", () => {
  it("keeps the name's link when nobody has it", () => {
    expect(freeSlug("amaka-styles", ["tunde-shoes"])).toBe("amaka-styles");
  });
  it("adds the first free number when it is taken", () => {
    expect(freeSlug("amaka-styles", ["amaka-styles"])).toBe("amaka-styles-2");
    expect(freeSlug("amaka-styles", ["amaka-styles", "amaka-styles-2"])).toBe("amaka-styles-3");
  });
});

// The canonical example: ₦35,000 = 3500000 kobo.
const dress = (extra: Partial<Product> = {}): Product => ({
  id: "p1",
  shop_id: "s1",
  code: "P1",
  name: "Ankara Wrap Dress",
  description: "",
  price_kobo: 3_500_000,
  stock: null,
  is_active: true,
  images: [],
  variants: [],
  created_at: "2026-12-20T10:00:00.000Z",
  updated_at: "2026-12-20T10:00:00.000Z",
  ...extra,
});

describe("sale prices", () => {
  it("shows the old price and the whole percent off", () => {
    const p = dress({ compare_at_kobo: 4_000_000 });
    expect(wasPrice(p)).toBe(4_000_000);
    expect(percentOff(p)).toBe(12); // 12.5% rounds down, never overstates the saving
  });
  it("ignores an old price that is not higher", () => {
    expect(wasPrice(dress({ compare_at_kobo: 3_500_000 }))).toBeNull();
    expect(percentOff(dress({ compare_at_kobo: null }))).toBeNull();
    expect(percentOff(dress())).toBeNull();
  });
  it("compares with the cheapest option", () => {
    const p = dress({
      compare_at_kobo: 4_000_000,
      variants: [
        { id: "v1", code: "V1", name: "Size 8", price_kobo: 3_000_000, stock: null },
        { id: "v2", code: "V2", name: "Size 10", price_kobo: null, stock: null },
      ],
    });
    expect(percentOff(p)).toBe(25);
  });
  it("puts the old price in the caption", () => {
    expect(productCaption(dress({ compare_at_kobo: 4_000_000 }), "https://k.ng/s/a/p/p1").split("\n")[0]).toBe(
      "Ankara Wrap Dress - ₦35,000 (was ₦40,000)",
    );
  });
});

describe("categoriesOf", () => {
  it("groups case-insensitively, keeps the first spelling and counts", () => {
    const list = [dress({ category: "Dresses" }), dress({ category: "dresses " }), dress({ category: "Bags" }), dress()];
    expect(categoriesOf(list)).toEqual([
      { name: "Dresses", count: 2 },
      { name: "Bags", count: 1 },
    ]);
  });
});

describe("sectionsOf", () => {
  it("follows the seller's order, keeps empty sections and adds unlisted ones last", () => {
    const list = [dress({ id: "a", category: "bags" }), dress({ id: "b", category: "Dresses" }), dress({ id: "c", category: "Hats" }), dress({ id: "d" })];
    const out = sectionsOf({ sections: ["Dresses", "Shoes", "Bags"] }, list);
    expect(out.map((s) => [s.name, s.products.map((p) => p.id)])).toEqual([
      ["Dresses", ["b"]],
      ["Shoes", []],
      ["Bags", ["a"]],
      ["Hats", ["c"]],
    ]);
  });
});

describe("tiktokCaption", () => {
  const url = "https://k.ng/s/a/p/p1";

  it("swaps the link for the one in the bio", () => {
    const caption = tiktokCaption(productCaption(dress({ description: "Soft Ankara." }), url), url);
    expect(caption).not.toContain("k.ng");
    expect(caption).not.toContain("👉");
    expect(caption).toContain("Soft Ankara.");
    expect(caption.endsWith("\n\nOrder from the link in my bio.")).toBe(true);
  });

  it("keeps what the seller typed", () => {
    expect(tiktokCaption(`New in today! ${url}`, url)).toBe("New in today!\n\nOrder from the link in my bio.");
  });
});
