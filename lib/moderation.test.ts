import { describe, expect, it } from "vitest";
import { checkAll, NO_MODERATION, photosOf, reviewQueue, type Moderation } from "./moderation";
import type { Product, Shop } from "./types";

const shop: Shop = {
  id: "s1", name: "Amaka Styles", slug: "amaka-styles", code: "AMK", phone: "2348030000001", logo: "logo.jpg",
  tagline: "", next_product_no: 2, created_at: "2026-12-01T00:00:00.000Z",
};
const product = (id: string, name: string, extra: Partial<Product> = {}): Product => ({
  id, shop_id: "s1", code: id.toUpperCase(), name, description: "", price_kobo: 3_500_000, stock: null, is_active: true,
  images: [`${id}.jpg`], variants: [], created_at: "2026-12-02T00:00:00.000Z", updated_at: "2026-12-02T00:00:00.000Z", ...extra,
});
const run = (products: Product[], m: Partial<Moderation> = {}) => checkAll([{ workspace: "w", shop, products }], { ...NO_MODERATION, ...m });
const queue = (products: Product[], m?: Partial<Moderation>) => reviewQueue(run(products, m)).map((i) => i.id);

describe("review queue", () => {
  it("holds flagged products only, likely rule-breakers first", () => {
    expect(queue([product("p1", "Dress"), product("p2", "Bag", { description: "bags.com" }), product("p3", "Pistol")])).toEqual(["p3", "p2"]);
  });

  it("leaves out what the seller hid", () => {
    expect(queue([product("p1", "Pistol", { is_active: false })])).toEqual([]);
  });

  it("lets an approved product go until its words or photos change", () => {
    const pistol = product("p1", "Pistol lighter");
    const { fingerprint } = run([pistol])[0].products[0];
    const approved = { p1: { at: "", fingerprint } };
    expect(queue([pistol], { approved })).toEqual([]);
    expect(queue([{ ...pistol, price_kobo: 4_000_000 }], { approved })).toEqual([]);
    expect(queue([{ ...pistol, name: "Pistol" }], { approved })).toEqual(["p1"]);
    expect(queue([{ ...pistol, images: ["new.jpg"] }], { approved })).toEqual(["p1"]);
  });

  it("brings back a taken-down product once the seller edits it, flagged or not", () => {
    const bad = product("p1", "Pistol");
    const { fingerprint } = run([bad])[0].products[0];
    const products = { p1: { reason: "No", at: "", fingerprint, images: [] } };
    expect(queue([bad], { products })).toEqual([]);
    expect(queue([{ ...bad, name: "Dress" }], { products })).toEqual(["p1"]);
  });
});

it("brings a closed shop back for review when the seller edits or removes one of its products", () => {
  const bad = product("p1", "Pistol");
  const { whole } = run([bad])[0];
  const shops = { s1: { reason: "No", at: "", fingerprint: whole, images: [] } };
  expect(queue([bad], { shops })).toEqual([]);
  expect(queue([{ ...bad, name: "Dress" }], { shops })).toEqual(["s1"]);
  expect(queue([], { shops })).toEqual(["s1"]);
});

it("takes every product off the site with its shop, and all their photos", () => {
  const [closed] = run([product("p1", "Dress")], { shops: { s1: { reason: "No", at: "", fingerprint: "", images: [] } } });
  expect(closed.live).toBe(false);
  expect(closed.products[0].live).toBe(false);
  expect(photosOf(closed)).toEqual(["logo.jpg", "p1.jpg"]);
});
