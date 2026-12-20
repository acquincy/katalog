/** Order codes - KATALOG.md §7.7 (KT-4821: KT- + 4..9 digits, no leading zero, collision-safe). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { sql } from 'kysely';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import {
  configureOrderCodes,
  isOrderCode,
  newOrderCode,
  ORDER_CODE_ATTEMPTS,
  ORDER_CODE_RE,
  OrderCodeGenerator,
  OrderCodeSpaceExhaustedError,
  parseOrderCode,
} from '@katalog/orders';

describe('format', () => {
  it('matches the naming contract (§0.9: KT-4821)', () => {
    for (const ok of ['KT-4821', 'KT-1000', 'KT-9999', 'KT-10000', 'KT-123456789']) expect(isOrderCode(ok)).toBe(true);
    for (const bad of ['KT-0821', 'KT-482', 'KT-1234567890', 'kt-4821', 'KT4821', 'KT-48a1', 'AMK-4821', '', 4821]) expect(isOrderCode(bad)).toBe(false);
  });

  it('parses the ways people type a code (§8.6 "problem KT-4821")', () => {
    expect(parseOrderCode('problem KT-4821')).toBe('KT-4821');
    expect(parseOrderCode('kt 4821 never came')).toBe('KT-4821');
    expect(parseOrderCode('#KT4821')).toBe('KT-4821');
    expect(parseOrderCode('order KT-0821')).toBeNull();
    expect(parseOrderCode('4821')).toBeNull();
  });

  it('generated candidates always match the format, at every width (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 4, max: 9 }), fc.integer({ min: 0, max: 2 ** 31 - 1 }), (digits, seed) => {
        let s = seed;
        const gen = new OrderCodeGenerator({
          digits,
          randomInt: (min, max) => {
            s = (s * 1103515245 + 12345) % 2 ** 31;
            return min + (s % (max - min));
          },
        });
        const c = gen.candidate();
        expect(c).toMatch(ORDER_CODE_RE);
        expect(c.length).toBe(3 + digits);
      }),
    );
  });

  it('uses the extremes of the range without a leading zero', () => {
    expect(new OrderCodeGenerator({ randomInt: (min) => min }).candidate()).toBe('KT-1000');
    expect(new OrderCodeGenerator({ randomInt: (_min, max) => max - 1 }).candidate()).toBe('KT-9999');
    expect(new OrderCodeGenerator({ digits: 9, randomInt: (min) => min }).candidate()).toBe('KT-100000000');
  });

  it('refuses a width outside 4..9', () => {
    expect(() => new OrderCodeGenerator({ digits: 3 })).toThrow();
    expect(() => new OrderCodeGenerator({ digits: 10 })).toThrow();
  });
});

describe('collisions (§7.7: retry 6 times, widen after the 3rd failure, alert above 1%)', () => {
  it('retries on a collision and returns the first code the insert accepts', async () => {
    const seq = [1111, 1111, 2222];
    const gen = new OrderCodeGenerator({ randomInt: () => seq.shift()! });
    const taken = new Set(['KT-1111']);
    const code = await gen.next(async (c) => (taken.has(c) ? false : (taken.add(c), true)));
    expect(code).toBe('KT-2222');
    expect(gen.stats()).toEqual({ issued: 1, collisions: 2, collisionRate: 2 / 3 });
  });

  it('widens after the third failed attempt and keeps the new width', async () => {
    const widths: number[] = [];
    const gen = new OrderCodeGenerator({ randomInt: (min) => min });
    let n = 0;
    await gen.next(async (c) => {
      widths.push(c.length - 3);
      return ++n === 5;
    });
    expect(widths).toEqual([4, 4, 4, 5, 6]);
    expect(gen.width).toBe(6);
  });

  it('gives up with OrderCodeSpaceExhaustedError after 6 attempts', async () => {
    const gen = new OrderCodeGenerator();
    let attempts = 0;
    await expect(
      gen.next(async () => {
        attempts++;
        return false;
      }),
    ).rejects.toBeInstanceOf(OrderCodeSpaceExhaustedError);
    expect(attempts).toBe(ORDER_CODE_ATTEMPTS);
  });

  it('never widens past 9 digits', async () => {
    const gen = new OrderCodeGenerator({ digits: 8 });
    await expect(gen.next(async () => false)).rejects.toThrow(/width 9/);
    expect(gen.width).toBe(9);
  });

  it('newOrderCode uses the process-wide generator set by configureOrderCodes', async () => {
    const gen = configureOrderCodes({ digits: 5, randomInt: (min) => min });
    expect(await newOrderCode(async () => true)).toBe('KT-10000');
    expect(gen.stats().issued).toBe(1);
    configureOrderCodes({});
  });
});

describe('against a UNIQUE column on PGlite (the real collision path)', () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await createTestDb();
    await sql`CREATE TABLE code_probe (code text PRIMARY KEY)`.execute(t.db);
  });
  afterAll(async () => t?.close());

  const insert = (code: string) =>
    sql<{ code: string }>`INSERT INTO code_probe (code) VALUES (${code}) ON CONFLICT DO NOTHING RETURNING code`.execute(t.db).then((r) => r.rows.length === 1);

  it('issues 500 distinct codes in a crowded 4-digit space without error', async () => {
    // Bias the generator to a 600-code window so collisions really happen in the database.
    const gen = new OrderCodeGenerator({ randomInt: (min, max) => min + Math.floor(Math.random() * Math.min(600, max - min)) });
    const codes: string[] = [];
    for (let i = 0; i < 500; i++) codes.push(await gen.next(insert));
    expect(new Set(codes).size).toBe(500);
    expect(codes.every(isOrderCode)).toBe(true);
    expect(gen.stats().collisions).toBeGreaterThan(0);
    expect(gen.width).toBeGreaterThan(4);
    const n = await sql<{ n: string }>`SELECT count(*)::text AS n FROM code_probe`.execute(t.db);
    expect(n.rows[0]!.n).toBe('500');
  });
});
