"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { countWords, freeSlug, MAX_DESCRIPTION_CHARS, MAX_DESCRIPTION_WORDS, shopCodeFrom, slugify, totalStock, usernameProblem } from "@/lib/catalog";
import { cleanOptions, findCategory, MAX_OPTIONS, orderOptions } from "@/lib/categories";
import { parseNairaToKobo } from "@/lib/money";
import { normalisePhone } from "@/lib/phone";
import {
  AccountError,
  allowNotice,
  checkSignIn,
  cleanEmail,
  CODE_MINUTES,
  finishReset,
  finishSignUp,
  resendCode as makeNewCode,
  startReset,
  startSignUp,
  type CodeSent,
} from "@/lib/server/accounts";
import { tryCount } from "@/lib/server/counts";
import { query } from "@/lib/server/db/client";
import { allow } from "@/lib/server/db/limits";
import { SlugTakenError } from "@/lib/server/db/shops";
import { EmailError, sendEmail } from "@/lib/server/email/send";
import { loginMail, passwordChangedMail, resetPasswordMail, verifyEmailMail, welcomeMail, type Mail } from "@/lib/server/email/templates";
import { isHuman, type HumanAction } from "@/lib/server/human";
import { logError } from "@/lib/server/log";
import { MAX_PIXELS, photoPixels, putPhoto, sniffPhoto } from "@/lib/server/media-storage";
import { getOrigin } from "@/lib/server/origin";
import { clientDevice, clientIp } from "@/lib/server/request";
import { closeSession, forgetCode, openSession, rememberCode, SignedOutError, waitingCode } from "@/lib/server/seller-session";
import { getShop, getShopData, mutate, sellerForWrite, slugsLike, slugTaken, uuidv7 } from "@/lib/server/store";
import type { ActionResult, Product, Shop, Variant } from "@/lib/types";

/**
 * Every write a seller makes goes through this file. Each one finds the seller from the
 * session cookie itself (`mutate` and `sellerForWrite` refuse a browser that is not signed
 * in) and can only reach that seller's shop. GATE: IDEA-WP-22-19
 */
// GATE: IDEA-WP-22-1, IDEA-WP-22-2 (catalogue only: no orders, payments or customer details)

class UserError extends Error {}

async function guard<T extends object>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const result = await fn();
    revalidatePath("/", "layout");
    return { ok: true, ...result };
  } catch (err) {
    if (err instanceof UserError || err instanceof AccountError || err instanceof SignedOutError || err instanceof SlugTakenError) {
      return { ok: false, error: err.message };
    }
    after(() => tryCount("error")); // a person was just told it failed: the owner should see it. GATE: IDEA-WP-22-20
    if (err instanceof EmailError) {
      console.error("email failed", err.message);
      return { ok: false, error: "Couldn’t send the email. Try again" };
    }
    logError("action failed", err);
    return { ok: false, error: "Something went wrong" };
  }
}

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/* ---------- accounts ---------- */

// GATE: IDEA-WP-22-3, IDEA-WP-22-19 - the rules are in lib/server/accounts.ts; here they meet
// the cookies and the emails.

const text6 = (code: unknown) => (typeof code === "string" ? code.trim() : "");

async function needHuman(token: string, action: HumanAction) {
  if (!(await isHuman(token, action, await clientIp()))) throw new UserError("Couldn’t check you’re a person. Try again");
}

/**
 * Sent once the answer is on its way: the person never waits for it, and it failing never
 * undoes what they did. `allowed` can hold it back. GATE: IDEA-WP-22-23
 */
function emailLater(what: string, email: string, mail: Mail, allowed?: () => Promise<boolean>) {
  after(async () => {
    try {
      if (allowed && !(await allowed())) return console.warn(`${what} email held back: the day's limit is reached`);
      await sendEmail(email, mail);
    } catch (err) {
      console.error(`${what} email failed`, (err as Error).message);
    }
  });
}

