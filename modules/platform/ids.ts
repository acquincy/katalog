/**
 * IDs - KATALOG.md §7.1.
 *
 * UUIDv7 internally (time-ordered, index-friendly). On PostgreSQL 16/17 the app generates it here;
 * the 0001 migration also defines a SQL uuidv7() so column DEFAULTs work (GATE: IDEA-WP-01-2).
 * Human codes (AMK, P12, KT-4821) are separate unique columns, never primary keys.
 */
import { createHmac } from 'node:crypto';
import { uuidv7 } from 'uuidv7';

export const newId = (): string => uuidv7();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUIDV7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isUuid = (s: string): boolean => UUID_RE.test(s);
export const isUuidV7 = (s: string): boolean => UUIDV7_RE.test(s);

/** Millisecond timestamp embedded in a UUIDv7. */
export const uuidV7Time = (id: string): Date => {
  if (!isUuidV7(id)) throw new Error(`not a uuidv7: ${id}`);
  return new Date(parseInt(id.replace(/-/g, '').slice(0, 12), 16));
};

/**
 * Pseudonymous id for logs/analytics: HMAC(ID_HASH_KEY, value) (§13.5, §13.6 rule 13).
 * Returns the first 16 hex chars - enough to join on, not reversible.
 */
export const pseudonymize = (idHashKey: string, value: string): string =>
  createHmac('sha256', idHashKey).update(value).digest('hex').slice(0, 16);
