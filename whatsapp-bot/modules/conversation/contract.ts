/**
 * modules/conversation contract - KATALOG.md §6.5 (router, persona resolution, state machines, handlers,
 * button-id codec), §8.2 (routing), §13.6 rules 6 and 7.
 *
 * handleInbound(): take the advisory lock on the conversation key, load the conversation FOR UPDATE,
 * run the pure route(convo, message) -> { next, effects }, save state and write effects (outbound intents via
 * notify.send({ tx })) in the same transaction. Implemented by WP-04 in engine.ts.
 */
import { NotImplementedError, type CustomerState, type SellerState } from '@katalog/platform';
import type { NormalizedInboundMessage } from '@katalog/wa';
import { processInbound, processInboundJob, type ConversationDeps, type HandleInboundResult, type InboundJobInput } from './engine.js';

export type { CustomerState, SellerState };
export { conversationKey, type ConversationDeps, type HandleInboundOutcome, type HandleInboundResult, type InboundJobInput } from './engine.js';

let deps: ConversationDeps | null = null;
let impl: (msg: NormalizedInboundMessage, d: ConversationDeps) => Promise<HandleInboundResult> = processInbound;

/** Wire dependencies once per process (worker startup / tests). */
export function configureConversation(d: ConversationDeps | null): void {
  deps = d;
}

/** Replace the implementation (tests / simulator stand-ins). `null` restores the real engine. */
export function setInboundHandler(fn: typeof impl | null): void {
  impl = fn ?? processInbound;
}

/** Process one normalised inbound message (§6.8.1 steps 8-12). */
export function handleInbound(msg: NormalizedInboundMessage): Promise<HandleInboundResult> {
  if (!deps) return Promise.reject(new NotImplementedError('conversation.handleInbound (configureConversation not called)', 'WP-04'));
  return impl(msg, deps);
}

/** The `inbound` queue job: load inbound_messages row by id -> normalise -> handleInbound; dead-letter on the last attempt. */
export function handleInboundJob(job: InboundJobInput, attempt: { attemptsMade: number; maxAttempts: number }): Promise<HandleInboundResult> {
  if (!deps) return Promise.reject(new NotImplementedError('conversation.handleInboundJob (configureConversation not called)', 'WP-04'));
  return processInboundJob(job, attempt, deps);
}
