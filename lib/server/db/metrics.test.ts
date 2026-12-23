import { beforeAll, describe, expect, it } from "vitest";
import { uuidv7 } from "../ids";
import { countInShop, countOne } from "../counts";
import { openLocal, type Database } from "./client";
import { readMetrics } from "./metrics";

let db: Database;
const ago = (days: number) => `now() - interval '${days} days'`;

async function seller(joined: number): Promise<string> {
  const id = uuidv7();
  await db.query(`INSERT INTO sellers (id, email, password_hash, email_verified_at, created_at) VALUES ($1,$2,'x',now(),${ago(joined)})`, [id, `${id}@example.com`]);
  return id;
}
async function shop(sellerId: string, slug: string, made: number, products = 1, shared = false): Promise<string> {
  const id = uuidv7();
  await db.query(
    `INSERT INTO shops (id, seller_id, slug, short_code, name, phone, created_at, shared_at) VALUES ($1,$2,$3,'AMK',$3,'2348030000001',${ago(made)},${shared ? "now()" : "NULL"})`,
    [id, sellerId, slug]);
  await db.query("INSERT INTO shop_slugs (slug, shop_id, position) VALUES ($1,$2,0)", [slug, id]);
  for (let i = 1; i <= products; i++) await db.query("INSERT INTO products (id, shop_id, code, name, base_price_kobo) VALUES ($1,$2,$3,'Dress',3500000)", [uuidv7(), id, `P${i}`]);
  return id;
}
const log = (sellerId: string, shopId: string | null, action: string, days: number) =>
  db.query(`INSERT INTO audit_log (id, shop_id, actor_type, actor_id, action, created_at) VALUES ($1,$2,'seller',$3,$4,${ago(days)})`, [uuidv7(), shopId, sellerId, action]);
const hits = (event: string, shopId: string | null, days: number, n: number) =>
  db.query(`INSERT INTO daily_counts (day, event, shop_id, hits) VALUES ((now() AT TIME ZONE 'Africa/Lagos')::date - ${days}, $1, $2, $3)`, [event, shopId, n]);

beforeAll(async () => {
  db = await openLocal();
}, 60_000);

it("works on a site where nothing has happened yet", async () => {
  const m = await readMetrics(db.query, 7);
  expect(m.reached).toEqual({ now: 0, before: 0, today: 0, comparable: false });
  expect(m).toMatchObject({ countingSince: null, quiet: null, top: [], cameBack: { joined: 0, back: 0 }, totals: { sellers: 0, shops: 0, products: 0, shared: 0 } });
});

describe("a site with some life in it", () => {
  let amaka: string, ada: string, amakaShop: string;
  beforeAll(async () => {
    amaka = await seller(30);
    amakaShop = await shop(amaka, "amaka", 30, 2, true);
    await log(amaka, amakaShop, "shop.created", 30);
    await log(amaka, amakaShop, "product.created", 20); // her second week
    await log(amaka, amakaShop, "product.updated", 3);
    const old = await seller(40); // opened a shop and was never seen again
    await log(old, await shop(old, "quiet", 40), "shop.created", 40);
    ada = await seller(2); // no shop yet
    await log(ada, null, "account.created", 2);
    const bola = await seller(3); // a shop, a product, not shared
    await log(bola, await shop(bola, "bola", 3), "shop.created", 3);
    await seller(0);
    await hits("visit", amakaShop, 1, 30);
    await hits("visit", amakaShop, 7, 10);
    await hits("visit", amakaShop, 8, 15);
    await hits("visit", amakaShop, 0, 2);
    await hits("reached", amakaShop, 1, 6);
    await hits("visit", null, 20, 1);
    await hits("share", amakaShop, 9, 1);
    await hits("share", amakaShop, 10, 1);
    await hits("error", null, 1, 3);
    await db.query("INSERT INTO feedback (id, kind, message) VALUES ($1,'problem','It broke'), ($2,'idea','More colours')", [uuidv7(), uuidv7()]);
  });

  it("compares full days with the full days before, and keeps today apart", async () => {
    const m = await readMetrics(db.query, 7);
    expect(m.visitors).toEqual({ now: 40, before: 15, today: 2, comparable: true });
    expect(m.reached).toMatchObject({ now: 6, before: 0 });
    expect(m.sellers).toEqual({ now: 2, before: 0, today: 1, comparable: true });
    expect(Object.values(m.daily.visitors)).toEqual(expect.arrayContaining([30, 10]));
    expect((await readMetrics(db.query, 28)).visitors.comparable).toBe(false); // counting is only 20 days old
  });

  it("counts a seller as active for working on or sharing a shop, not for joining", async () => {
    // now: Amaka and Bola, not Ada. before: only Amaka, who shared twice
    expect((await readMetrics(db.query, 7)).active).toMatchObject({ now: 2, before: 1 });
  });

  it("follows the sellers who joined in the period", async () => {
    expect((await readMetrics(db.query, 7)).sellerSteps.slice(2).map((s) => s.count)).toEqual([3, 1, 1, 0, 0, 0]);
    expect((await readMetrics(db.query, 84)).sellerSteps.slice(2).map((s) => s.count)).toEqual([5, 3, 3, 1, 1, 1]);
  });

  it("sees who came back, who went quiet and who does best", async () => {
    const m = await readMetrics(db.query, 7);
    expect(m.cameBack).toEqual({ joined: 2, back: 1 });
    expect(m.quiet).toMatchObject({ count: 1, shops: [{ slug: "quiet" }] });
    expect(m.top).toEqual([{ id: amakaShop, name: "amaka", slug: "amaka", visitors: 42, reached: 6 }]);
    expect(m.problems).toEqual({ errors: 3, reported: 1 });
    expect(m.totals).toEqual({ sellers: 5, shops: 3, products: 4, shared: 1 });
  });

  it("says which app visitors and buyers came from, the unknown last, without changing the totals", async () => {
    const before = await readMetrics(db.query, 7);
    expect(before.sources).toEqual([]); // counted before sources were kept
    await countInShop(db.query, "bola", ["visit"], null);
    await countInShop(db.query, "bola", ["visit"], null);
    await countInShop(db.query, "bola", ["visit", "product", "cart", "buy", "reached"], null, "whatsapp");
    await countInShop(db.query, "bola", ["visit"], null, "tiktok");
    await countInShop(db.query, "bola", ["visit"], null, "tiktok");
    const m = await readMetrics(db.query, 7);
    expect(m.sources).toEqual([
      { source: "tiktok", visitors: 2, reached: 0 },
      { source: "whatsapp", visitors: 1, reached: 1 },
      { source: "unknown", visitors: 2, reached: 0 },
    ]);
    expect(m.visitors.today).toBe(before.visitors.today + 5);
    await db.query("DELETE FROM daily_counts WHERE source <> ''");
  });

  it("adds to one row a day, and never for a seller in their own shop or a shop that is not there", async () => {
    const today = async () => (await readMetrics(db.query, 7)).visitors.today;
    await countInShop(db.query, "AMAKA", ["visit", "visit", "product"], null);
    await countInShop(db.query, "amaka", ["visit"], ada);
    await countInShop(db.query, "amaka", ["visit"], amaka);
    await countInShop(db.query, "nobody", ["visit"], null);
    expect(await today()).toBe(4);
    await countOne(db.query, "front");
    await countOne(db.query, "front");
    expect(await db.query("SELECT hits FROM daily_counts WHERE event = 'front'")).toEqual([{ hits: 2 }]);
  });
});
