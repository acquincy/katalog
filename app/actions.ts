"use server";

import { promises as fs } from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { freeSlug, shopCodeFrom, slugify } from "@/lib/catalog";
import { parseNairaToKobo } from "@/lib/money";
import { normalisePhone } from "@/lib/phone";
import { sampleProducts } from "@/lib/server/sample";
import { SESSION_COOKIE } from "@/lib/server/session";
import {
  createAccount,
  findAccount,
  MAIN_WORKSPACE,
  mutate,
  slugsInUse,
  slugTaken,
  UPLOADS_DIR,
  uuidv7,
  workspaceForWrite,
} from "@/lib/server/store";
import type { ActionResult, Product, Variant } from "@/lib/types";

/**
 * Every write in the app goes through this file.
 *
 * There is no real sign-in yet (the sign-in screens are a walk-through): whoever
 * can reach this server can act as the seller.
 * That is fine on your own machine while exploring, and must be closed before
 * this is put on the open internet.
 */
// GATE: IDEA-WP-22-1, IDEA-WP-22-2 (catalogue only: no orders, payments or customer details)

class UserError extends Error {}

async function guard<T extends object>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const result = await fn();
    revalidatePath("/", "layout");
    return { ok: true, ...result };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    console.error("action failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/* ---------- sign-in walk-through ---------- */

// GATE: IDEA-WP-22-3 - no password reaches the server and none is checked. The email
// only picks which shop to open: a new account gets an empty one, so the setup guide
// can be seen afresh. Emails are kept as a sha256 in .data/web/accounts.json, never logged.

function cleanEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email)) throw new UserError("Enter your email address.");
  return email;
}

