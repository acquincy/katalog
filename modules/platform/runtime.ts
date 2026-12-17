/**
 * Process wiring helpers shared by apps/web, apps/worker and tools/* (KATALOG.md §13.2: one codebase,
 * three process types, same config, same Postgres and Redis).
 */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { config as dotenvConfig } from 'dotenv';
import type { Clock } from './clock.js';
import { systemClock } from './clock.js';
import type { Config } from './config.js';
import { createPgDb, createPgliteDb, type Db } from './db.js';
import { InMemoryQueueSystem, type QueueSystem } from './queue.js';
import { BullMqQueueSystem } from './queue-bullmq.js';

/** Load .env.local then .env (first wins), as in §13.4 step 1 (`cp .env.example .env.local`). */
export function loadDotenv(cwd: string = process.cwd()): void {
  for (const f of ['.env.local', '.env']) {
    const p = resolve(cwd, f);
    if (existsSync(p)) dotenvConfig({ path: p, quiet: true });
  }
}

export const isSingleProcessDev = (c: Pick<Config, 'DATABASE_URL' | 'REDIS_URL'>): boolean =>
  c.DATABASE_URL.startsWith('pglite://') || c.REDIS_URL.startsWith('memory://');

export interface DbHandle {
  db: Db;
  close(): Promise<void>;
}

/** postgres:// -> pg pool; pglite://<dir> -> on-disk PGlite (dev only, one process). */
export async function createDbFromUrl(url: string): Promise<DbHandle> {
  if (url.startsWith('pglite://')) {
    const dir = url.slice('pglite://'.length) || '.data/pglite';
    if (dir !== 'memory') await mkdir(dir, { recursive: true });
    const h = await createPgliteDb(dir === 'memory' ? {} : { dataDir: dir });
    return { db: h.db, close: () => h.close() };
  }
  const db = createPgDb(url);
  return { db, close: () => db.destroy() };
}

/** redis:// -> BullMQ; memory:// -> in-memory queue (dev only, one process; call runDue on a timer). */
export function createQueuesFromUrl(url: string, clock: Clock = systemClock): QueueSystem {
  if (url.startsWith('memory://')) return new InMemoryQueueSystem(clock, Math.random);
  return new BullMqQueueSystem({ redisUrl: url });
}
