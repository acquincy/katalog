/** All queue consumers of the worker process (KATALOG.md §13.2). */
import type { WorkerDeps } from '../deps.js';
import { registerInboundWith } from './inbound.js';
import { buildNotifier, registerOutboundWith, type OutboundWiringOverrides } from './outbound.js';
import { registerPayments } from './payments.js';
import { registerOutboxRelay } from './outbox-relay.js';
import { registerWaStatus } from './wa-status.js';

/** Handlers that need nothing shared beyond WorkerDeps. Inbound + outbound are wired together below. */
export const HANDLERS = [registerPayments, registerOutboxRelay, registerWaStatus] as const;

/**
 * Register every consumer. ONE notifier per process (§6.6): the outbound queue sends through it, and the
 * inbound handler releases deferred messages through the same instance when the customer re-opens the
 * 24h window (§8.9). `overrides` lets tests and the simulator inject a transport / limiter.
 */
export function registerHandlers(deps: WorkerDeps, overrides: OutboundWiringOverrides = {}): void {
  const notifier = buildNotifier(deps, overrides);
  registerOutboundWith(deps, notifier);
  registerInboundWith(deps, { releaseDeferred: (recipient, opts) => notifier.releaseDeferred(recipient, opts) });
  for (const register of HANDLERS) register(deps);
}
