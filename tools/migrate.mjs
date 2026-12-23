// Brings the database in DATABASE_URL up to date: runs each file in db/migrations once, in
// order. A production deploy on Vercel runs it before the build (the "vercel-build" script).
// GATE: IDEA-WP-22-19
import path from "node:path";
import { applyMigrations, readMigrations } from "../lib/server/db/migrations.mjs";

async function main() {
  // A preview deploy must not change the live database's tables.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    console.log(`Migrations skipped on a ${process.env.VERCEL_ENV} deploy.`);
    return;
  }
  // The direct address when there is one: a pooler is meant for short app queries.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Connect the Neon database to this project first (docs/GO-LIVE.md).");
    process.exit(1);
  }
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const applied = await applyMigrations(
      async (sql) => (await client.query(sql)).rows ?? [],
      await readMigrations(path.join(import.meta.dirname, "..", "db", "migrations")),
    );
    console.log(applied.length ? `Applied ${applied.join(", ")}` : "Database is up to date.");
  } finally {
    await client.end();
  }
}

await main();
