/**
 * apps/worker scheduler entrypoint - one instance (KATALOG.md §13.2). `pnpm start:scheduler`.
 */
import { pathToFileURL } from 'node:url';
import {
  ConfigError,
  createDbFromUrl,
  createLogger,
  createQueuesFromUrl,
  loadConfig,
  loadDotenv,
  systemClock,
  type Config,
  type DbHandle,
  type QueueSystem,
} from '@katalog/platform';
import { startSweepers, SWEEPERS } from './sweepers.js';

export async function startScheduler(config: Config, shared?: { dbh: DbHandle; queues: QueueSystem }): Promise<{ close(): Promise<void> }> {
  const logger = createLogger({ level: config.LOG_LEVEL, service: 'scheduler', pretty: config.APP_ENV === 'dev' && process.stdout.isTTY });
  const dbh = shared?.dbh ?? (await createDbFromUrl(config.DATABASE_URL));
  const queues = shared?.queues ?? createQueuesFromUrl(config.REDIS_URL);
  const handle = startSweepers({ config, db: dbh.db, queues, logger, clock: systemClock });
  logger.info({ evt: 'scheduler.started', sweepers: SWEEPERS.map((s) => `${s.name}@${s.everyMs}ms(${s.owner})`) });
  return {
    async close() {
      handle.stop();
      if (!shared) {
        await queues.close();
        await dbh.close();
      }
    },
  };
}

async function main(): Promise<void> {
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
  const s = await startScheduler(config);
  const stop = async () => {
    await s.close();
    process.exit(0);
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  void main();
}
