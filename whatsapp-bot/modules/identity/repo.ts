/**
 * Identity repository - KATALOG.md §6.5 ("identity: phone normalisation, sellers, customers, PIN hashing,
 * BSUID mapping"), §7.2 `customers` (global, D-25) and `sellers`, §5.1 F28 / §13.6 rule 2 (the customer
 * identity is the pair (BSUID `user_id`, phone); a customer can have a BSUID and no phone).
 *
 * `customers` is global (not a tenant table). `sellers` is a tenant table, but the router must find a seller
 * by the sender's number before any shop is known (§8.2 rule 7) - that lookup is the one place where
 * the shop is the OUTPUT, not the input. Every other seller query takes `shopId` (§13.6 rule 8).
 *
 * Only this module writes `customers` and `sellers` (§13.3 rule 2).
 */
import type { Persona, Tx } from '@katalog/platform';
import { isE164NoPlus } from './phone.js';

export interface Participant {
  /** Phone, E.164 without plus, exactly as Meta sent it (never re-normalised, §7.8). */
  waId: string | null;
  /** Business-scoped user id (F28). */
  bsuid: string | null;
}

export interface CustomerRecord {
  id: string;
  waId: string | null;
  bsuid: string | null;
  profileName: string | null;
  language: string;
  optedOutAt: Date | null;
  optedOutShopIds: string[];
  /** true when this call created the row (first contact ever with Katalog). */
  created: boolean;
}

export interface SellerRecord {
  id: string;
  shopId: string;
  waId: string;
  role: 'owner' | 'staff';
  displayName: string | null;
  /** NULL until ONBOARDING_PIN is done (WP-06). */
  hasPin: boolean;
}

const PROFILE_NAME_MAX = 120;

function assertParticipant(p: Participant): void {
  if (!p.waId && !p.bsuid) throw new Error('a participant needs a wa_id or a bsuid');
  if (p.waId !== null && !isE164NoPlus(p.waId)) throw new Error('wa_id must be E.164 without plus');
}

type CustomerRow = {
  id: string;
  wa_id: string | null;
  bsuid: string | null;
  profile_name: string | null;
  language: string;
  opted_out_at: Date | null;
  opted_out_shop_ids: string[];
};

const toCustomer = (r: CustomerRow, created: boolean): CustomerRecord => ({
  id: r.id,
  waId: r.wa_id,
  bsuid: r.bsuid,
  profileName: r.profile_name,
  language: r.language,
  optedOutAt: r.opted_out_at ? new Date(r.opted_out_at) : null,
  optedOutShopIds: r.opted_out_shop_ids ?? [],
  created,
});

async function findCustomers(tx: Tx, p: Participant): Promise<CustomerRow[]> {
  return tx
    .selectFrom('customers')
    .select(['id', 'wa_id', 'bsuid', 'profile_name', 'language', 'opted_out_at', 'opted_out_shop_ids'])
    .where((eb) => {
      const ors = [];
      if (p.waId) ors.push(eb('wa_id', '=', p.waId));
      if (p.bsuid) ors.push(eb('bsuid', '=', p.bsuid));
      return eb.or(ors);
    })
    .orderBy('created_at')
    .forUpdate()
    .execute();
}

/** Prefer the phone-keyed row when a BSUID-only row also exists (merging two customers is an ops task). */
const pick = (rows: CustomerRow[], p: Participant): CustomerRow | undefined => rows.find((r) => p.waId && r.wa_id === p.waId) ?? rows[0];

/**
 * Get-or-create the global customer for an inbound sender (§6.8.1 step 9 "upsert customers(wa_id/bsuid)").
 * Fills in whichever of (wa_id, bsuid) was missing, refreshes the untrusted display name, stamps last_seen_at.
 * Safe under concurrency: insert is ON CONFLICT DO NOTHING, then re-read.
 */
