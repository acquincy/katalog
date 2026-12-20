/**
 * `pnpm dev` - web on :3000, worker and scheduler (KATALOG.md §13.4 step 1).
 *
 * - With Docker (DATABASE_URL=postgres://..., REDIS_URL=redis://...): three child processes, each in
 *   `tsx watch`, like production's three process types (§13.2).
 * - Without Docker (DATABASE_URL=pglite://.data/pglite and/or REDIS_URL=memory://): all three run in
 *   THIS process sharing one PGlite database and one in-memory queue (PGlite and the in-memory queue
 *   cannot be shared across processes). Migrations are applied on start. No file watching in this mode.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  ConfigError,
  createDbFromUrl,
  createLogger,
  createQueuesFromUrl,
  isSingleProcessDev,
  loadConfig,
  loadDotenv,
  migrate,
  type Config,
} from '@katalog/platform';

loadDotenv();
let config: Config;
try {
  config = loadConfig();
} catch (e) {
  if (e instanceof ConfigError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}

if (isSingleProcessDev(config)) {
  const logger = createLogger({ level: config.LOG_LEVEL, service: 'dev' });
  const dbh = await createDbFromUrl(config.DATABASE_URL);
  await migrate(dbh.db, { logger });
  const queues = createQueuesFromUrl(config.REDIS_URL);
  const shared = { dbh, queues };
  const [{ startWeb }, { startWorker }, { startScheduler }] = await Promise.all([
    import('../apps/web/main.js'),
    import('../apps/worker/main.js'),
    import('../apps/worker/scheduler.js'),
  ]);
  const web = await startWeb(config, shared);
  const worker = await startWorker(config, shared);
  const scheduler = await startScheduler(config, shared);
  logger.info({ evt: 'dev.single_process.started', url: web.url });
  const stop = async () => {
    await scheduler.close();
    await worker.close();
    await web.close();
    await queues.close();
    await dbh.close();
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} else {
  const require = createRequire(import.meta.url);
  const tsxCli = require.resolve('tsx/cli');
  const entries = { web: 'apps/web/main.ts', worker: 'apps/worker/main.ts', scheduler: 'apps/worker/scheduler.ts' };
  const children: ChildProcess[] = Object.entries(entries).map(([name, file]) => {
    const child = spawn(process.execPath, [tsxCli, 'watch', file], { stdio: 'inherit', env: process.env });
    child.on('exit', (code) => console.log(`[dev] ${name} exited with code ${code}`));
    return child;
  });
  const stop = () => {
    for (const c of children) c.kill('SIGTERM');
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
