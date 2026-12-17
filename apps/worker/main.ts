/**
 * apps/worker entrypoint - BullMQ consumers (KATALOG.md §13.2). `pnpm start:worker`.
 * Drains gracefully on SIGTERM: finish current job, stop taking new ones, 30 s grace (§13.8).
 */
import { pathToFileURL } from 'node:url';
import {
  ConfigError,
  InMemoryQueueSystem,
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
import type { WorkerDeps } from './deps.js';
import { registerHandlers } from './handlers/index.js';

export { registerHandlers } from './handlers/index.js';
export type { WorkerDeps } from './deps.js';

export async function startWorker(config: Config, shared?: { dbh: DbHandle; queues: QueueSystem }): Promise<{ close(): Promise<void> }> {
  const logger = createLogger({ level: config.LOG_LEVEL, service: 'worker', pretty: config.APP_ENV === 'dev' && process.stdout.isTTY });
  const dbh = shared?.dbh ?? (await createDbFromUrl(config.DATABASE_URL));
  const queues = shared?.queues ?? createQueuesFromUrl(config.REDIS_URL);
  const deps: WorkerDeps = { config, db: dbh.db, queues, logger, clock: systemClock };
  registerHandlers(deps);

  // memory:// queue (single-process dev): poll for due jobs.
  let poller: NodeJS.Timeout | undefined;
  if (queues instanceof InMemoryQueueSystem) {
    let busy = false;
    poller = setInterval(() => {
      if (busy) return;
      busy = true;
      queues
        .runDue()
        .catch((err: unknown) => logger.error({ evt: 'worker.memory_queue.error', err }))
        .finally(() => (busy = false));
    }, 100);
  }
  logger.info({ evt: 'worker.started' });
  return {
    async close() {
      if (poller) clearInterval(poller);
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
  const w = await startWorker(config);
  const stop = async () => {
    await w.close();
    process.exit(0);
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  void main();
}