/** Checks the email and password and emails a code. The account is made by `verifySignUp`. */
export async function signUp(email: string, password: string, human: string): Promise<ActionResult> {
  return guard(async () => {
    await needHuman(human, "sign-up");
    const sent = await startSignUp(email, password, await clientIp());
    await sendEmail(sent.email, verifyEmailMail(sent.code, CODE_MINUTES, await getOrigin()));
    await rememberCode(sent.token);
    after(() => tryCount("sign_up"));
    return {};
  });
}

export async function verifySignUp(code: string): Promise<ActionResult> {
  return guard(async () => {
    const { sellerId, email } = await finishSignUp(await waitingCode(), text6(code));
    await openSession(sellerId);
    await forgetCode();
    emailLater("welcome", email, welcomeMail(await getOrigin()), () => allowNotice(sellerId));
    return {};
  });
}

/** A new code for the sign-up or password reset this browser is in the middle of. */
export async function resendCode(): Promise<ActionResult> {
  return guard(async () => {
    const sent = await makeNewCode(await waitingCode(), await clientIp());
    await rememberCode(sent.token);
    if (sent.purpose === "reset_password") emailResetCode(sent, await getOrigin());
    else await sendEmail(sent.email, verifyEmailMail(sent.code, CODE_MINUTES, await getOrigin()));
    return {};
  });
}

export async function signIn(email: string, password: string): Promise<ActionResult> {
  return guard(async () => {
    const sellerId = await checkSignIn(email, password, await clientIp());
    await openSession(sellerId);
    const mail = loginMail({ device: await clientDevice(), at: new Date(), origin: await getOrigin() });
    emailLater("login", cleanEmail(email), mail, () => allowNotice(sellerId));
    return {};
  });
}

/** Sent later, so how long the answer takes does not tell who has an account. */
function emailResetCode({ email, code }: CodeSent, origin: string) {
  if (code) emailLater("password code", email, resetPasswordMail(code, CODE_MINUTES, origin));
}

export async function startPasswordReset(email: string, human: string): Promise<ActionResult> {
  return guard(async () => {
    await needHuman(human, "reset-password");
    const sent = await startReset(email, await clientIp());
    await rememberCode(sent.token);
    emailResetCode(sent, await getOrigin());
    return {};
  });
}

export async function finishPasswordReset(code: string, password: string): Promise<ActionResult> {
  return guard(async () => {
    const { sellerId, email } = await finishReset(await waitingCode(), text6(code), password);
    await openSession(sellerId);
    await forgetCode();
    emailLater("password changed", email, passwordChangedMail(await getOrigin()));
    return {};
  });
}

export async function logOut(): Promise<void> {
  await closeSession();
}

/* ---------- shop ---------- */

export async function createShop(form: FormData): Promise<ActionResult<object>> {
  return guard(async () => {
    const name = text(form, "name");
    if (name.length < 2) throw new UserError("Add your shop name");
    if (name.length > 40) throw new UserError("Name: 40 characters max");
    const phone = normalisePhone(text(form, "phone"));
    if (!phone) throw new UserError("Check the WhatsApp number");
    const base = slugify(name);
    if (!base) throw new UserError("Use letters in the name");
    if (await getShop()) throw new UserError("Shop already set up"); // before a photo is stored
    const slug = freeSlug(base, await slugsLike(base));
    const location = text(form, "location").slice(0, 60);
    const logo = await savedLogo(form);

    await mutate((db) => {
      if (db.shop) throw new UserError("Shop already set up");
      const now = new Date().toISOString();
      db.shop = {
        id: uuidv7(),
        name,
        slug,
        code: shopCodeFrom(name),
        phone,
        tagline: "",
        location,
        logo,
        shared_at: null,
        next_product_no: 1,
        created_at: now,
      };
    });
    return {};
  });
}

