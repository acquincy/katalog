import type { AdminFeedback, Feedback, FeedbackKind, FeedbackStatus } from "../feedback";
import { query } from "./db/client";
import { allow } from "./db/limits";
import { uuidv7 } from "./ids";

/** The feedback table. The callers check who is asking. GATE: IDEA-WP-22-19 */

type Row = Omit<Feedback, "created_at" | "replied_at"> & { created_at: Date; replied_at: Date | null };

const COLUMNS = "f.id, f.kind, f.message, f.page, f.status, f.reply, f.replied_at, f.created_at";

const read = <T extends Row>({ created_at, replied_at, ...row }: T) => ({
  ...row,
  created_at: new Date(created_at).toISOString(),
  replied_at: replied_at ? new Date(replied_at).toISOString() : null,
});

/** false when this person has sent too many today. */
export async function addFeedback(
  input: { sellerId: string | null; kind: FeedbackKind; message: string; page: string },
  ip: string,
): Promise<boolean> {
  const who = input.sellerId ?? ip;
  if (!(await allow(query, "feedback", who, 10, 24 * 60))) return false;
  await query("INSERT INTO feedback (id, seller_id, kind, message, page) VALUES ($1,$2,$3,$4,$5)", [
    uuidv7(), input.sellerId, input.kind, input.message, input.page,
  ]);
  return true;
}

export async function feedbackOf(sellerId: string): Promise<Feedback[]> {
  const rows = await query<Row>(`SELECT ${COLUMNS} FROM feedback f WHERE f.seller_id = $1 ORDER BY f.created_at DESC LIMIT 50`, [sellerId]);
  return rows.map(read);
}

type AdminRow = Row & { email: string | null; shop_name: string | null; shop_slug: string | null };

export async function allFeedback(): Promise<AdminFeedback[]> {
  const rows = await query<AdminRow>(
    `SELECT ${COLUMNS}, s.email, h.name AS shop_name, h.slug AS shop_slug
       FROM feedback f LEFT JOIN sellers s ON s.id = f.seller_id LEFT JOIN shops h ON h.seller_id = f.seller_id
      ORDER BY f.created_at DESC LIMIT 500`,
  );
  return rows.map((row) => {
    const { shop_name, shop_slug, ...rest } = read(row);
    return { ...rest, shop: shop_name && shop_slug ? { name: shop_name, slug: shop_slug } : null };
  });
}

/** Saves the answer. Returns who to email when the words of the reply are new, else null. */
export async function answerFeedback(
  id: string,
  status: FeedbackStatus,
  reply: string,
): Promise<{ found: boolean; notify: { email: string; message: string } | null }> {
  const [row] = await query<{ message: string; email: string | null; was: string }>(
    `UPDATE feedback f SET status = $2, reply = $3, updated_at = now(),
            replied_at = CASE WHEN $3 = '' THEN NULL WHEN $3 = old.reply THEN f.replied_at ELSE now() END
       FROM (SELECT id, reply FROM feedback WHERE id = $1 FOR UPDATE) old
      WHERE f.id = old.id
      RETURNING f.message, old.reply AS was, (SELECT email FROM sellers s WHERE s.id = f.seller_id) AS email`,
    [id, status, reply],
  );
  if (!row) return { found: false, notify: null };
  return { found: true, notify: reply && reply !== row.was && row.email ? { email: row.email, message: row.message } : null };
}
