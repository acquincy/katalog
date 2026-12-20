/**
 * Phone normalisation - KATALOG.md §7.8 acceptance cases (lines 2540-2548) + §13.6 rule 2 formats (line 5324),
 * table + property tests.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { isE164NoPlus, normalisePhone, waMeLink } from '@katalog/identity';

describe('normalisePhone - §7.8 acceptance cases (must all pass)', () => {
  it.each([
    ['0803 123 4567', '2348031234567'],
    ['+234 803 123 4567', '2348031234567'],
    ['234-803-123-4567', '2348031234567'],
    ['803 123 4567', '2348031234567'],
    ['+2340803 123 4567', '2348031234567'],
    ['(0815) 555-0000', '2348155550000'],
    ['0201234567', null],
    ['+233 24 123 4567', '233241234567'],
  ])('%s -> %s', (input, out) => {
    expect(normalisePhone(input)).toBe(out);
  });
});

describe('normalisePhone - every §13.6 rule 2 format and the messy rest', () => {
  it.each([
    // §13.6 rule 2 list
    ['08031234567', '2348031234567'],
    ['+234 803 123 4567', '2348031234567'],
    ['234-803-123-4567', '2348031234567'],
    ['23408031234567', '2348031234567'], // "2340803..." the common mistake
    ['803 123 4567', '2348031234567'],
    // separators people type
    ['0803-123-4567', '2348031234567'],
    ['0803.123.4567', '2348031234567'],
    ['0803 1234 567', '2348031234567'],
    ['  08031234567  ', '2348031234567'],
    ['+234(0)8031234567', '2348031234567'],
    ['+234 (803) 123-4567', '2348031234567'],
    ['00234 803 123 4567', '2348031234567'],
    ['2348031234567', '2348031234567'],
    ['+2348031234567', '2348031234567'],
    ['8031234567', '2348031234567'],
    ['０８０３１２３４５６７', '2348031234567'], // full-width digits (NFKC)
    // ranges: 070x/080x/081x/090x/091x and the newer 0702x/0704x/0912x/0713x (§7.8 ⚠️; libphonenumber metadata)
    ['07031234567', '2347031234567'],
    ['07021234567', '2347021234567'],
    ['07041234567', '2347041234567'],
    ['07131234567', '2347131234567'],
    ['09012345678', '2349012345678'],
    ['09121234567', '2349121234567'],
    ['09161234567', '2349161234567'],
    ['08101234567', '2348101234567'],
    // seed personas (§13.4)
    ['0803 000 0001', '2348030000001'],
    ['0803 987 6543', '2348039876543'],
  ])('%s -> %s', (input, out) => {
    expect(normalisePhone(input)).toBe(out);
  });

  it.each([
    ['', 'empty'],
    ['   ', 'blank'],
    ['0803123456', 'too short (10 digits starting 0)'],
    ['080312345678', 'too long'],
    ['0201234567', 'Lagos landline'],
    ['012345678', 'landline'],
    ['08001234567', 'toll-free 0800'],
    ['+234 201 234 567', 'landline in international form'],
    ['+2347021234', 'truncated'],
    ['1234', 'nonsense'],
    ['call me on 08031234567', 'words around it'],
    ['0803-ABC-4567', 'letters'],
    ['+0803 123 4567', 'plus then trunk zero'],
    ['+1 555 123 4567', 'invalid US (555)'],
    ['233241234567', 'foreign number without + or 00 is ambiguous'],
    ['9'.repeat(41), 'absurdly long'],
  ])('%s is rejected (%s)', (input) => {
    expect(normalisePhone(input)).toBeNull();
  });

  it('accepts other countries written internationally (+ or 00) and can be told not to', () => {
    expect(normalisePhone('00233 24 123 4567')).toBe('233241234567');
    expect(normalisePhone('+44 7911 123456')).toBe('447911123456');
    expect(normalisePhone('+233 24 123 4567', 'NG', { allowInternational: false })).toBeNull();
    expect(normalisePhone('+234 803 123 4567', 'NG', { allowInternational: false })).toBe('2348031234567');
  });

  it('never throws on junk', () => {
    for (const x of [null, undefined, 42 as unknown as string, {} as unknown as string, '++++', '()', '+', '00']) {
      expect(() => normalisePhone(x)).not.toThrow();
      expect(normalisePhone(x)).toBeNull();
    }
  });
});

// ---------------------------------------------------------------------------------------- properties

/** A Nigerian mobile NSN (10 digits) from the main ranges. */
const nsnArb = fc
  .tuple(fc.constantFrom('70', '80', '81', '90', '91'), fc.constantFrom('2', '3', '5', '6', '8'), fc.stringMatching(/^[0-9]{7}$/))
  .map(([a, b, rest]) => `${a}${b}${rest}`);

