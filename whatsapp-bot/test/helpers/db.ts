/**
 * createTestDb() - an isolated in-process Postgres (PGlite) with every migration applied, optionally
 * seeded with the §13.4 personas. No Docker needed. Close it in afterAll/afterEach.
 */
import { createPgliteDb, TEST_ENV, type Db } from '@katalog/platform';
import type { PGlite } from '@electric-sql/pglite';
import { seed, type SeedResult } from '../../db/seed/seed.js';
import { loadTemplate } from './pglite-template.js';

export interface TestDb {
  db: Db;
  pglite: PGlite;
  /** Present when created with { seed: true }. */
  seeded?: SeedResult;
  close(): Promise<void>;
}

export interface CreateTestDbOptions {
  /** Apply the §13.4 dev seed (Amaka Styles AMK P1..P12, Mama Tobi's Kitchen, Tunde, Chioma). */
  seed?: boolean;
  /** false = an empty cluster with no migrations applied (to test the migrator). Default true. */
  migrated?: boolean;
}

export async function createTestDb(opts: CreateTestDbOptions = {}): Promise<TestDb> {
  const h = await createPgliteDb({ loadDataDir: await loadTemplate(opts.migrated === false ? 'base' : 'migrated') });
  const t: TestDb = { db: h.db, pglite: h.pglite, close: () => h.close() };
  if (opts.seed) {
    if (opts.migrated === false) throw new Error('cannot seed an unmigrated database');
    t.seeded = await seed(h.db, { phoneNumberId: TEST_ENV.WA_PHONE_NUMBER_ID! });
  }
  return t;
}
