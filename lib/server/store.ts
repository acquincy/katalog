import { createHash, randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import type { Db, Product, Shop } from "../types";

/**
 * A small file-backed store so the seller screens and the public shop link share
 * real data while the product is being explored.
 *
 * Each account made on the sign-up screen gets its own shop file, so a fresh
 * account starts from an empty shop. The shop that was here before accounts
 * existed is the "main" one, still at db.json. GATE: IDEA-WP-22-3
 *
 * It is deliberately behind a handful of functions: swapping this file for the
 * Postgres tables in whatsapp-bot/db (same names) should not touch the screens.
 * It is not meant for a serverless host - the data lives on this machine's disk.
 */
const DATA_DIR =
  process.env.KATALOG_DATA_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "web");
const DB_FILE = path.join(/*turbopackIgnore: true*/ DATA_DIR, "db.json");
export const UPLOADS_DIR = path.join(/*turbopackIgnore: true*/ DATA_DIR, "uploads");
const ACCOUNTS_DIR = path.join(/*turbopackIgnore: true*/ DATA_DIR, "accounts");
const ACCOUNTS_FILE = path.join(/*turbopackIgnore: true*/ DATA_DIR, "accounts.json");

const EMPTY: Db = { version: 1, shop: null, products: [] };

/* ---------- which shop this browser is using ---------- */

/**
 * GATE: IDEA-WP-22-3 - a walk-through flag, not security. It names the shop
 * file this browser works on; nothing checks who set it.
 */
export const SESSION_COOKIE = "katalog_demo_session";
export const MAIN_WORKSPACE = "main";
const WORKSPACE_ID = /^[a-z0-9-]{1,40}$/;

/** The shop this browser signed in to, or null when signed out. */
export async function currentWorkspace(): Promise<string | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  if (value === "1") return MAIN_WORKSPACE; // set before accounts existed
  return WORKSPACE_ID.test(value) ? value : null;
}

function dbFileFor(workspace: string): string {
  return workspace === MAIN_WORKSPACE
    ? DB_FILE
    : path.join(/*turbopackIgnore: true*/ ACCOUNTS_DIR, workspace, "db.json");
}

/** Signed-out requests (server actions do not check sign-in yet) fall back to the main shop. */
async function currentDbFile(): Promise<string> {
  return dbFileFor((await currentWorkspace()) ?? MAIN_WORKSPACE);
}

async function listWorkspaces(): Promise<string[]> {
  try {
    const entries = await fs.readdir(ACCOUNTS_DIR, { withFileTypes: true });
    return [MAIN_WORKSPACE, ...entries.filter((e) => e.isDirectory() && WORKSPACE_ID.test(e.name)).map((e) => e.name)];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [MAIN_WORKSPACE];
    throw err;
  }
}

/* ---------- files ---------- */

async function readJson<T>(file: string, empty: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return structuredClone(empty);
    throw err;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
  await fs.rename(tmp, file);
}

const readDbFile = (file: string) => readJson<Db>(file, EMPTY);

export async function readDb(): Promise<Db> {
  return readDbFile(await currentDbFile());
}

// One writer at a time, so two taps never overwrite each other. Kept on
// globalThis so dev hot-reloads share the same queue.
const globalQueue = globalThis as { __katalogWrites?: Promise<unknown> };

function serial<T>(run: () => Promise<T>): Promise<T> {
  const next = (globalQueue.__katalogWrites ?? Promise.resolve()).then(run, run);
  globalQueue.__katalogWrites = next.catch(() => undefined);
  return next;
}

export async function mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const file = await currentDbFile();
  return serial(async () => {
    const db = await readDbFile(file);
    const result = await fn(db);
    await writeJson(file, db);
    return result;
  });
}

/* ---------- accounts (walk-through) ---------- */

/** sha256 of the lower-cased email -> the account's shop. No address or password is kept. */
type Accounts = Record<string, string>;

const emailKey = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

export async function findAccount(email: string): Promise<string | null> {
  const accounts = await readJson<Accounts>(ACCOUNTS_FILE, {});
  return accounts[emailKey(email)] ?? null;
}

/** A new, empty shop for this email. null when the email already has one. */
export function createAccount(email: string): Promise<string | null> {
  return serial(async () => {
    const accounts = await readJson<Accounts>(ACCOUNTS_FILE, {});
    const key = emailKey(email);
    if (accounts[key]) return null;
    const workspace = uuidv7();
    accounts[key] = workspace;
    await writeJson(dbFileFor(workspace), EMPTY);
    await writeJson(ACCOUNTS_FILE, accounts);
    return workspace;
  });
}

/**
 * Usernames are shared by every shop on this computer, so two shops cannot have
 * the same one; another shop's old usernames stay reserved so its old links keep working.
 */
export async function slugTaken(slug: string, exceptWorkspace: string): Promise<boolean> {
  for (const workspace of await listWorkspaces()) {
    if (workspace === exceptWorkspace) continue;
    const shop = (await readDbFile(dbFileFor(workspace))).shop;
    if (shop?.slug === slug || shop?.former_slugs?.includes(slug)) return true;
  }
  return false;
}

/** Every shop link in use except this browser's own; they are all public already. */
export async function slugsInUse(exceptWorkspace: string): Promise<string[]> {
  const slugs: string[] = [];
  for (const workspace of await listWorkspaces()) {
    if (workspace === exceptWorkspace) continue;
    const shop = (await readDbFile(dbFileFor(workspace))).shop;
    if (shop) slugs.push(shop.slug, ...(shop.former_slugs ?? []));
  }
  return slugs;
}

export async function workspaceForWrite(): Promise<string> {
  return (await currentWorkspace()) ?? MAIN_WORKSPACE;
}

/** UUIDv7: time-ordered ids, as the naming contract asks for internally. */
export function uuidv7(): string {
  const bytes = randomBytes(16);
  // 48-bit millisecond timestamp, big-endian (division, since >> is 32-bit in JS).
  let ts = Date.now();
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/* ---------- reads ---------- */

export async function getShop(): Promise<Shop | null> {
  return (await readDb()).shop;
}

export type ShopData = { shop: Shop; products: Product[] };

/** Everything the seller screens need in one read. null until the shop is set up. */
export async function getShopData(): Promise<ShopData | null> {
  const db = await readDb();
  if (!db.shop) return null;
  return {
    shop: db.shop,
    products: [...db.products].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

/** What a customer may see: the shop and its live products only. Customers have no session, so every shop is searched. */
function publicView(db: Db): { shop: Shop; products: Product[] } {
  return {
    shop: db.shop!,
    products: db.products.filter((p) => p.is_active).sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export async function getPublicShop(
  slug: string,
): Promise<{ shop: Shop; products: Product[] } | null> {
  const wanted = slug.toLowerCase();
  // the current username first; then an old one, whose pages forward to the new
  let former: Db | null = null;
  for (const workspace of await listWorkspaces()) {
    const db = await readDbFile(dbFileFor(workspace));
    if (!db.shop) continue;
    if (db.shop.slug === wanted) return publicView(db);
    if (!former && db.shop.former_slugs?.includes(wanted)) former = db;
  }
  return former ? publicView(former) : null;
}