export async function updateShop(form: FormData): Promise<ActionResult<object>> {
  return guard(async () => {
    const name = text(form, "name");
    if (name.length < 2) throw new UserError("Add your shop name");
    if (name.length > 40) throw new UserError("Name: 40 characters max");
    const phone = normalisePhone(text(form, "phone"));
    if (!phone) throw new UserError("Check the WhatsApp number");
    const slug = slugify(text(form, "slug").slice(0, 100));
    const problem = usernameProblem(slug);
    if (problem) throw new UserError(problem);
    const tagline = text(form, "tagline").slice(0, 120);
    const location = text(form, "location").slice(0, 60);
    if (await slugTaken(slug, await sellerForWrite())) throw new UserError(`@${slug} is taken`);
    const logo = await savedLogo(form);
    const removeLogo = form.get("remove_logo") === "on";

    await mutate((db) => {
      if (!db.shop) throw new UserError("Set up your shop first");
      renameShop(db.shop, slug);
      Object.assign(db.shop, { name, phone, tagline, location });
      if (logo) db.shop.logo = logo;
      else if (removeLogo) db.shop.logo = null;
    });
    return {};
  });
}

/* ---------- username ---------- */

// GATE: IDEA-WP-22-4 - the username is the shop's slug, so the shop's links follow it.
// The old one is kept in former_slugs: links already shared forward to the new one.
function renameShop(shop: Shop, slug: string) {
  if (shop.slug === slug) return;
  const former = [shop.slug, ...(shop.former_slugs ?? [])].filter((s) => s !== slug);
  shop.former_slugs = [...new Set(former)].slice(0, 10);
  shop.slug = slug;
}

/** As the seller types: the cleaned-up username and whether it is free. */
export async function checkUsername(
  raw: string,
): Promise<{ username: string; available: boolean; problem: string | null }> {
  const username = slugify(String(raw).slice(0, 100)).slice(0, 30);
  const problem = usernameProblem(username);
  if (problem) return { username, available: false, problem };
  const shop = await getShop();
  if (shop?.slug === username) return { username, available: true, problem: null };
  const taken = await slugTaken(username, await sellerForWrite());
  return { username, available: !taken, problem: taken ? `@${username} is taken` : null };
}

/** For the setup screens: the username a shop with this name would get. */
export async function suggestUsername(name: string): Promise<string> {
  await sellerForWrite();
  const base = slugify(String(name).slice(0, 40));
  return base && freeSlug(base, await slugsLike(base));
}

export async function setUsername(raw: string): Promise<ActionResult<{ username: string }>> {
  return guard(async () => {
    const username = slugify(String(raw).slice(0, 100)).slice(0, 30);
    const problem = usernameProblem(username);
    if (problem) throw new UserError(problem);
    if (await slugTaken(username, await sellerForWrite())) throw new UserError(`@${username} is taken`);
    await mutate((db) => {
      if (!db.shop) throw new UserError("Set up your shop first");
      renameShop(db.shop, username);
    });
    return { username };
  });
}

/** The profile photo customers see on the shop, when one was picked. */
async function savedLogo(form: FormData): Promise<string | null> {
  const file = form.get("logo");
  return file instanceof File && file.size > 0 ? saveImage(file) : null;
}

/** Ticks "share your link" on the setup checklist the first time anything is shared. */
export async function markShared(): Promise<void> {
  // customers share too, from the shop's pages, and they are not signed in
  const shop = await getShop();
  if (!shop) return;
  after(() => tryCount("share", shop.id));
  if (shop.shared_at) return;
  await mutate((db) => {
    if (db.shop) db.shop.shared_at ??= new Date().toISOString();
  });
  revalidatePath("/", "layout");
}

/* ---------- products ---------- */

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
/** Far more than a real shop needs; they only stop one account from filling the bucket and the database. */
const MAX_PHOTOS_A_DAY = 300;
const MAX_PRODUCTS = 1000;

async function saveImage(file: File): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) throw new UserError("Photo too large");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniffPhoto(bytes);
  const pixels = photoPixels(bytes);
  if (!ext || pixels === null) throw new UserError("JPG, PNG or WebP only");
  if (pixels > MAX_PIXELS) throw new UserError("Photo too large");
  if (!(await allow(query, "photos", await sellerForWrite(), MAX_PHOTOS_A_DAY, 24 * 60))) {
    throw new UserError("Too many photos today. Try tomorrow");
  }
  const name = `${uuidv7()}.${ext}`;
  await putPhoto(name, bytes);
  return name;
}