/** Ways a person writes the same number. */
const writeArb = (nsn: string) =>
  fc.constantFrom(
    `0${nsn}`,
    `+234${nsn}`,
    `234${nsn}`,
    `2340${nsn}`,
    `+2340${nsn}`,
    nsn,
    `00234${nsn}`,
    `0${nsn.slice(0, 3)} ${nsn.slice(3, 6)} ${nsn.slice(6)}`,
    `+234 ${nsn.slice(0, 3)} ${nsn.slice(3, 6)} ${nsn.slice(6)}`,
    `234-${nsn.slice(0, 3)}-${nsn.slice(3, 6)}-${nsn.slice(6)}`,
    `(0${nsn.slice(0, 3)}) ${nsn.slice(3, 6)}-${nsn.slice(6)}`,
  );

describe('normalisePhone - properties', () => {
  it('every way of writing a valid NG mobile normalises to the same E.164-without-plus', () => {
    fc.assert(
      fc.property(
        nsnArb.chain((nsn) => fc.tuple(fc.constant(nsn), writeArb(nsn))),
        ([nsn, written]) => {
          const out = normalisePhone(written);
          // the metadata may reject a sub-range; if it accepts one form it accepts them all, with one answer
          const canonical = normalisePhone(`0${nsn}`);
          expect(out).toBe(canonical);
          if (out !== null) expect(out).toBe(`234${nsn}`);
        },
      ),
      { numRuns: 400 },
    );
  });

  it('output is always null or E.164 without plus, and normalising the output is a fixed point', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string({ maxLength: 30 }), fc.stringMatching(/^[+0-9 ()\-.]{0,24}$/)), (s) => {
        const out = normalisePhone(s);
        if (out === null) return;
        expect(isE164NoPlus(out)).toBe(true);
        expect(normalisePhone(`+${out}`)).toBe(out);
      }),
      { numRuns: 1000 },
    );
  });
});

describe('isE164NoPlus / waMeLink', () => {
  it('checks the storage format and builds wa.me links (§7.8)', () => {
    expect(isE164NoPlus('2348031234567')).toBe(true);
    expect(isE164NoPlus('+2348031234567')).toBe(false);
    expect(isE164NoPlus('08031234567')).toBe(false);
    expect(waMeLink('2348031234567')).toBe('https://wa.me/2348031234567');
    expect(waMeLink('2348030000001', 'Hi, about order KT-4821')).toBe('https://wa.me/2348030000001?text=Hi%2C%20about%20order%20KT-4821');
    expect(() => waMeLink('08031234567')).toThrow();
  });
});

describe('one phone parser (WP-04 acceptance: nothing else in the codebase parses phones)', () => {
  it('only modules/identity imports libphonenumber-js', () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|mts|js|mjs)$/.test(e.name) && /from ['"]libphonenumber-js/.test(readFileSync(p, 'utf8'))) offenders.push(relative(root, p).split(sep).join('/'));
      }
    };
    for (const d of ['apps', 'modules', 'db', 'tools', 'copy']) walk(join(root, d));
    expect(offenders.filter((f) => !f.startsWith('modules/identity/'))).toEqual([]);
    expect(offenders).toContain('modules/identity/phone.ts');
  });
});
