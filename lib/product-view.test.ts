import { describe, expect, it } from "vitest";
import { arrange, shownView, toView, viewsFor } from "./product-view";
import type { Product } from "./types";

const item = (id: string, price_kobo: number, stock: number | null = null): Product => ({
  id,
  shop_id: "s1",
  code: id,
  name: id,
  description: "",
  price_kobo,
  stock,
  is_active: true,
  images: [],
  variants: [],
  created_at: "2026-12-20T10:00:00.000Z",
  updated_at: "2026-12-20T10:00:00.000Z",
});
const ids = (list: Product[]) => list.map((p) => p.id);

describe("the saved view", () => {
  it("is kept when it is one we know", () => {
    expect(toView("list", "shop")).toBe("list");
    expect(toView("swipe", "shop")).toBe("swipe");
  });
  it("starts customers on large photos and the seller on the list when nothing, or nonsense, was saved", () => {
    expect(toView(null, "shop")).toBe("large");
    expect(toView("table", "shop")).toBe("large");
    expect(toView(null, "seller")).toBe("list");
  });
});

describe("a wide screen", () => {
  it("offers no swiping, and calls the swiping row a grid", () => {
    expect(viewsFor(true).map((v) => v.id)).toEqual(["grid", "list", "large"]);
    expect(shownView("swipe", true)).toBe("grid");
    expect(shownView("large", true)).toBe("large");
  });
  it("leaves a phone's choices alone", () => {
    expect(viewsFor(false)).toHaveLength(4);
    expect(shownView("swipe", false)).toBe("swipe");
  });
});

describe("arrange", () => {
  const list = [item("a", 300, 0), item("b", 100), item("c", 200)];
  it("keeps the order it was given for Newest", () => {
    expect(ids(arrange(list, "new"))).toEqual(["a", "b", "c"]);
  });
  it("sorts by price both ways without touching the original", () => {
    expect(ids(arrange(list, "low"))).toEqual(["b", "c", "a"]);
    expect(ids(arrange(list, "high"))).toEqual(["a", "c", "b"]);
    expect(ids(list)).toEqual(["a", "b", "c"]);
  });
  it("puts what is sold out last for customers, whatever the order", () => {
    expect(ids(arrange(list, "new", true))).toEqual(["b", "c", "a"]);
    expect(ids(arrange(list, "high", true))).toEqual(["c", "b", "a"]);
  });
});
