/**
 * apps/web entrypoint (KATALOG.md §13.2). `pnpm start:web` / `pnpm dev`.
 * Refuses to start on invalid configuration (§13.5).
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
import { buildApp } from './app.js';

export { buildApp, type AppDeps } from './app.js';

export interface StartedWeb {
  close(): Promise<void>;
  url: string;
}

/** Start the web process. `shared` lets tools/dev.ts run web + worker in one process (no-Docker dev). */
export async function startWeb(config: Config, shared?: { dbh: DbHandle; queues: QueueSystem }): Promise<StartedWeb> {
  const logger = createLogger({ level: config.LOG_LEVEL, service: 'web', pretty: config.APP_ENV === 'dev' && process.stdout.isTTY });
  const dbh = shared?.dbh ?? (await createDbFromUrl(config.DATABASE_URL));
  const queues = shared?.queues ?? createQueuesFromUrl(config.REDIS_URL);
  const app = await buildApp({ config, db: dbh.db, queues, logger, clock: systemClock });
  const url = await app.listen({ port: config.PORT, host: '0.0.0.0' });
  return {
    url,
    async close() {
      await app.close();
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
  const web = await startWeb(config);
  const stop = async () => {
    await web.close();
    process.exit(0);
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  void main();
}
