/**
 * Queue `inbound` (KATALOG.md §13.2, §6.9): per-conversation lock -> router -> handlers. Wiring only
 * (§13.3 rule 5): the work is `@katalog/conversation` (WP-04). Job data = WP-02's `InboundJobData`
 * `{ id (inbound_messages.id), waMessageId, traceId }`, jobId = wa_message_id.
 *
 * Retries: 5 attempts, exp 1 s -> 60 s (§6.9); on the last failure the conversation module marks the row
 * `dead` and sends the best-effort "Something went wrong on our side" before the job dead-letters.
 */
import { QUEUES, retryPolicyFor } from '@katalog/platform';
import { configureConversation, handleInboundJob, type ConversationDeps } from '@katalog/conversation';
import type { RegisterHandler, WorkerDeps } from '../deps.js';

export interface InboundJob {
  /** inbound_messages.id */
  id: string;
  waMessageId?: string;
  traceId?: string;
}

export function registerInboundWith(deps: WorkerDeps, extra: Pick<ConversationDeps, 'releaseDeferred'> = {}): void {
  const { config, db, queues, logger, clock } = deps;
  configureConversation({ db, queues, logger, clock, config, ...extra });
  const maxAttempts = retryPolicyFor(QUEUES.inbound).attempts;
  queues.process<InboundJob>(
    QUEUES.inbound,
    async (job) => {
      const r = await handleInboundJob(job.data, { attemptsMade: job.attemptsMade, maxAttempts });
      logger.debug({ evt: 'worker.inbound.done', jobId: job.id, outcome: r.outcome });
    },
    { concurrency: 8 },
  );
}

/** Standalone registration without deferred release. Production uses `registerHandlers` (handlers/index.ts),
 * which passes the process notifier's `releaseDeferred` (spec-auditor wiring fix, week 1). */
export const registerInbound: RegisterHandler = (deps) => registerInboundWith(deps);