async function openSession(workspace: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, workspace, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** Sign-up checks this before showing the code screen. */
export async function checkSignUpEmail(email: string): Promise<ActionResult<object>> {
  return guard(async () => {
    if (await findAccount(cleanEmail(email))) {
      throw new UserError("There is already an account with this email. Sign in instead.");
    }
    return {};
  });
}

/** After the code: a brand-new, empty shop for this email. */
export async function finishSignUp(email: string): Promise<ActionResult<object>> {
  return guard(async () => {
    const workspace = await createAccount(cleanEmail(email));
    if (!workspace) throw new UserError("There is already an account with this email. Sign in instead.");
    await openSession(workspace);
    return {};
  });
}

/** An email made on the sign-up screen opens its own shop; any other opens the main shop. */
export async function signIn(email: string): Promise<ActionResult<object>> {
  return guard(async () => {
    await openSession((await findAccount(cleanEmail(email))) ?? MAIN_WORKSPACE);
    return {};
  });
}

export async function endDemoSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/* ---------- shop ---------- */

export async function createShop(form: FormData): Promise<ActionResult<object>> {
  return guard(async () => {
    const name = text(form, "name");
    if (name.length < 2) throw new UserError("Enter your shop name.");
    if (name.length > 40) throw new UserError("Keep the shop name under 40 characters.");
    const phone = normalisePhone(text(form, "phone"));
    if (!phone) throw new UserError("Enter a WhatsApp number like 0803 000 0001.");
    const base = slugify(name);
    if (!base) throw new UserError("Use letters or numbers in the shop name.");
    const workspace = await workspaceForWrite();
    const slug = freeSlug(base, await slugsInUse(workspace));
    const withSamples = form.get("samples") === "on";
    const logo = await savedLogo(form);

    await mutate((db) => {
      if (db.shop) throw new UserError("This shop is already set up.");
      const now = new Date().toISOString();
      db.shop = {
        id: uuidv7(),
        name,
        slug,
        code: shopCodeFrom(name),
        phone,
        tagline: "",
        logo,
        shared_at: null,
        next_product_no: 1,
        created_at: now,
      };
      if (withSamples) {
        db.products = sampleProducts(db.shop, now);
        db.shop.next_product_no = db.products.length + 1;
      }
    });
    return {};
  });
}

export async function updateShop(form: FormData): Promise<ActionResult<object>> {
  return guard(async () => {
    const name = text(form, "name");
    if (name.length < 2) throw new UserError("Enter your shop name.");
    if (name.length > 40) throw new UserError("Keep the shop name under 40 characters.");
    const phone = normalisePhone(text(form, "phone"));
    if (!phone) throw new UserError("Enter a WhatsApp number like 0803 000 0001.");
    const slug = slugify(text(form, "slug"));
    if (slug.length < 3) throw new UserError("Your link needs at least 3 letters or numbers.");
    const tagline = text(form, "tagline").slice(0, 120);
    const logo = await savedLogo(form);
    const removeLogo = form.get("remove_logo") === "on";
    if (await slugTaken(slug, await workspaceForWrite())) {
      throw new UserError("Another shop already uses that link. Try a different one.");
    }

    await mutate((db) => {
      if (!db.shop) throw new UserError("Set up your shop first.");
      Object.assign(db.shop, { name, phone, slug, tagline });
      if (logo) db.shop.logo = logo;
      else if (removeLogo) db.shop.logo = null;
    });
    return {};
  });
}

/** The profile photo customers see on the shop, when one was picked. */
async function savedLogo(form: FormData): Promise<string | null> {
  const file = form.get("logo");
  return file instanceof File && file.size > 0 ? saveImage(file) : null;
}

/** Ticks "share your link" on the setup checklist the first time anything is shared. */
export async function markShared(): Promise<void> {
  let changed = false;
  await mutate((db) => {
    if (!db.shop || db.shop.shared_at) return;
    db.shop.shared_at = new Date().toISOString();
    changed = true;
  });
  if (changed) revalidatePath("/", "layout");
}

/* ---------- products ---------- */

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

async function saveImage(file: File): Promise<string> {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new UserError("Photos must be JPG, PNG or WebP.");
  if (file.size > MAX_IMAGE_BYTES) throw new UserError("One of the photos is too large.");
  const name = `${uuidv7()}.${ext}`;
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ UPLOADS_DIR, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

function parseStock(raw: string, label: string): number | null {
  if (raw === "") return null;
  if (!/^\d{1,6}$/.test(raw)) throw new UserError(`${label} must be a whole number.`);
  return Number.parseInt(raw, 10);
}

type VariantInput = { id?: string; name?: string; price?: string; stock?: string };

function parseVariants(raw: string, existing: Variant[]): Variant[] {
  if (!raw) return [];
  let rows: VariantInput[];
  try {
    rows = JSON.parse(raw) as VariantInput[];
  } catch {
    throw new UserError("Could not read the options. Please try again.");
  }
  if (!Array.isArray(rows)) return [];
  const named = rows.filter((r) => (r.name ?? "").trim() !== "");
  if (named.length > 20) throw new UserError("A product can have up to 20 options.");

  let nextNo = existing.reduce((max, v) => Math.max(max, Number(v.code.slice(1)) || 0), 0) + 1;
  return named.map((row) => {
    const name = (row.name ?? "").trim().slice(0, 30);
    const priceText = (row.price ?? "").trim();
    let price_kobo: number | null = null;
    if (priceText !== "") {
      price_kobo = parseNairaToKobo(priceText);
      if (price_kobo === null || price_kobo <= 0) {
        throw new UserError(`Check the price for "${name}".`);
      }
    }
    const stock = parseStock((row.stock ?? "").trim(), `Stock for "${name}"`);
    const old = existing.find((v) => v.id === row.id);
    return {
      id: old?.id ?? uuidv7(),
      code: old?.code ?? `V${nextNo++}`,
      name,
      price_kobo,
      stock,
    };
  });
}

export async function saveProduct(
  form: FormData,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return guard(async () => {
    const id = text(form, "id");
    const name = text(form, "name");
    if (name.length < 2) throw new UserError("Give the product a name.");
    if (name.length > 80) throw new UserError("Keep the name under 80 characters.");
    const price_kobo = parseNairaToKobo(text(form, "price"));
    if (price_kobo === null || price_kobo <= 0) throw new UserError("Enter a price, like 35,000.");
    const stock = parseStock(text(form, "stock"), "Stock");
    const description = text(form, "description").slice(0, 600);
    const is_active = form.get("is_active") === "on";
    const keep = form.getAll("keep").filter((v): v is string => typeof v === "string");
    const files = form
      .getAll("photos")
      .filter((v): v is File => v instanceof File && v.size > 0);
    if (keep.length + files.length > MAX_IMAGES) {
      throw new UserError(`A product can have up to ${MAX_IMAGES} photos.`);
    }
    const uploaded: string[] = [];
    for (const file of files) uploaded.push(await saveImage(file));

    return mutate((db) => {
      if (!db.shop) throw new UserError("Set up your shop first.");
      const now = new Date().toISOString();
      const existing = id ? db.products.find((p) => p.id === id) : undefined;
      if (id && !existing) throw new UserError("That product no longer exists.");
      const variants = parseVariants(text(form, "variants"), existing?.variants ?? []);

      if (existing) {
        const images = [...existing.images.filter((img) => keep.includes(img)), ...uploaded];
        Object.assign(existing, {
          name,
          price_kobo,
          stock,
          description,
          is_active,
          images,
          variants,
          updated_at: now,
        });
        return { id: existing.id, created: false };
      }

      const product: Product = {
        id: uuidv7(),
        shop_id: db.shop.id,
        code: `P${db.shop.next_product_no}`,
        name,
        description,
        price_kobo,
        stock,
        is_active,
        images: uploaded,
        variants,
        created_at: now,
        updated_at: now,
      };
      db.shop.next_product_no += 1;
      db.products.push(product);
      return { id: product.id, created: true };
    });
  });
}

export async function setProductPrice(id: string, price: string): Promise<ActionResult<object>> {
  return guard(async () => {
    const price_kobo = parseNairaToKobo(price);
    if (price_kobo === null || price_kobo <= 0) throw new UserError("Enter a price, like 35,000.");
    await mutate((db) => {
      const product = db.products.find((p) => p.id === id);
      if (!product) throw new UserError("That product no longer exists.");
      product.price_kobo = price_kobo;
      product.updated_at = new Date().toISOString();
    });
    return {};
  });
}

export async function setProductActive(id: string, active: boolean): Promise<ActionResult<object>> {
  return guard(async () => {
    await mutate((db) => {
      const product = db.products.find((p) => p.id === id);
      if (!product) throw new UserError("That product no longer exists.");
      product.is_active = active;
      product.updated_at = new Date().toISOString();
    });
    return {};
  });
}

export async function deleteProduct(id: string): Promise<ActionResult<object>> {
  return guard(async () => {
    await mutate((db) => {
      db.products = db.products.filter((p) => p.id !== id);
    });
    return {};
  });
}