export async function saveProduct(
  form: FormData,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return guard(async () => {
    const id = text(form, "id");
    const name = text(form, "name");
    if (name.length < 2) throw new UserError("Add a name");
    if (name.length > 80) throw new UserError("Name: 80 characters max");
    const price_kobo = parseNairaToKobo(text(form, "price"));
    if (price_kobo === null || price_kobo <= 0) throw new UserError("Add a price");
    const description = text(form, "description");
    if (description.length > MAX_DESCRIPTION_CHARS) throw new UserError(`Description: ${MAX_DESCRIPTION_CHARS} characters max`);
    if (countWords(description) > MAX_DESCRIPTION_WORDS) {
      throw new UserError(`Description: ${MAX_DESCRIPTION_WORDS} words max`);
    }
    // GATE: IDEA-WP-22-5 - the form also sends the category, the sizes the product
    // comes in (stored as its variants) and, for a saved product, a Sold out switch
    const typedCategory = text(form, "category");
    if (typedCategory.length > 40) throw new UserError("Category: 40 characters max");
    const category = findCategory(typedCategory)?.name ?? typedCategory;
    const options = orderOptions(category, cleanOptions(parseList(text(form, "options"))));
    if (options.length > MAX_OPTIONS) throw new UserError(`${MAX_OPTIONS} options max`);
    const soldOut = form.get("sold_out") === "on";
    const keep = form.getAll("keep").filter((v): v is string => typeof v === "string");
    const files = form
      .getAll("photos")
      .filter((v): v is File => v instanceof File && v.size > 0);
    if (keep.length + files.length > MAX_IMAGES) {
      throw new UserError(`${MAX_IMAGES} photos max`);
    }
    // before a photo is stored for nothing
    await sellerForWrite();
    const mine = await getShopData();
    if (!mine) throw new UserError("Set up your shop first");
    if (id ? !mine.products.some((p) => p.id === id) : mine.products.length >= MAX_PRODUCTS) {
      throw new UserError(id ? "Not found" : `${MAX_PRODUCTS} products max`);
    }
    const uploaded = await Promise.all(files.map(saveImage));

    return mutate((db) => {
      if (!db.shop) throw new UserError("Set up your shop first");
      const now = new Date().toISOString();
      const existing = id ? db.products.find((p) => p.id === id) : undefined;
      if (id && !existing) throw new UserError("Not found");

      const kept = (existing?.images ?? []).filter((img) => keep.includes(img));
      const images = orderPhotos(text(form, "order"), kept, uploaded);

      if (existing) {
        // old price and hidden/shown are left as they are
        const variants = variantsFor(options, existing.variants);
        Object.assign(existing, { name, price_kobo, description, images, category, variants, updated_at: now });
        // The switch is the truth about "sold out". On: nothing is left, in any size.
        // Off: a product that would still read as sold out is back to "not counted";
        // stock a seller counted before (some left) is not touched.
        if (soldOut) {
          existing.stock = 0;
          for (const v of existing.variants) v.stock = 0;
        } else if (totalStock(existing) === 0) {
          existing.stock = null;
          for (const v of existing.variants) v.stock = null;
        }
        // a new price at or above the old one ends the sale
        if (existing.compare_at_kobo != null && existing.compare_at_kobo <= price_kobo) existing.compare_at_kobo = null;
        return { id: existing.id, created: false };
      }

      const product: Product = {
        id: uuidv7(),
        shop_id: db.shop.id,
        code: `P${db.shop.next_product_no}`,
        name,
        description,
        price_kobo,
        compare_at_kobo: null,
        category,
        stock: null,
        is_active: true,
        images,
        variants: variantsFor(options, []),
        created_at: now,
        updated_at: now,
      };
      db.shop.next_product_no += 1;
      db.products.push(product);
      return { id: product.id, created: true };
    });
  });
}

