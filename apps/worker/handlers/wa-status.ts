/**
 * Queue `wa-status` (KATALOG.md §6.8.1 step 17 "wa-status jobs -> forward-only update of status_rank",
 * §6.9 "Status callbacks", §5.1 F31). Wiring only; the merge lives in @katalog/wa. Owner: WP-02.
 *
 * A status can arrive before the sender stored the wamid (§6.9): 'orphan' -> throw so the job retries
 * with backoff; on the last attempt it is logged as an orphan instead of dead-lettered.
 */
import { QUEUES, retryPolicyFor } from '@katalog/platform';
import { applyStatusUpdate, fromStatusJob, type StatusJobData } from '@katalog/wa';
import type { RegisterHandler } from '../deps.js';

export class OrphanStatusError extends Error {
  constructor(waMessageId: string) {
    super(`no outbound_messages row with wa_message_id ${waMessageId} yet`);
    this.name = 'OrphanStatusError';
  }
}

export const registerWaStatus: RegisterHandler = ({ db, queues, logger }) => {
  const attempts = retryPolicyFor(QUEUES.waStatus).attempts;
  queues.process<StatusJobData>(
    QUEUES.waStatus,
    async (job) => {
      if (typeof job.data?.waMessageId !== 'string' || typeof job.data.status !== 'string') throw new Error(`wa-status job ${job.id}: invalid payload`);
      const s = fromStatusJob(job.data);
      const outcome = await applyStatusUpdate(db, s);
      if (outcome !== 'orphan') {
        logger.debug({ evt: 'wa.status.merged', waMessageId: s.waMessageId, status: s.status, outcome });
        return;
      }
      if (job.attemptsMade + 1 >= attempts) {
        logger.warn({ evt: 'wa.status.orphan', waMessageId: s.waMessageId, status: s.status, errorCode: s.errors?.[0]?.code });
        return;
      }
      throw new OrphanStatusError(s.waMessageId);
    },
    { concurrency: 8 },
  );
};
