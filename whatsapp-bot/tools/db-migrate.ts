/**
 * `pnpm db:migrate` - apply forward-only migrations (KATALOG.md §13.4 step 1, §13.8).
 * Needs only DATABASE_URL (postgres://... or, in dev, pglite://<dir>).
 */
import { createDbFromUrl, createLogger, loadDotenv, migrate } from '@katalog/platform';

loadDotenv();
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required (see .env.example)');
  process.exit(1);
}
const logger = createLogger({ level: 'info', service: 'db-migrate' });
const dbh = await createDbFromUrl(url);
try {
  const r = await migrate(dbh.db, { logger });
  logger.info({ evt: 'db.migrate.done', applied: r.applied, alreadyApplied: r.alreadyApplied.length });
} catch (err) {
  logger.error({ evt: 'db.migrate.failed', err });
  process.exitCode = 1;
} finally {
  await dbh.close();
}