/** A JSON list from a form field; anything else reads as an empty list. */
function parseList(raw: string): unknown[] {
  try {
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/**
 * The product's variants for the sizes picked on the form, in that order.
 * A size the product already had keeps its variant as it is (id, code, own price,
 * stock), so links and carts that point at it still work. A new size gets the
 * next free code (V1, V2 ...; a code is never used twice on one product), no
 * price of its own and uncounted stock. GATE: IDEA-WP-22-5
 */
function variantsFor(options: string[], current: Variant[]): Variant[] {
  let next = current.reduce((max, v) => Math.max(max, Number.parseInt(v.code.replace(/^V/i, ""), 10) || 0), 0);
  return options.map((name) => {
    const kept = current.find((v) => v.name.trim().toLowerCase() === name.toLowerCase());
    if (kept) return kept;
    next += 1;
    return { id: uuidv7(), code: `V${next}`, name, price_kobo: null, stock: null };
  });
}

/**
 * The photos in the order the seller arranged them (the cover first). `order`
 * lists "saved:<file>" and "new:<n>" (the n-th upload); anything it misses is
 * added at the end, so a photo is never lost.
 */
function orderPhotos(raw: string, kept: string[], uploaded: string[]): string[] {
  let order: unknown = [];
  try {
    order = raw ? JSON.parse(raw) : [];
  } catch {
    order = [];
  }
  const result: string[] = [];
  if (Array.isArray(order)) {
    for (const item of order) {
      if (typeof item !== "string") continue;
      const name = item.startsWith("saved:")
        ? kept.find((k) => k === item.slice(6))
        : item.startsWith("new:")
          ? uploaded[Number(item.slice(4))]
          : undefined;
      if (name && !result.includes(name)) result.push(name);
    }
  }
  for (const name of [...kept, ...uploaded]) if (!result.includes(name)) result.push(name);
  return result;
}

export async function setProductPrice(id: string, price: string): Promise<ActionResult<object>> {
  return guard(async () => {
    const price_kobo = parseNairaToKobo(price);
    if (price_kobo === null || price_kobo <= 0) throw new UserError("Add a price");
    await mutate((db) => {
      const product = db.products.find((p) => p.id === id);
      if (!product) throw new UserError("Not found");
      product.price_kobo = price_kobo;
      // a new price at or above the old one ends the sale
      if (product.compare_at_kobo != null && product.compare_at_kobo <= price_kobo) product.compare_at_kobo = null;
      product.updated_at = new Date().toISOString();
    });
    return {};
  });
}

export async function setProductActive(id: string, active: boolean): Promise<ActionResult<object>> {
  return guard(async () => {
    await mutate((db) => {
      const product = db.products.find((p) => p.id === id);
      if (!product) throw new UserError("Not found");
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

/**
 * The seller's sections, all at once: their names in order, and which section
 * each product sits in ("" = none). Renaming or deleting a section is just a
 * new list here. GATE: IDEA-WP-22-4
 */
export async function saveSections(sections: string[], assign: Record<string, string>): Promise<ActionResult<object>> {
  return guard(async () => {
    if (!Array.isArray(sections) || sections.length > 30) throw new UserError("30 sections max");
    const names: string[] = [];
    for (const raw of sections) {
      const name = String(raw).replace(/\s+/g, " ").trim();
      if (!name) continue;
      if (name.length > 30) throw new UserError(`“${name.slice(0, 20)}…” is too long`);
      if (names.some((n) => n.toLowerCase() === name.toLowerCase())) throw new UserError(`“${name}” twice`);
      names.push(name);
    }
    await mutate((db) => {
      if (!db.shop) throw new UserError("Set up your shop first");
      db.shop.sections = names;
      const now = new Date().toISOString();
      for (const product of db.products) {
        if (!(product.id in assign)) continue;
        const wanted = String(assign[product.id] ?? "").trim().toLowerCase();
        const name = names.find((n) => n.toLowerCase() === wanted) ?? "";
        if ((product.category ?? "") !== name) {
          product.category = name;
          product.updated_at = now;
        }
      }
    });
    return {};
  });
}
