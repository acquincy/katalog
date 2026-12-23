"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { maskNumbers } from "@/lib/content-check";
import { photosOf, type CheckedProduct, type CheckedShop, type Moderation } from "@/lib/moderation";
import { isAdmin, signInAdmin, signOutAdmin } from "@/lib/server/admin-auth";
import { getAdminShops } from "@/lib/server/admin";
import { logError } from "@/lib/server/log";
import { forgetPhotoCopies } from "@/lib/server/media-storage";
import { changeModeration } from "@/lib/server/moderation-store";
import type { ActionResult } from "@/lib/types";

/** Everything the admin can do. Each action checks the session itself. GATE: IDEA-WP-22-18 */

const SIGN_IN_ERROR = {
  wrong: "Wrong password",
  wait: "Too many tries. Wait 15 minutes",
  "not-set-up": "Set a password first",
} as const;

export async function adminSignIn(password: string): Promise<ActionResult> {
  const result = await signInAdmin(typeof password === "string" ? password : "");
  return result === "ok" ? { ok: true } : { ok: false, error: SIGN_IN_ERROR[result] };
}

export async function adminSignOut(): Promise<void> {
  await signOutAdmin();
  redirect("/admin/sign-in");
}

export type Target = {
  kind: "shop" | "product";
  id: string;
  /** what the admin was looking at; a decision never lands on something they have not seen */
  fingerprint: string;
};

const MAX_REASON = 200;

async function decide(
  target: Target,
  what: "taken_down" | "restored" | "approved",
  fn: (m: Moderation, item: CheckedShop | CheckedProduct) => void,
  reason?: string,
): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, error: "Sign in again" };
  try {
    const { shops } = await getAdminShops();
    const items: (CheckedShop | CheckedProduct)[] = target.kind === "shop" ? shops : shops.flatMap((s) => s.products);
    const item = items.find((i) => i.id === target.id);
    if (!item) return { ok: false, error: "It was deleted" };
    if (item.fingerprint !== target.fingerprint) {
      revalidatePath("/", "layout");
      return { ok: false, error: "It just changed. Look again" };
    }
    const { id, name, slug } = item.shop;
    await changeModeration((m) => fn(m, item), {
      action: `${item.kind}.${what}`,
      shop: { id, name: maskNumbers(name), slug },
      ...(item.kind === "product" ? { product: { id: item.id, code: item.product.code, name: maskNumbers(item.product.name) } } : {}),
      image: item.image,
      reason: reason && maskNumbers(reason),
    });
    if (what === "taken_down") await forgetPhotoCopies(photosOf(item));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    logError("admin action failed", err);
    return { ok: false, error: "Something went wrong" };
  }
}

const listFor = (m: Moderation, item: CheckedShop | CheckedProduct) => (item.kind === "shop" ? m.shops : m.products);

/** Customers stop seeing it at once; the seller sees the reason. Nothing is deleted. */
export async function takeDown(target: Target, reason: string): Promise<ActionResult> {
  const why = typeof reason === "string" ? reason.replace(/\s+/g, " ").trim() : "";
  if (!why) return { ok: false, error: "Pick a reason" };
  if (why.length > MAX_REASON) return { ok: false, error: `Reason: ${MAX_REASON} characters max` };
  return decide(
    target,
    "taken_down",
    (m, item) => {
      const at = new Date().toISOString();
      listFor(m, item)[item.id] = { reason: why, at, fingerprint: item.whole, images: photosOf(item) };
      delete m.approved[item.id];
    },
    why,
  );
}

/** Back on the site, and marked fine as it is now. */
export async function restore(target: Target): Promise<ActionResult> {
  return decide(target, "restored", (m, item) => {
    delete listFor(m, item)[item.id];
    m.approved[item.id] = { at: new Date().toISOString(), fingerprint: item.fingerprint };
  });
}

/** Flagged, but nothing wrong with it. It comes back only if the seller changes it. */
export async function approve(target: Target): Promise<ActionResult> {
  return decide(target, "approved", (m, item) => {
    m.approved[item.id] = { at: new Date().toISOString(), fingerprint: item.fingerprint };
  });
}
