/** Dependencies every worker handler and sweeper receives (wiring only, §13.3 rule 5). */
import type { Clock, Config, Db, Logger, QueueSystem } from '@katalog/platform';

export interface WorkerDeps {
  config: Config;
  db: Db;
  queues: QueueSystem;
  logger: Logger;
  clock: Clock;
}

/** A handler module registers its queue consumer(s). */
export type RegisterHandler = (deps: WorkerDeps) => void;
