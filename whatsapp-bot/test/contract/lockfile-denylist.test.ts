/** §13.6 rule 15 (D-11): CI fails if the lockfile contains a consumer-WhatsApp automation package. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error - plain .mjs tool without type declarations
import { findBanned } from '../../tools/check-lockfile.mjs';

const fixture = (name: string) => new URL(`../fixtures/lockfiles/${name}`, import.meta.url);

describe('lockfile deny-list', () => {
  it('flags baileys and whatsapp-web.js in a fixture lockfile', () => {
    expect((findBanned as (t: string) => string[])(readFileSync(fixture('banned-pnpm-lock.yaml'), 'utf8'))).toEqual(['@whiskeysockets/baileys', 'whatsapp-web.js']);
  });

  it('the CLI exits non-zero on the banned fixture and zero on a clean one', () => {
    const run = (f: string) => {
      try {
        execFileSync(process.execPath, ['tools/check-lockfile.mjs', f], { stdio: 'pipe' });
        return 0;
      } catch (e) {
        return (e as { status: number }).status;
      }
    };
    expect(run('test/fixtures/lockfiles/banned-pnpm-lock.yaml')).toBe(1);
    expect(run('test/fixtures/lockfiles/clean-pnpm-lock.yaml')).toBe(0);
  });

  it('the real lockfile is clean', () => {
    expect((findBanned as (t: string) => string[])(readFileSync('pnpm-lock.yaml', 'utf8'))).toEqual([]);
  });
});
