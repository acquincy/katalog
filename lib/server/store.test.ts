import { beforeAll, expect, it } from "vitest";
import type { Db } from "../types";
import { openLocal, query, setDatabase, tx } from "./db/client";
import { saveShop } from "./db/shops";
import { uuidv7 } from "./ids";
import { sampleProducts } from "./sample";
import { getPublicShop, isPhotoInUse } from "./store";

const SELLER = uuidv7();
const NOW = "2026-12-23T10:00:00.000Z";
const save = (before: Db, after: Db) => tx((q) => saveShop(q, SELLER, before, after));
const photo = () => `${uuidv7()}.jpg`;

let made: Db;

beforeAll(async () => {
  setDatabase(await openLocal());
  await query("INSERT INTO sellers (id, email, password_hash, email_verified_at) VALUES ($1,'a@example.com','x',now())", [SELLER]);
  const shop = {
    id: uuidv7(), name: "Amaka Styles", slug: "new-name", code: "AMK", phone: "2348030000001", tagline: "", location: "Lekki",
    logo: photo(), sections: [], former_slugs: ["old-name"], shared_at: NOW, next_product_no: 40, created_at: NOW,
  };
  made = { version: 1, shop, products: sampleProducts(shop, NOW).map((p) => ({ ...p, compare_at_kobo: null })) };
  made.products[0].images = [photo(), photo()];
  await save({ version: 1, shop: null, products: [] }, made);
}, 60_000);

it("sends customers nothing about a shop that its page does not show", async () => {
  const open = await getPublicShop("old-name"); // still found, so it can forward
  expect(Object.keys(open!.shop).sort()).toEqual(["code", "id", "location", "logo", "name", "phone", "sections", "slug", "tagline"]);
  expect(JSON.stringify(open)).not.toContain("old-name");
});

it("knows a photo only while it is on a product or a profile", async () => {
  const [first, second] = made.products[0].images;
  for (const name of [first, second, made.shop!.logo!]) expect(await isPhotoInUse(name)).toBe(true);
  expect(await isPhotoInUse(photo())).toBe(false);

  const after = structuredClone(made);
  after.products[0].images = [second];
  after.shop!.logo = null;
  await save(made, after);
  expect(await isPhotoInUse(first)).toBe(false);
  expect(await isPhotoInUse(second)).toBe(true);
  expect(await isPhotoInUse(made.shop!.logo!)).toBe(false);
});

it("refuses a description too long for the admin's checks to read", async () => {
  const [now] = await query<{ id: string }>("SELECT id FROM products LIMIT 1");
  await expect(query("UPDATE products SET description = $2 WHERE id = $1", [now.id, "a".repeat(601)])).rejects.toThrow("products_description_length");
});
