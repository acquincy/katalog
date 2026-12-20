#!/usr/bin/env node
/**
 * Lockfile deny-list (KATALOG.md §13.6 rule 15, D-11): CI fails if the lockfile contains a package that
 * automates the consumer WhatsApp client. There is no "just for testing" exception.
 *
 *   node tools/check-lockfile.mjs [path/to/pnpm-lock.yaml]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const BANNED = [
  /^baileys$/,
  /^@whiskeysockets\/baileys$/,
  /^@adiwajshing\/baileys$/,
  /^whatsapp-web\.js$/,
  /^venom-bot$/,
  /^@wppconnect-team\/.+$/,
  /^@open-wa\/wa-automate$/,
];

/** Package names mentioned in a pnpm lockfile (v6-v9 formats: "/name@ver", "name@ver:", "'@scope/name@ver':"). */
export function packagesInLockfile(text) {
  const names = new Set();
  const re = /^\s{0,6}['"]?\/?((?:@[a-z0-9._~-]+\/)?[a-z0-9._~-]+)@[^\s'":]+['"]?:/gim;
  let m;
  while ((m = re.exec(text))) names.add(m[1].toLowerCase());
  // dependency maps: "  name: version" / "  '@scope/name': version"
  const dep = /^\s{4,}['"]?((?:@[a-z0-9._~-]+\/)?[a-z0-9._~-]+)['"]?:\s+['"]?[\^~]?\d/gim;
  while ((m = dep.exec(text))) names.add(m[1].toLowerCase());
  return names;
}

export function findBanned(text) {
  return [...packagesInLockfile(text)].filter((n) => BANNED.some((re) => re.test(n))).sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = process.argv[2] ?? 'pnpm-lock.yaml';
  const banned = findBanned(readFileSync(file, 'utf8'));
  if (banned.length) {
    console.error(`Lockfile ${file} contains banned packages (§13.6 rule 15, D-11): ${banned.join(', ')}`);
    process.exit(1);
  }
  console.log(`Lockfile ${file}: no banned WhatsApp-automation packages.`);
}
