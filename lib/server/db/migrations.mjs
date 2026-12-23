import { promises as fs } from "node:fs";
import path from "node:path";

/** Shared by `pnpm db:migrate` (tools/migrate.mjs) and the local database (client.ts). GATE: IDEA-WP-22-19 */

/** @param {string} dir */
export async function readMigrations(dir) {
  const names = (await fs.readdir(dir)).filter((n) => /^\d{4}_\w+\.sql$/.test(n)).sort();
  return Promise.all(names.map(async (name) => ({ name, sql: await fs.readFile(path.join(dir, name), "utf8") })));
}

/**
 * `run` executes plain SQL with no parameters and returns its rows. Everything happens in one
 * transaction behind one lock, so two deploys at once cannot both apply a file.
 * @param {(sql: string) => Promise<Record<string, unknown>[]>} run
 * @param {{ name: string, sql: string }[]} migrations
 */
export async function applyMigrations(run, migrations) {
  const applied = [];
  await run("BEGIN");
  try {
    await run("SELECT pg_advisory_xact_lock(4821001)");
    await run("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const done = new Set((await run("SELECT name FROM schema_migrations")).map((r) => r.name));
    for (const { name, sql } of migrations) {
      if (done.has(name)) continue;
      await run(sql);
      await run(`INSERT INTO schema_migrations (name) VALUES ('${name}')`); // the name matched /^\d{4}_\w+\.sql$/
      applied.push(name);
    }
    await run("COMMIT");
  } catch (err) {
    await run("ROLLBACK").catch(() => {});
    throw err;
  }
  return applied;
}
