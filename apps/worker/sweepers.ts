/**
 * Sweepers (cron in the scheduler process) - KATALOG.md §6.9 table (wins on any difference, §13.2)
 * plus the §13.2 daily jobs. Placeholders until the owning work package implements them.
 * Expiry/TTL logic must use database now() inside the transaction (§13.6 rule 10).
 */
import { relayOutboxOnce } from '@katalog/platform';
import { requeueUnprocessed } from '@katalog/wa';
import type { WorkerDeps } from './deps.js';

export interface SweeperDef {
  name: string;
  everyMs: number;
  /** Work package that implements it. */
  owner: string;
  /** What it does (spec wording). */
  does: string;
  run(deps: WorkerDeps): Promise<void>;
}

const SEC = 1_000;
const MIN = 60 * SEC;
const DAY = 24 * 60 * MIN;

const todo =
  (name: string, owner: string) =>
  async ({ logger }: WorkerDeps): Promise<void> => {
    logger.debug({ evt: 'sweeper.not_implemented', sweeper: name, owner });
  };

export const SWEEPERS: readonly SweeperDef[] = [
  { name: 'requeue-unprocessed', everyMs: MIN, owner: 'WP-02', does: "inbound_messages with status='received' and received_at < now()-2min", run: async (d) => void (await requeueUnprocessed(d)) },
  { name: 'expire-reservations', everyMs: 30 * SEC, owner: 'WP-10', does: 'expire inventory_reservations past TTL (§7.5)', run: todo('expire-reservations', 'WP-10') },
  { name: 'expire-orders', everyMs: MIN, owner: 'WP-10', does: 'pending_confirmation / awaiting_payment past deadline -> expired', run: todo('expire-orders', 'WP-10') },
  { name: 'expiring-reminders', everyMs: 5 * MIN, owner: 'WP-18', does: 'seller reminder at T-30 min before the confirmation deadline, once', run: todo('expiring-reminders', 'WP-18') },
  { name: 'refresh-wa-media', everyMs: DAY, owner: 'WP-08', does: 're-upload media IDs expiring within 24h, active products only', run: todo('refresh-wa-media', 'WP-08') },
  { name: 'reconcile-payments', everyMs: 10 * MIN, owner: 'WP-15', does: 'poll the provider for active virtual_accounts with no payment', run: todo('reconcile-payments', 'WP-15') },
  // §6.9 outbox publisher: not a §6.9 sweeper row, scheduled here so exactly one instance polls. GATE: IDEA-WP-02-6
  { name: 'outbox-relay', everyMs: SEC, owner: 'WP-02', does: 'publish unpublished events rows to the outbox-relay queue (§6.9 Outbox)', run: async (d) => void (await relayOutboxOnce(d)) },
  // §13.2 daily jobs
  { name: 'weekly-summary-fanout', everyMs: DAY, owner: 'WP-18', does: 'weekly-summary fan-out (§13.2)', run: todo('weekly-summary-fanout', 'WP-18') },
  { name: 'template-status-sync', everyMs: DAY, owner: 'WP-16', does: 'template status sync (§13.2, §13.8)', run: todo('template-status-sync', 'WP-16') },
  { name: 'cost-report', everyMs: DAY, owner: 'WP-17', does: 'cost report (§13.2, D-21)', run: todo('cost-report', 'WP-17') },
];

export interface SchedulerHandle {
  stop(): void;
  /** Run every sweeper once now (tests, `pnpm` one-off). */
  tickAll(): Promise<void>;
}

/** Start interval timers; a sweeper never overlaps itself (a slow run skips the next tick). */
export function startSweepers(deps: WorkerDeps, sweepers: readonly SweeperDef[] = SWEEPERS): SchedulerHandle {
  const running = new Set<string>();
  const runOne = async (s: SweeperDef) => {
    if (running.has(s.name)) return;
    running.add(s.name);
    const started = Date.now();
    try {
      await s.run(deps);
    } catch (err) {
      deps.logger.error({ evt: 'sweeper.failed', sweeper: s.name, err });
    } finally {
      running.delete(s.name);
      deps.logger.trace({ evt: 'sweeper.ran', sweeper: s.name, ms: Date.now() - started });
    }
  };
  const timers = sweepers.map((s) => setInterval(() => void runOne(s), s.everyMs));
  return {
    stop: () => timers.forEach(clearInterval),
    tickAll: async () => {
      for (const s of sweepers) await runOne(s);
    },
  };
}
