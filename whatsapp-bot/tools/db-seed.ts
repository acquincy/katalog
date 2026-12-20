/**
 * `pnpm db:seed` - dev seed: Amaka Styles (AMK, P1..P12), Mama Tobi's Kitchen (MTK), Tunde, Chioma
 * (KATALOG.md §13.4 step 6). Refuses to run when APP_ENV=prod.
 */
import { createDbFromUrl, createLogger, loadDotenv, TEST_ENV } from '@katalog/platform';
import { seed } from '../db/seed/seed.js';

loadDotenv();
if (process.env.APP_ENV === 'prod') {
  console.error('db:seed refuses to run with APP_ENV=prod');
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required (see .env.example)');
  process.exit(1);
}
const logger = createLogger({ level: 'info', service: 'db-seed' });
const dbh = await createDbFromUrl(url);
try {
  const r = await seed(dbh.db, { phoneNumberId: process.env.WA_PHONE_NUMBER_ID ?? TEST_ENV.WA_PHONE_NUMBER_ID! });
  logger.info({ evt: 'db.seed.done', shops: Object.keys(r.shops), customers: Object.keys(r.customers).length });
} catch (err) {
  logger.error({ evt: 'db.seed.failed', err });
  process.exitCode = 1;
} finally {
  await dbh.close();
}
