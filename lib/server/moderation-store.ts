import type { AuditDraft } from "../audit";
import type { Moderation } from "../moderation";
import { appendAudit } from "./audit-log";
import { query, tx, type Query } from "./db/client";

/** The admin's decisions, kept apart from the shops so no seller edit can undo one. GATE: IDEA-WP-22-18 */

type Row = {
  target_id: string;
  target_type: "shop" | "product";
  decision: "taken_down" | "approved";
  reason: string;
  fingerprint: string;
  images: string[];
  decided_at: Date;
};

async function load(q: Query, ids?: string[]): Promise<Moderation> {
  const rows = await q<Row>(
    `SELECT target_id, target_type, decision, reason, fingerprint, images, decided_at FROM moderation_decisions
      WHERE $1::uuid[] IS NULL OR target_id = ANY($1::uuid[])`,
    [ids ?? null],
  );
  const m: Moderation = { version: 1, shops: {}, products: {}, approved: {} };
  for (const r of rows) {
    const at = new Date(r.decided_at).toISOString();
    if (r.decision === "approved") m.approved[r.target_id] = { at, fingerprint: r.fingerprint };
    else (r.target_type === "shop" ? m.shops : m.products)[r.target_id] = { reason: r.reason, at, fingerprint: r.fingerprint, images: r.images };
  }
  return m;
}

/** Every decision, or only those about these shops and products. */
export function readModeration(ids?: string[]): Promise<Moderation> {
  return load(query, ids);
}

/** Saves a decision about one shop or product and its line in the activity log together. */
export async function changeModeration(fn: (m: Moderation) => void, entry: AuditDraft): Promise<void> {
  const type = entry.product ? "product" : "shop";
  const id = entry.product?.id ?? entry.shop?.id;
  if (!id) throw new Error("a decision must be about a shop or a product");
  await tx(async (q) => {
    // one decision about a thing at a time, also when nothing was decided about it before
    await q("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [id]);
    const m = await load(q, [id]);
    fn(m);
    const down = (type === "shop" ? m.shops : m.products)[id];
    const decided = down ?? m.approved[id];
    if (!decided) await q("DELETE FROM moderation_decisions WHERE target_id = $1", [id]);
    else {
      await q(
        `INSERT INTO moderation_decisions (target_id, target_type, decision, reason, fingerprint, images, decided_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)
         ON CONFLICT (target_id) DO UPDATE SET decision = excluded.decision, reason = excluded.reason,
           fingerprint = excluded.fingerprint, images = excluded.images, decided_at = excluded.decided_at`,
        [id, type, down ? "taken_down" : "approved", down?.reason ?? "", decided.fingerprint, JSON.stringify(down?.images ?? []), decided.at],
      );
    }
    await appendAudit(q, [{ ...entry, actor: "admin" }]);
  });
}

/** A photo that was taken down with its shop or product. */
export async function isPhotoTakenDown(name: string): Promise<boolean> {
  const rows = await query(
    "SELECT 1 FROM moderation_decisions WHERE decision = 'taken_down' AND images @> jsonb_build_array($1::text) LIMIT 1",
    [name],
  );
  return rows.length > 0;
}
