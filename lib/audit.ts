import { totalStock } from "./catalog";
import { maskNumbers } from "./content-check";
import { formatNaira } from "./money";
import { maskPhone } from "./phone";
import type { Db, Product, Shop } from "./types";

/**
 * The activity log: one line for each thing that changed on the site and who did it.
 * Pure: it compares a shop before and after a write, so a new kind of edit is recorded
 * without the action having to remember to. GATE: IDEA-WP-22-18
 */
export type AuditAction =
  | "account.created"
  | "account.password_changed"
  | "shop.created"
  | "shop.updated"
  | "shop.shared"
  | "shop.taken_down"
  | "shop.restored"
  | "shop.approved"
  | "product.created"
  | "product.updated"
  | "product.hidden"
  | "product.shown"
  | "product.deleted"
  | "product.taken_down"
  | "product.restored"
  | "product.approved"
  | "admin.signed_in"
  | "admin.sign_in_failed";

/** Values are kept as words for a person to read; phone and account numbers are masked. null = there was none. */
export type AuditChange = { field: string; from: string | null; to: string | null };

export type AuditDraft = {
  action: AuditAction;
  shop?: { id: string; name: string; slug: string };
  product?: { id: string; code: string; name: string };
  /** the photo to show beside the line: a file name under the uploads folder */
  image?: string | null;
  changes?: AuditChange[];
  /** why the admin did it */
  reason?: string;
};

export type AuditEntry = AuditDraft & {
  id: string;
  /** UTC */
  at: string;
  actor: "seller" | "admin";
  /** which shop file it happened in; none for admin sign-ins */
  workspace?: string;
};

const MAX_VALUE = 300;

function change(field: string, from: string | null | undefined, to: string | null | undefined): AuditChange[] {
  const clean = (v: string | null | undefined) => {
    const text = maskNumbers((v ?? "").trim());
    return text ? (text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text) : null;
  };
  return (from ?? "") === (to ?? "") ? [] : [{ field, from: clean(from), to: clean(to) }];
}

const photos = (n: number) => (n === 0 ? null : n === 1 ? "1 photo" : `${n} photos`);

function photoChange(before: string[], after: string[]): AuditChange[] {
  if (before.join() === after.join()) return [];
  const added = after.filter((p) => !before.includes(p)).length;
  const removed = before.filter((p) => !after.includes(p)).length;
  if (!added && !removed) return [{ field: "Photo order", from: null, to: "Changed" }];
  return [{ field: "Photos", from: photos(before.length), to: `${photos(after.length) ?? "None"} (${added} new)` }];
}

function shopChanges(before: Shop, after: Shop): AuditChange[] {
  const phone = before.phone === after.phone ? [] : [{ field: "WhatsApp", from: maskPhone(before.phone), to: maskPhone(after.phone) }];
  const logo =
    (before.logo ?? null) === (after.logo ?? null)
      ? []
      : [{ field: "Profile photo", from: before.logo ? "Old photo" : null, to: after.logo ? "New photo" : null }];
  return [
    ...change("Name", before.name, after.name),
    ...change("Username", `@${before.slug}`, `@${after.slug}`),
    ...phone,
    ...logo,
    ...change("What they sell", before.tagline, after.tagline),
    ...change("Location", before.location, after.location),
    ...change("Sections", before.sections?.join(", "), after.sections?.join(", ")),
  ];
}

const price = (kobo: number | null | undefined) => (kobo == null ? null : formatNaira(kobo));

function options(product: Product): string {
  return product.variants.map((v) => (v.price_kobo === null ? v.name : `${v.name} ${formatNaira(v.price_kobo)}`)).join(", ");
}

function stock(product: Product): string {
  const left = totalStock(product);
  return left === null ? "In stock" : left === 0 ? "Sold out" : `${left} left`;
}

function productChanges(before: Product, after: Product): AuditChange[] {
  return [
    ...change("Name", before.name, after.name),
    ...change("Price", price(before.price_kobo), price(after.price_kobo)),
    ...change("Old price", price(before.compare_at_kobo), price(after.compare_at_kobo)),
    ...change("Description", before.description, after.description),
    ...change("Category", before.category, after.category),
    ...change("Options", options(before), options(after)),
    ...change("Stock", stock(before), stock(after)),
    ...photoChange(before.images, after.images),
  ];
}

/** Everything that is different between two versions of one shop's file. */
export function diffDb(before: Db, after: Db): AuditDraft[] {
  const current = after.shop ?? before.shop;
  if (!current) return [];
  const shop = { id: current.id, name: maskNumbers(current.name), slug: current.slug };
  const out: AuditDraft[] = [];

  if (!before.shop && after.shop) {
    out.push({ action: "shop.created", shop, image: after.shop.logo ?? null });
  } else if (before.shop && after.shop) {
    const changes = shopChanges(before.shop, after.shop);
    if (changes.length) out.push({ action: "shop.updated", shop, image: after.shop.logo ?? null, changes });
    if (!before.shop.shared_at && after.shop.shared_at) out.push({ action: "shop.shared", shop });
  }

  // Renaming a section moves every product in it: the shop's own line already says so.
  const sectionsChanged = (before.shop?.sections ?? []).join("\n") !== (after.shop?.sections ?? []).join("\n");
  const old = new Map(before.products.map((p) => [p.id, p]));
  for (const p of after.products) {
    const was = old.get(p.id);
    old.delete(p.id);
    const line = { shop, product: { id: p.id, code: p.code, name: maskNumbers(p.name) }, image: p.images[0] ?? null };
    if (!was) {
      const changes = [...change("Price", null, price(p.price_kobo)), ...change("Description", null, p.description)];
      out.push({ action: "product.created", ...line, changes });
      continue;
    }
    const changes = productChanges(was, p).filter((c) => !(sectionsChanged && c.field === "Category"));
    if (changes.length) out.push({ action: "product.updated", ...line, changes });
    if (was.is_active !== p.is_active) out.push({ action: p.is_active ? "product.shown" : "product.hidden", ...line });
  }
  for (const p of old.values()) {
    out.push({ action: "product.deleted", shop, product: { id: p.id, code: p.code, name: maskNumbers(p.name) }, image: p.images[0] ?? null });
  }
  return out;
}

export const ACTION_LABEL: Record<AuditAction, string> = {
  "account.created": "New account",
  "account.password_changed": "Changed the password",
  "shop.created": "Opened a shop",
  "shop.updated": "Changed the shop",
  "shop.shared": "Shared the shop",
  "shop.taken_down": "Took down the shop",
  "shop.restored": "Put the shop back",
  "shop.approved": "Marked the shop fine",
  "product.created": "Added a product",
  "product.updated": "Changed a product",
  "product.hidden": "Hid a product",
  "product.shown": "Showed a product",
  "product.deleted": "Deleted a product",
  "product.taken_down": "Took down a product",
  "product.restored": "Put a product back",
  "product.approved": "Marked a product fine",
  "admin.signed_in": "Signed in",
  "admin.sign_in_failed": "Wrong password",
};

export type ActivityFilter = "all" | "products" | "shops" | "admin";

/** "Shops" and "Products" are what sellers did; everything the admin did is under "Admin". */
export function matchesFilter(entry: AuditEntry, filter: ActivityFilter): boolean {
  if (filter === "all") return true;
  if (filter === "admin") return entry.actor === "admin";
  if (entry.actor === "admin") return false;
  return entry.action.startsWith("product.") === (filter === "products");
}
