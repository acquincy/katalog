import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../../types";
import { sampleProducts } from "../sample";
import { uuidv7 } from "../ids";
import { openLocal, type Database } from "./client";
import { findShop, loadAllShops, loadShop, saveShop, SlugTakenError } from "./shops";

let db: Database;

beforeAll(async () => {
  db = await openLocal();
}, 60_000);

const EMPTY: Db = { version: 1, shop: null, products: [] };
const NOW = "2026-12-23T10:00:00.000Z";

async function seller(): Promise<string> {
  const id = uuidv7();
  await db.query("INSERT INTO sellers (id, email, password_hash, email_verified_at) VALUES ($1,$2,'x',now())", [id, `${id}@example.com`]);
  return id;
}

function shopDb(slug: string): Db {
  const shop = {
    id: uuidv7(), name: "Amaka Styles", slug, code: "AMK", phone: "2348030000001", tagline: "Dresses", location: "Lekki, Lagos",
    logo: null, sections: ["Tops", "Bags"], former_slugs: [], shared_at: null, next_product_no: 11, created_at: NOW,
  };
  return { version: 1, shop, products: sampleProducts(shop, NOW).map((p) => ({ ...p, compare_at_kobo: null })) };
}

const byId = (d: Db) => [...d.products].sort((a, b) => a.id.localeCompare(b.id));
const save = (id: string, before: Db, after: Db) => db.tx((q) => saveShop(q, id, before, after));

describe("a shop in the database", () => {
  it("comes back exactly as it was saved", async () => {
    const id = await seller();
    const made = shopDb("round-trip");
    await save(id, EMPTY, made);
    const read = await loadShop(db.query, id);
    expect(read.shop).toEqual(made.shop);
    expect(byId(read)).toEqual(byId(made));
    expect(await loadShop(db.query, await seller())).toEqual(EMPTY);
  });

  it("saves edits: price above 2^31 kobo, options, photo order, a deleted product", async () => {
    const id = await seller();
    await save(id, EMPTY, shopDb("edits"));
    const before = await loadShop(db.query, id);
    const after = structuredClone(before);
    after.products[0].price_kobo = 9_900_000_000_00;
    after.products[0].compare_at_kobo = 9_999_999_999_99;
    after.products[1].variants = [{ id: uuidv7(), code: "V7", name: "Red", price_kobo: 5_000_00, stock: 3 }, ...after.products[1].variants.toReversed()];
    after.products[2].images = ["b.jpg", "a.jpg"];
    after.products[3].is_active = false;
    after.products.pop();
    after.shop!.sections = [];
    await save(id, before, after);
    expect(await loadShop(db.query, id)).toEqual(after);
  });

  it("finds a shop by its username now or before, and frees neither for others", async () => {
    const id = await seller();
    await save(id, EMPTY, shopDb("first-name"));
    const before = await loadShop(db.query, id);
    const after = structuredClone(before);
    Object.assign(after.shop!, { slug: "second-name", former_slugs: ["first-name"] });
    await save(id, before, after);
    expect((await findShop(db.query, "second-name"))?.shop.id).toBe(after.shop!.id);
    expect((await findShop(db.query, "first-name"))?.shop.slug).toBe("second-name");
    expect(await findShop(db.query, "third-name")).toBeNull();

    const other = await seller();
    await expect(save(other, EMPTY, shopDb("first-name"))).rejects.toThrow(SlugTakenError);
    expect((await loadShop(db.query, other)).shop).toBeNull(); // nothing half-saved
  });

  it("never writes to another seller's shop", async () => {
    const id = await seller();
    await save(id, EMPTY, shopDb("mine"));
    const mine = await loadShop(db.query, id);
    const changed = structuredClone(mine);
    changed.shop!.name = "Taken over";
    await save(await seller(), mine, changed);
    expect((await loadShop(db.query, id)).shop!.name).toBe("Amaka Styles");
    expect((await loadAllShops(db.query)).filter((s) => s.shop.slug === "mine")).toHaveLength(1);
  });
});
