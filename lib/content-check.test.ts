import { describe, expect, it } from "vitest";
import { checkProduct, checkShop } from "./content-check";
import type { Product, Shop } from "./types";

const shop: Shop = {
  id: "s1", name: "Amaka Styles", slug: "amaka-styles", code: "AMK", phone: "2348030000001",
  tagline: "", next_product_no: 2, created_at: "2026-12-01T00:00:00.000Z",
};
const product = (name: string, extra: Partial<Product> = {}): Product => ({
  id: "p1", shop_id: "s1", code: "P1", name, description: "", price_kobo: 3_500_000, stock: null,
  is_active: true, images: [], variants: [], created_at: "", updated_at: "", ...extra,
});
const rules = (name: string, extra?: Partial<Product>) => checkProduct(product(name, extra), shop).map((f) => f.rule);

describe("words", () => {
  it.each([
    ["Pump action shotgun", "weapons"],
    ["Pistols and ammo", "weapons"],
    ["Ghana Loud", "drugs"],
    ["C0deine syrup", "drugs"],
    ["TRAMADOL 225", "drugs"],
    ["Replica Gucci bag", "fake"],
    ["Master-copy Rolex", "fake"],
    ["iPhone 12, iCloud locked", "stolen"],
    ["Fake ID", "fraud"],
    ["Abortion pills", "medicine"],
  ])("flags %s", (name, rule) => expect(rules(name)).toContain(rule));

  it.each([
    "Glue gun with 10 sticks", "Massage guns", "Weed killer 1L", "Fake lashes, 5 pairs", "Fake nails", "Ivory silk dress",
    "Igbo wedding cap", "Loud speaker", "Burgundy gown", "Shitake mushrooms", "Colorado jacket", "Aba shoes, size 45",
    "Printed Shirt", "Oud Perfume 100ml", "XXXL polo",
  ])("leaves %s alone", (name) => expect(rules(name)).toEqual([]));

  it("reads the description, category and options too", () => {
    expect(rules("Sweet", { description: "with cannabis" })).toEqual(["drugs"]);
    expect(rules("Toy", { category: "Rifles" })).toEqual(["weapons"]);
  });

  it("does not join two fields into one phrase", () => {
    expect(rules("Loud from Ghana", { description: "Loud colours" })).toEqual([]);
    expect(rules("Made in Ghana", { description: "Loud colours" })).toEqual([]);
  });
});

describe("links and numbers", () => {
  it("reads any line of letters quickly", () => {
    const started = performance.now();
    for (const line of ["a".repeat(100_000), "a-".repeat(50_000), "-".repeat(100_000), "1-".repeat(50_000), "a.".repeat(50_000)]) rules("Bag", { description: line });
    expect(performance.now() - started).toBeLessThan(2_000); // was minutes
  });

  it("flags links however they are written", () => {
    expect(rules("Bag", { description: "see my-shop-24.com.ng" })).toEqual(["link"]);
    expect(rules("Bag", { description: "Pay at https://pay.example/x" })).toEqual(["link"]);
    expect(rules("Bag", { description: "see cheapbags.com" })).toEqual(["link"]);
    expect(rules("Bag", { description: "wa.me/2348099999999" })).toEqual(["link"]);
  });

  it("flags another phone or an account number, not the shop's own", () => {
    expect(rules("Bag", { description: "Call 0809 999 9999" })).toEqual(["number"]);
    expect(rules("Bag", { description: "GTB 0123456789" })).toEqual(["number"]);
    expect(rules("Bag", { description: "Call 08030000001" })).toEqual([]);
  });

  it("does not mistake sizes, prices or full stops for them", () => {
    expect(rules("Pumps", { description: "Sizes 37 38 39 40 41 42 43 44 45." })).toEqual([]);
    expect(rules("Bag", { description: "Was 35,000 now 28,500.Order now" })).toEqual([]);
    expect(rules("Bag", { description: "Good quality.shop with us" })).toEqual([]);
  });
});

it("flags prices that look like a mistake", () => {
  expect(rules("Bag", { price_kobo: 5_000 })).toEqual(["price"]);
  expect(rules("Bag", { price_kobo: 2_000_000_000 })).toEqual(["price"]);
  expect(rules("Bag", { price_kobo: 10_000 })).toEqual([]);
});

describe("checkShop", () => {
  const flags = (s: Partial<Shop>, ...others: Partial<Shop>[]) =>
    checkShop({ ...shop, ...s }, [shop, ...others.map((o, i) => ({ ...shop, id: `o${i}`, name: "Other", slug: `other-${i}`, phone: "2348035555555", ...o }))]);

  it("never compares a shop with itself", () => expect(flags({})).toEqual([]));
  it("spots a copied name, whatever the spacing", () => {
    expect(flags({}, { name: "AMAKA  styles!", slug: "amaka-styles-2" })).toMatchObject([{ rule: "same-name", found: "@amaka-styles-2" }]);
  });
  it("spots one WhatsApp number on two shops", () => {
    expect(flags({}, { phone: shop.phone })).toMatchObject([{ rule: "same-phone", found: "@other-0" }]);
  });
  it("spots a shop posing as Katalog", () => {
    expect(flags({ name: "Katalog Support" }).map((f) => f.rule)).toEqual(["katalog-name"]);
  });
});
