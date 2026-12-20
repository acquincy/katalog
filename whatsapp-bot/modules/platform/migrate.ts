/**
 * Forward-only SQL migration runner - KATALOG.md §6.5 (db/migrations), §13.8 (forward-only, expand/contract).
 *
 * - Files: db/migrations/NNNN_name.sql, applied in lexical order, each in its own transaction.
 * - Bookkeeping: schema_migrations(version, checksum, applied_at).
 * - Forward-only: an applied file whose content changed is an error (add a new migration instead).
 *   A version present in the database but missing on disk is allowed (rollback = redeploy of the
 *   previous image, §13.8) and only logged.
 * - Concurrency: a session advisory lock serialises migrators (pre-deploy job + a dev running it).
 */
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'kysely';
import type { Db } from './db.js';
import type { Logger } from './logger.js';

export const DEFAULT_MIGRATIONS_DIR = fileURLToPath(new URL('../../db/migrations/', import.meta.url));
const FILE_RE = /^(\d{4})_[a-z0-9_]+\.sql$/;
const MIGRATION_LOCK_KEY = 7_323_829_001; // arbitrary constant: "katalog migrate"

export interface MigrationFile {
  version: string; // file stem, e.g. 0001_init
  sql: string;
  checksum: string;
}

export class MigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationError';
  }
}

/** sha256 over LF-normalised content, so a Windows CRLF checkout has the same checksum. */
export const checksumOf = (content: string): string =>
  createHash('sha256').update(content.replace(/\r\n/g, '\n')).digest('hex');

export async function readMigrations(dir: string = DEFAULT_MIGRATIONS_DIR): Promise<MigrationFile[]> {
  const names = (await readdir(dir)).filter((n) => n.endsWith('.sql')).sort();
  const seen = new Set<string>();
  const out: MigrationFile[] = [];
  for (const name of names) {
    const m = FILE_RE.exec(name);
    if (!m) throw new MigrationError(`bad migration file name "${name}" - expected NNNN_snake_case.sql`);
    if (seen.has(m[1]!)) throw new MigrationError(`duplicate migration number ${m[1]} ("${name}")`);
    seen.add(m[1]!);
    const content = await readFile(join(dir, name), 'utf8');
    out.push({ version: name.replace(/\.sql$/, ''), sql: content, checksum: checksumOf(content) });
  }
  return out;
}

export interface MigrateResult {
  applied: string[];
  alreadyApplied: string[];
  unknownInDb: string[];
}

export async function migrate(db: Db, opts: { dir?: string; logger?: Logger; files?: MigrationFile[] } = {}): Promise<MigrateResult> {
  const files = opts.files ?? (await readMigrations(opts.dir));
  const log = opts.logger;

  return db.connection().execute(async (conn) => {
    await sql`select pg_advisory_lock(${MIGRATION_LOCK_KEY})`.execute(conn);
    try {
      await sql`
        create table if not exists schema_migrations (
          version    text primary key,
          checksum   text not null,
          applied_at timestamptz not null default now()
        )`.execute(conn);

      const rows = await conn.selectFrom('schema_migrations').select(['version', 'checksum']).execute();
      const applied = new Map(rows.map((r) => [r.version, r.checksum]));
      const result: MigrateResult = { applied: [], alreadyApplied: [], unknownInDb: [] };

      for (const f of files) {
        const prior = applied.get(f.version);
        if (prior !== undefined) {
          if (prior !== f.checksum) {
            throw new MigrationError(
              `migration ${f.version} was changed after it was applied (forward-only, §13.8). ` +
                `Revert the edit and add a new migration instead.`,
            );
          }
          result.alreadyApplied.push(f.version);
          continue;
        }
        const started = Date.now();
        await conn.transaction().execute(async (trx) => {
          await sql.raw(f.sql).execute(trx);
          await trx.insertInto('schema_migrations').values({ version: f.version, checksum: f.checksum }).execute();
        });
        log?.info({ evt: 'db.migration.applied', version: f.version, ms: Date.now() - started });
        result.applied.push(f.version);
      }

      const onDisk = new Set(files.map((f) => f.version));
      result.unknownInDb = [...applied.keys()].filter((v) => !onDisk.has(v));
      if (result.unknownInDb.length) {
        log?.warn({ evt: 'db.migration.unknown_in_db', versions: result.unknownInDb }, 'database is ahead of this code');
      }
      return result;
    } finally {
      await sql`select pg_advisory_unlock(${MIGRATION_LOCK_KEY})`.execute(conn);
    }
  });
}
