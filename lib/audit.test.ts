import { describe, expect, it } from "vitest";
import { diffDb, matchesFilter, type AuditEntry } from "./audit";
import type { Db, Product, Shop } from "./types";

const shop: Shop = {
  id: "s1", name: "Amaka Styles", slug: "amaka-styles", code: "AMK", phone: "2348030000001",
  tagline: "", next_product_no: 2, created_at: "2026-12-01T00:00:00.000Z",
};
const product: Product = {
  id: "p1", shop_id: "s1", code: "P1", name: "Dress", description: "", price_kobo: 3_500_000, stock: null,
  is_active: true, images: ["a.jpg"], variants: [], created_at: shop.created_at, updated_at: shop.created_at,
};
const db = (s: Partial<Shop> | null, ...products: Product[]): Db => ({ version: 1, shop: s && { ...shop, ...s }, products });

describe("diffDb", () => {
  it("records nothing when nothing changed", () => {
    expect(diffDb(db({}, product), db({}, { ...product, updated_at: "later" }))).toEqual([]);
  });

  it("records a shop opening, and each product added or deleted", () => {
    expect(diffDb(db(null), db({}, product)).map((e) => e.action)).toEqual(["shop.created", "product.created"]);
    const [gone] = diffDb(db({}, product), db({}));
    expect(gone).toMatchObject({ action: "product.deleted", product: { code: "P1", name: "Dress" }, image: "a.jpg" });
  });

  it("says what a price was and is", () => {
    const [entry] = diffDb(db({}, product), db({}, { ...product, price_kobo: 4_000_000 }));
    expect(entry).toMatchObject({ action: "product.updated", changes: [{ field: "Price", from: "₦35,000", to: "₦40,000" }] });
  });

  it("records hiding on its own line, next to an edit made at the same time", () => {
    const actions = diffDb(db({}, product), db({}, { ...product, name: "Gown", is_active: false })).map((e) => e.action);
    expect(actions).toEqual(["product.updated", "product.hidden"]);
  });

  it("never writes a full phone number", () => {
    const text = JSON.stringify(diffDb(db({}), db({ phone: "2348031234567" })));
    expect(text).toContain("•••• 4567");
    expect(text).not.toContain("2348031234567");
    expect(text).not.toContain("2348030000001");
  });

  it("masks an account number a seller typed, and leaves sizes alone", () => {
    const [entry] = diffDb(db({}, product), db({}, { ...product, description: "GTB 0123456789. Sizes 37 38 39 40 41 42" }));
    expect(entry.changes![0].to).toBe("GTB •••• 6789. Sizes 37 38 39 40 41 42");
  });

  it("notices swapped photos even when their number is the same", () => {
    const [entry] = diffDb(db({}, product), db({}, { ...product, images: ["b.jpg"] }));
    expect(entry.changes).toEqual([{ field: "Photos", from: "1 photo", to: "1 photo (1 new)" }]);
  });

  it("writes one line when a renamed section moves its products", () => {
    const before = db({ sections: ["Bags"] }, { ...product, category: "Bags" });
    const after = db({ sections: ["Handbags"] }, { ...product, category: "Handbags" });
    expect(diffDb(before, after).map((e) => e.action)).toEqual(["shop.updated"]);
  });

  it("cuts very long text", () => {
    const [entry] = diffDb(db({}, product), db({}, { ...product, description: "x".repeat(5000) }));
    expect(entry.changes![0].to!.length).toBeLessThan(310);
  });
});

it("filters by who and what", () => {
  const entry = (action: AuditEntry["action"], actor: AuditEntry["actor"]) => ({ id: "", at: "", action, actor }) as AuditEntry;
  expect(matchesFilter(entry("product.updated", "seller"), "products")).toBe(true);
  expect(matchesFilter(entry("product.taken_down", "admin"), "products")).toBe(false);
  expect(matchesFilter(entry("product.taken_down", "admin"), "admin")).toBe(true);
  expect(matchesFilter(entry("account.created", "seller"), "shops")).toBe(true);
});
