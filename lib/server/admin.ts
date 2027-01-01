import { cache } from "react";
import type { AuditEntry } from "../audit";
import { checkAll, reviewQueue, type CheckedProduct, type CheckedShop } from "../moderation";
import { requireAdmin } from "./admin-auth";
import type { Metrics, PeriodDays } from "../metrics";
import { readAudit } from "./audit-log";
import { query } from "./db/client";
import { readMetrics } from "./db/metrics";
import { readModeration } from "./moderation-store";
import { readAllShops } from "./store";

/** Everything the admin screens read. Each one checks the admin session itself. GATE: IDEA-WP-22-18 */

/**
 * Every shop with its checks, newest first, and the clock the screen should use. cache(): the
 * count in the menu and the screen under it share one read.
 */
export const getAdminShops = cache(async (): Promise<{ shops: CheckedShop[]; now: number }> => {
  await requireAdmin();
  const [records, moderation] = await Promise.all([readAllShops(), readModeration()]);
  const shops = checkAll(records, moderation).sort((a, b) => b.shop.created_at.localeCompare(a.shop.created_at));
  return { shops, now: Date.now() };
});

export async function getReviewQueue(): Promise<(CheckedShop | CheckedProduct)[]> {
  return reviewQueue((await getAdminShops()).shops);
}

/** How Katalog is doing. GATE: IDEA-WP-22-20 */
export async function getMetrics(days: PeriodDays): Promise<Metrics> {
  await requireAdmin();
  return readMetrics(query, days);
}

export async function getActivity(): Promise<{ entries: AuditEntry[]; now: number }> {
  await requireAdmin();
  return { entries: await readAudit(), now: Date.now() };
}
