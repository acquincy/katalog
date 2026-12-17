/**
 * Forward-only status merge (KATALOG.md §6.9 "Status callbacks", F31, §5.3 R5): pure function, property
 * tests, and parity between the pure function and the SQL on PGlite.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { toJsonb, type OutboundStatus } from '@katalog/platform';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { STATUS_RANK, type WaDeliveryStatus, type WaStatusUpdate } from './contract.js';
import { applyStatusUpdate, mergeStatus, type StatusState } from './status-merge.js';

const st = (status: OutboundStatus): StatusState => ({ status, statusRank: STATUS_RANK[status as WaDeliveryStatus] ?? 0 });
const ALL: WaDeliveryStatus[] = ['sent', 'delivered', 'read', 'played', 'failed'];

describe('mergeStatus (pure)', () => {
  it.each([
    ['queued', 'sent', 'sent'],
    ['sent', 'delivered', 'delivered'],
    ['delivered', 'read', 'read'],
    ['sent', 'read', 'read'], // skipping delivered is fine
    ['delivered', 'sent', null], // never downgrade
    ['read', 'delivered', null],
    ['read', 'played', null], // equal rank does not move
    ['delivered', 'failed', 'failed'],
    ['read', 'failed', 'failed'], // failed always lands (rank 9)
    ['failed', 'read', null], // nothing overwrites failed
    ['failed', 'failed', null],
  ] as const)('%s + %s -> %s', (from, incoming, to) => {
    const r = mergeStatus(st(from), incoming);
    expect(r?.status ?? null).toBe(to);
  });

  it('property: final state = furthest rank reached, failed sticky, regardless of arrival order', () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...ALL), { minLength: 1, maxLength: 12 }), (seq) => {
        let s: StatusState = st('queued');
        for (const x of seq) s = mergeStatus(s, x) ?? s;
        const maxRank = Math.max(...seq.map((x) => STATUS_RANK[x]));
        expect(s.statusRank).toBe(maxRank);
        if (seq.includes('failed')) expect(s.status).toBe('failed');
        // rank never decreases along the way
        let cur: StatusState = st('queued');
        for (const x of seq) {
          const next = mergeStatus(cur, x) ?? cur;
          expect(next.statusRank).toBeGreaterThanOrEqual(cur.statusRank);
          cur = next;
        }
      }),
    );
  });
});

describe('applyStatusUpdate (SQL, §6.9)', () => {
  let t: TestDb;
  beforeAll(async () => (t = await createTestDb()));
  afterAll(async () => t?.close());
  beforeEach(async () => {
    await t.db.deleteFrom('outbound_messages').execute();
  });

  let n = 0;
  const insertOutbound = async (wamid: string | null, status: OutboundStatus = 'sent') =>
    t.db
      .insertInto('outbound_messages')
      .values({
        phone_number_id: '100000000000001',
        to_wa_id: '2348031234567',
        intent: 'product_card',
        mode: 'session',
        idempotency_key: `test:${++n}`,
        payload: toJsonb({}),
        wa_message_id: wamid,
        status,
        status_rank: STATUS_RANK[status as WaDeliveryStatus] ?? 0,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
  const row = (wamid: string) => t.db.selectFrom('outbound_messages').selectAll().where('wa_message_id', '=', wamid).executeTakeFirstOrThrow();
  const upd = (wamid: string, status: WaDeliveryStatus, sec: number, extra: Partial<WaStatusUpdate> = {}): WaStatusUpdate => ({
    waMessageId: wamid,
    phoneNumberId: '100000000000001',
    recipientWaId: '2348031234567',
    status,
    timestamp: new Date(Date.UTC(2026, 11, 17, 10, 0, sec)),
    ...extra,
  });

  it('advances forward, keeps timestamps of first arrival, fills pricing once (R5)', async () => {
    await insertOutbound('wamid.A');
    expect(await applyStatusUpdate(t.db, upd('wamid.A', 'delivered', 2, { pricing: { billable: true, category: 'service', pricingModel: 'PMP' } }))).toBe('applied');
    expect(await applyStatusUpdate(t.db, upd('wamid.A', 'sent', 1, { pricing: { billable: false, category: 'utility' } }))).toBe('stale'); // late 'sent'
    expect(await applyStatusUpdate(t.db, upd('wamid.A', 'read', 5))).toBe('applied');
    const r = await row('wamid.A');
    expect(r).toMatchObject({ status: 'read', status_rank: 3, pricing_category: 'service', billable: true });
    expect(new Date(r.delivered_at!).toISOString()).toBe('2026-12-17T10:00:02.000Z');
    expect(new Date(r.read_at!).toISOString()).toBe('2026-12-17T10:00:05.000Z');
  });

  it('never overwrites failed; failed records error_code and failed_at', async () => {
    await insertOutbound('wamid.F');
    expect(await applyStatusUpdate(t.db, upd('wamid.F', 'failed', 3, { errors: [{ code: 131047, title: 'Re-engagement message' }] }))).toBe('applied');
    expect(await applyStatusUpdate(t.db, upd('wamid.F', 'read', 9))).toBe('stale');
    expect(await applyStatusUpdate(t.db, upd('wamid.F', 'failed', 10, { errors: [{ code: 131026 }] }))).toBe('stale');
    const r = await row('wamid.F');
    expect(r).toMatchObject({ status: 'failed', status_rank: 9, error_code: 131047, read_at: null });
    expect(new Date(r.failed_at!).toISOString()).toBe('2026-12-17T10:00:03.000Z');
  });

  it('failed after read still lands (rank 9)', async () => {
    await insertOutbound('wamid.R');
    await applyStatusUpdate(t.db, upd('wamid.R', 'read', 1));
    expect(await applyStatusUpdate(t.db, upd('wamid.R', 'failed', 2))).toBe('applied');
    expect((await row('wamid.R')).status).toBe('failed');
  });

  it("returns 'orphan' when the wamid is not stored yet (status beat the send response, §6.9)", async () => {
    expect(await applyStatusUpdate(t.db, upd('wamid.unknown', 'delivered', 1))).toBe('orphan');
  });

  it('property: SQL result equals the pure fold for any arrival order', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.constantFrom(...ALL), { minLength: 1, maxLength: 8 }), async (seq) => {
        const wamid = `wamid.p.${++n}`;
        await insertOutbound(wamid, 'queued');
        let expected: StatusState = st('queued');
        for (const [i, s] of seq.entries()) {
          await applyStatusUpdate(t.db, upd(wamid, s, i));
          expected = mergeStatus(expected, s) ?? expected;
        }
        const r = await row(wamid);
        expect({ status: r.status, statusRank: r.status_rank }).toEqual(expected);
      }),
      { numRuns: 40 },
    );
  });
});
