import type { AuditDraft, AuditEntry } from "../audit";
import { query, type Query } from "./db/client";
import { uuidv7 } from "./ids";

/** audit_log. Lines are only ever added. GATE: IDEA-WP-22-18 */

type NewEntry = AuditDraft & Pick<AuditEntry, "actor" | "workspace">;

/** Give it the transaction of the write it describes, so neither is saved without the other. */
export async function appendAudit(q: Query, entries: NewEntry[]): Promise<void> {
  for (const { actor, workspace, action, ...details } of entries) {
    await q("INSERT INTO audit_log (id, shop_id, actor_type, actor_id, action, details) VALUES ($1,$2,$3,$4,$5,$6::jsonb)", [
      uuidv7(), details.shop?.id ?? null, actor, workspace ?? null, action, JSON.stringify(details),
    ]);
  }
}

/** For something that is not part of another write, like an admin signing in. */
export function recordAudit(entry: NewEntry): Promise<void> {
  return appendAudit(query, [entry]);
}

/** How far back the activity screen goes. Older lines stay in the database. */
const MOST = 5000;

type Row = { id: string; created_at: Date; actor_type: AuditEntry["actor"]; actor_id: string | null; action: AuditEntry["action"]; details: Partial<AuditDraft> };

/** Newest first. */
export async function readAudit(): Promise<AuditEntry[]> {
  const rows = await query<Row>(
    "SELECT id, created_at, actor_type, actor_id, action, details FROM audit_log ORDER BY seq DESC LIMIT $1",
    [MOST],
  );
  return rows.map((r) => ({
    ...r.details,
    id: r.id,
    at: new Date(r.created_at).toISOString(),
    actor: r.actor_type,
    action: r.action,
    ...(r.actor_id ? { workspace: r.actor_id } : {}),
  }));
}
