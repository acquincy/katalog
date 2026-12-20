/**
 * PGlite snapshot cache for tests.
 *
 * Booting a fresh PGlite runs initdb (~10 s on a laptop); restoring a dumped data dir takes ~1 s. The
 * vitest global setup builds two snapshots once per change of the migrations:
 *   base      - empty cluster with nothing applied (to test the migrator itself)
 *   migrated  - every db/migrations/*.sql applied by the real migrator
 * Every test database starts from a snapshot, so tests are isolated and fast.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPglite, kyselyForPglite, migrate, readMigrations } from '@katalog/platform';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CACHE_DIR = join(ROOT, 'node_modules', '.cache', 'katalog-pglite');

function pgliteVersion(): string {
  // Not exported via the package's exports map, so read it from disk.
  const pkg = JSON.parse(readFileSync(join(ROOT, 'node_modules', '@electric-sql', 'pglite', 'package.json'), 'utf8')) as { version: string };
  return pkg.version;
}

export async function templatePaths(): Promise<{ base: string; migrated: string }> {
  const files = await readMigrations();
  const v = pgliteVersion();
  const key = createHash('sha256')
    .update(v)
    .update(files.map((f) => `${f.version}:${f.checksum}`).join('\n'))
    .digest('hex')
    .slice(0, 16);
  return { base: join(CACHE_DIR, `base-${v}.tar`), migrated: join(CACHE_DIR, `migrated-${key}.tar`) };
}

async function writeAtomic(path: string, blob: Blob): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, Buffer.from(await blob.arrayBuffer()));
  await rename(tmp, path);
}

async function readBlob(path: string): Promise<Blob> {
  return new Blob([await readFile(path)]);
}

/** Build any missing snapshot. Safe to call repeatedly. */
export async function buildPgliteTemplates(): Promise<{ base: string; migrated: string }> {
  await mkdir(CACHE_DIR, { recursive: true });
  const paths = await templatePaths();
  if (!existsSync(paths.base)) {
    const pg = await createPglite();
    await writeAtomic(paths.base, await pg.dumpDataDir('none'));
    await pg.close();
  }
  if (!existsSync(paths.migrated)) {
    const pg = await createPglite({ loadDataDir: await readBlob(paths.base) });
    const db = kyselyForPglite(pg);
    await migrate(db);
    await writeAtomic(paths.migrated, await pg.dumpDataDir('none'));
    await db.destroy();
    await pg.close();
  }
  return paths;
}

export async function loadTemplate(kind: 'base' | 'migrated'): Promise<Blob> {
  const paths = await buildPgliteTemplates();
  return readBlob(paths[kind]);
}