export async function getOrCreateCustomer(tx: Tx, p: Participant, opts: { profileName?: string | null; now: Date }): Promise<CustomerRecord> {
  assertParticipant(p);
  const profileName = opts.profileName ? opts.profileName.slice(0, PROFILE_NAME_MAX) : null;
  let rows = await findCustomers(tx, p);
  let created = false;
  if (rows.length === 0) {
    const inserted = await tx
      .insertInto('customers')
      .values({ wa_id: p.waId, bsuid: p.bsuid, profile_name: profileName, last_seen_at: opts.now })
      .onConflict((oc) => oc.doNothing())
      .returning(['id'])
      .executeTakeFirst();
    created = Boolean(inserted);
    rows = await findCustomers(tx, p);
  }
  const row = pick(rows, p);
  if (!row) throw new Error('customer upsert lost a race and could not re-read the row');
  // Fill in the missing half of the identity pair only if no OTHER row already owns it (both columns are
  // UNIQUE; a violation would abort the whole transaction).
  const others = rows.filter((r) => r.id !== row.id);
  const patch: { wa_id?: string; bsuid?: string; profile_name?: string; last_seen_at: Date } = { last_seen_at: opts.now };
  if (p.waId && !row.wa_id && !others.some((r) => r.wa_id === p.waId)) patch.wa_id = p.waId;
  if (p.bsuid && !row.bsuid && !others.some((r) => r.bsuid === p.bsuid)) patch.bsuid = p.bsuid;
  if (profileName && profileName !== row.profile_name) patch.profile_name = profileName;
  await tx.updateTable('customers').set(patch).where('id', '=', row.id).execute();
  return toCustomer({ ...row, wa_id: patch.wa_id ?? row.wa_id, bsuid: patch.bsuid ?? row.bsuid, profile_name: patch.profile_name ?? row.profile_name }, created);
}

/** §8.6 `stop` / `unsubscribe`: global opt-out. Idempotent (keeps the first timestamp). */
export async function optOutCustomer(tx: Tx, customerId: string, now: Date): Promise<void> {
  await tx.updateTable('customers').set({ opted_out_at: now }).where('id', '=', customerId).where('opted_out_at', 'is', null).execute();
}

/** §8.6 `start` (after stop): clears the global opt-out. */
export async function optInCustomer(tx: Tx, customerId: string): Promise<void> {
  await tx.updateTable('customers').set({ opted_out_at: null }).where('id', '=', customerId).execute();
}

/**
 * The active seller behind a sender, if any (§8.2 rule 7 "Sender is an active seller"). Stage 1: one number
 * manages one shop (`sellers_one_shop_per_number`), recovery numbers are not sellers. Sellers must be
 * phone-identified (F28), so a BSUID-only sender matches only a seller row that recorded that BSUID.
 */
export async function findActiveSeller(tx: Tx, p: Participant): Promise<SellerRecord | null> {
  if (!p.waId && !p.bsuid) return null;
  const row = await tx
    .selectFrom('sellers')
    .select(['id', 'shop_id', 'wa_id', 'role', 'display_name', 'pin_hash'])
    .where('status', '=', 'active')
    .where('role', '<>', 'recovery')
    .where((eb) => {
      const ors = [];
      if (p.waId) ors.push(eb('wa_id', '=', p.waId));
      if (p.bsuid) ors.push(eb('bsuid', '=', p.bsuid));
      return eb.or(ors);
    })
    .orderBy('created_at')
    .executeTakeFirst();
  if (!row) return null;
  return {
    id: row.id,
    shopId: row.shop_id,
    waId: row.wa_id,
    role: row.role === 'staff' ? 'staff' : 'owner',
    displayName: row.display_name,
    hasPin: row.pin_hash !== null,
  };
}

/** Is `p` an active seller of `shopId`? (§8.2 rule 3 "Authorise: a seller action needs ... an active seller of the shop"). */
export async function isActiveSellerOf(tx: Tx, shopId: string, p: Participant): Promise<boolean> {
  const s = await findActiveSeller(tx, p);
  return s !== null && s.shopId === shopId;
}

/** The wa_id of a shop's owner, for `c.handoff` (§8.5; seller numbers are shown with consent, §8.6). */
export async function findShopOwnerWaId(tx: Tx, shopId: string): Promise<string | null> {
  const r = await tx
    .selectFrom('sellers')
    .select('wa_id')
    .where('shop_id', '=', shopId)
    .where('status', '=', 'active')
    .where('role', '=', 'owner')
    .orderBy('created_at')
    .executeTakeFirst();
  return r?.wa_id ?? null;
}

export type { Persona };
