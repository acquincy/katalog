import path from "node:path";
import { io } from "next/cache";
import { applyMigrations, readMigrations } from "./migrations.mjs";

/**
 * The database. With DATABASE_URL set it is that Postgres (Neon, in production); without it,
 * a private Postgres that runs inside this process and keeps its files under .data/web, so
 * `pnpm dev` needs nothing installed. Only one process may use the local one at a time.
 * GATE: IDEA-WP-22-19
 */
export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

export type Database = {
  query: Query;
  /** Everything inside happens, or none of it does. */
  tx<T>(fn: (q: Query) => Promise<T>): Promise<T>;
};

const MIGRATIONS_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "db", "migrations");

async function openPostgres(connectionString: string): Promise<Database> {
  const [{ Pool }, { attachDatabasePool }] = await Promise.all([import("pg"), import("@vercel/functions")]);
  const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 10_000 });
  // an idle connection the server closed: the pool opens another, it must not end the process
  pool.on("error", (err) => console.error("database connection dropped", err.message));
  if (process.env.VERCEL) attachDatabasePool(pool);
  return {
    query: async <T>(sql: string, params?: unknown[]) => (await pool.query(sql, params)).rows as T[],
    async tx(fn) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query("BEGIN");
        const result = await fn(async <T>(sql: string, params?: unknown[]) => (await client.query(sql, params)).rows as T[]);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch((e: Error) => (broken = e));
        throw err;
      } finally {
        client.release(broken);
      }
    },
  };
}

/** Two processes writing to one local database would ruin it, so the second one is told to stop. */
async function claim(folder: string): Promise<void> {
  const fs = await import("node:fs/promises");
  await fs.mkdir(folder, { recursive: true });
  const file = `${folder}.lock`;
  const holder = Number(await fs.readFile(file, "utf8").catch(() => ""));
  if (holder && holder !== process.pid && isRunning(holder)) {
    throw new Error(`The local database is in use by another Katalog (process ${holder}). Stop that one, or set KATALOG_DATA_DIR to another folder.`);
  }
  await fs.writeFile(file, String(process.pid), "utf8");
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0); // asks, does not stop anything
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** A Postgres inside this process. No folder = in memory, for tests. */
export async function openLocal(folder?: string): Promise<Database> {
  // Kept out of the bundle: it is a development dependency and is never used on Vercel.
  const { PGlite } = (await import(/* turbopackIgnore: true */ "@electric-sql/pglite")) as typeof import("@electric-sql/pglite");
  if (folder) await claim(folder);
  const db = await PGlite.create(folder);
  await applyMigrations(async (sql) => ((await db.exec(sql)).at(-1)?.rows ?? []) as Record<string, unknown>[], await readMigrations(MIGRATIONS_DIR));
  return {
    query: async <T>(sql: string, params?: unknown[]) => (await db.query<T>(sql, params)).rows,
    tx: (fn) => db.transaction((tx) => fn(async <T>(sql: string, params?: unknown[]) => (await tx.query<T>(sql, params)).rows)),
  };
}

// On globalThis so dev hot-reloads share one connection.
const shared = globalThis as { __katalogDb?: Promise<Database> };

export function database(): Promise<Database> {
  shared.__katalogDb ??= open().catch((err) => {
    shared.__katalogDb = undefined; // try again on the next request
    throw err;
  });
  return shared.__katalogDb;
}

/** Tests hand in their own. */
export function setDatabase(db: Database): void {
  shared.__katalogDb = Promise.resolve(db);
}

async function open(): Promise<Database> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return openPostgres(url);
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set. Connect the Neon database to this Vercel project (docs/GO-LIVE.md).");
  const { DATA_DIR } = await import("../files");
  return openLocal(path.join(/*turbopackIgnore: true*/ DATA_DIR, "postgres"));
}

// io(): a page being prepared ahead of a visit stops here and reads when it is asked for.
export const query: Query = async (sql, params) => {
  await io();
  return (await database()).query(sql, params);
};

export async function tx<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  await io();
  return (await database()).tx(fn);
}

/** Postgres saying a value that must be unique is taken. */
export function isDuplicate(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "23505";
}
