import { describe, expect, it } from "vitest";
import { productCounts, setupSteps, thingsToFix } from "./setup";
import type { Product } from "./types";

const product = (over: Partial<Product> = {}): Product => ({
  id: "p1",
  shop_id: "s1",
  code: "P1",
  name: "Ankara gown",
  description: "",
  price_kobo: 3500000,
  stock: null,
  is_active: true,
  images: ["a.jpg"],
  variants: [],
  created_at: "2026-12-20T10:00:00.000Z",
  updated_at: "2026-12-20T10:00:00.000Z",
  ...over,
});

const bare = { logo: null, location: "", tagline: "", shared_at: null };
const next = (...args: Parameters<typeof setupSteps>) => setupSteps(...args).find((s) => !s.done)?.key;

describe("setupSteps", () => {
  it("starts with nothing done", () => {
    expect(setupSteps(bare, []).every((s) => !s.done)).toBe(true);
  });

  it("sends a seller who answered every setup question to their first product", () => {
    expect(next({ ...bare, logo: "me.jpg", location: "Lekki" }, [])).toBe("product");
  });

  it("does not count blank words as an answer", () => {
    expect(next({ ...bare, logo: "me.jpg", location: "  " }, [])).toBe("location");
  });

  it("is finished once everything is there and the shop was shared", () => {
    const shop = { logo: "me.jpg", location: "Lekki", tagline: "Gowns", shared_at: "2026-12-20T10:00:00.000Z" };
    expect(next(shop, [product()])).toBeUndefined();
  });

  it("asks for a product back on show when all of them are hidden", () => {
    const step = setupSteps(bare, [product({ is_active: false })]).find((s) => s.key === "product");
    expect(step).toMatchObject({ done: false, title: "Show a product", href: "/products" });
  });
});

describe("thingsToFix", () => {
  it("is empty when every product can be bought", () => {
    expect(thingsToFix([product(), product({ stock: 3 })])).toEqual([]);
  });

  it("opens the product itself when there is one", () => {
    expect(thingsToFix([product({ stock: 0 })])).toEqual([
      { key: "sold-out", title: "Ankara gown is sold out", action: "Update", href: "/products/p1" },
    ]);
  });

  it("counts them when there are more, and leaves hidden ones alone", () => {
    const fixes = thingsToFix([
      product({ images: [] }),
      product({ images: [] }),
      product({ stock: 0, is_active: false }),
    ]);
    expect(fixes).toEqual([
      { key: "no-photo", title: "2 products have no photo", action: "See them", href: "/products" },
    ]);
  });
});

it("counts sold-out products among the live ones", () => {
  expect(productCounts([product(), product({ stock: 0 }), product({ is_active: false })])).toEqual({
    live: 2,
    soldOut: 1,
    hidden: 1,
  });
});
