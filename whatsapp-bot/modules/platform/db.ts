/**
 * Database access - KATALOG.md §13.1 (Kysely + PostgreSQL 16+), §7.1, §7.2 (RLS), §13.6 rules 6 and 8.
 *
 * Two backends behind one Kysely<Database>:
 *  - `createPgDb(url)`     real PostgreSQL via `pg` (dev with docker-compose, staging, prod)
 *  - `createPgliteDb()`    in-process PostgreSQL (PGlite) for tests and Docker-less dev
 *
 * PGlite has exactly one connection. The dialect below serialises connection use, so a transaction
 * holds the database until it ends. Code that opens a second connection while holding a transaction
 * (using `db` instead of `tx` inside `db.transaction()`) would deadlock on PGlite - it fails fast with
 * a clear error instead (and it is a bug on real Postgres too: the work would escape the transaction).
 */
import { Kysely, PostgresDialect, sql, type Transaction } from 'kysely';
import pg from 'pg';
import type { PGlite } from '@electric-sql/pglite';
import type { Database } from './db-types.js';

export type Db = Kysely<Database>;
export type Tx = Transaction<Database>;
/** Either the root handle or a transaction - repository functions accept this. */
export type DbExecutor = Kysely<Database>;

const INT8_OID = 20;

/** bigint -> number, refusing values outside the safe-integer range (money is kobo, §13.6 rule 1). */
export function parseInt8Safe(v: string): number {
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error(`bigint value ${v} exceeds Number.MAX_SAFE_INTEGER`);
  return n;
}

/** jsonb columns are written as JSON text (see db-types.ts). */
export const toJsonb = (v: unknown): string => JSON.stringify(v);

export interface PgDbOptions {
  /** Pool size per process. */
  max?: number;
  statementTimeoutMs?: number;
}

export function createPgDb(databaseUrl: string, opts: PgDbOptions = {}): Db {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: opts.max ?? 10,
    statement_timeout: opts.statementTimeoutMs ?? 15_000,
    types: {
      getTypeParser: ((oid: number, format?: 'text' | 'binary') =>
        oid === INT8_OID ? parseInt8Safe : pg.types.getTypeParser(oid, format ?? 'text')) as typeof pg.types.getTypeParser,
    },
  });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}

// ---------------------------------------------------------------------------------------------
// PGlite
// ---------------------------------------------------------------------------------------------

interface PgLikeResult {
  command: string;
  rowCount: number;
  rows: unknown[];
}

function commandOf(sqlText: string): string {
  const m = /^\s*(?:--[^\n]*\n\s*)*(\w+)/.exec(sqlText);
  return (m?.[1] ?? '').toUpperCase();
}

/**
 * Minimal pg.Pool look-alike over a single PGlite instance, enough for Kysely's PostgresDriver.
 * Connections are handed out one at a time (FIFO).
 */
class PglitePool {
  readonly options = {};
  #queue: Promise<void> = Promise.resolve();
  constructor(
    private readonly pglite: PGlite,
    private readonly acquireTimeoutMs: number,
  ) {}

  async connect() {
    let releaseFn!: () => void;
    const prev = this.#queue;
    this.#queue = new Promise<void>((r) => (releaseFn = r));
    let timer: NodeJS.Timeout | undefined;
    await Promise.race([
      prev,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                `PGlite connection busy for ${this.acquireTimeoutMs}ms - is code using \`db\` inside a transaction instead of \`tx\`?`,
              ),
            ),
          this.acquireTimeoutMs,
        );
      }),
    ]).finally(() => clearTimeout(timer));
    let released = false;
    const pglite = this.pglite;
    return {
      async query(text: string, params?: readonly unknown[]): Promise<PgLikeResult> {
        if (!params || params.length === 0) {
          // Simple protocol: allows multi-statement scripts (migrations).
          const results = await pglite.exec(text);
          const last = results[results.length - 1];
          const command = (last as { command?: string } | undefined)?.command ?? commandOf(text);
          return { command, rowCount: last?.affectedRows ?? 0, rows: last?.rows ?? [] };
        }
        const r = await pglite.query(text, params as unknown[]);
        const command = (r as { command?: string }).command ?? commandOf(text);
        return { command, rowCount: r.affectedRows ?? 0, rows: r.rows };
      },
      release() {
        if (!released) {
          released = true;
          releaseFn();
        }
      },
    };
  }

  async end(): Promise<void> {
    /* lifecycle of the PGlite instance is owned by createPgliteDb's caller */
  }
}

export interface PgliteDbOptions {
  /** A data dir dump (from `pglite.dumpDataDir()`) to start from - used by the test template cache. */
  loadDataDir?: Blob | File;
  /** Persist to disk (e.g. './.pglite') instead of memory. */
  dataDir?: string;
  acquireTimeoutMs?: number;
}

export interface PgliteHandle {
  db: Db;
  pglite: PGlite;
  close(): Promise<void>;
}

/** Boot an in-process Postgres with the extensions the §7.2 DDL needs (citext, pg_trgm). */
export async function createPglite(opts: PgliteDbOptions = {}): Promise<PGlite> {
  const [{ PGlite }, { citext }, { pg_trgm }] = await Promise.all([
    import('@electric-sql/pglite'),
    import('@electric-sql/pglite/contrib/citext'),
    import('@electric-sql/pglite/contrib/pg_trgm'),
  ]);
  return PGlite.create({
    ...(opts.dataDir ? { dataDir: opts.dataDir } : {}),
    ...(opts.loadDataDir ? { loadDataDir: opts.loadDataDir } : {}),
    extensions: { citext, pg_trgm },
    parsers: { [INT8_OID]: (v: string) => parseInt8Safe(v) },
  });
}

export function kyselyForPglite(pglite: PGlite, acquireTimeoutMs = 10_000): Db {
  const pool = new PglitePool(pglite, acquireTimeoutMs);
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool: pool as unknown as pg.Pool }) });
}

export async function createPgliteDb(opts: PgliteDbOptions = {}): Promise<PgliteHandle> {
  const pglite = await createPglite(opts);
  const db = kyselyForPglite(pglite, opts.acquireTimeoutMs);
  return {
    db,
    pglite,
    async close() {
      await db.destroy();
      if (!pglite.closed) await pglite.close();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/**
 * Set the RLS tenant for the current transaction: `SET LOCAL app.shop_id` (§7.2 row-level security).
 * Call at the start of each tenant transaction once the router has resolved the shop.
 */
export async function setShopScope(tx: Tx, shopId: string): Promise<void> {
  await sql`select set_config('app.shop_id', ${shopId}, true)`.execute(tx);
}

/**
 * Transaction-scoped advisory lock on an arbitrary key (§13.6 rule 6: one conversation, one message at
 * a time). Works before any row exists. Released automatically at commit/rollback.
 */
export async function advisoryXactLock(tx: Tx, key: string): Promise<void> {
  await sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`.execute(tx);
}

/** Database time - expiry/TTL logic must use this, not the worker clock (§13.6 rule 10). */
export async function dbNow(db: DbExecutor): Promise<Date> {
  const r = await sql<{ now: Date }>`select now() as now`.execute(db);
  return r.rows[0]!.now;
}

export async function pingDb(db: DbExecutor): Promise<boolean> {
  try {
    await sql`select 1`.execute(db);
    return true;
  } catch {
    return false;
  }
}
