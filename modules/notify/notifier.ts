/**
 * The one sender - KATALOG.md §6.6 (lines 1525-1554), §13.6 rule 5 (lines 5363-5371), §7.6 idempotency keys,
 * §5.1 F6 / F20 / F21, §6.9 retries and dead letters, §8.9 deferred messages, §13.7.4 staging allowlist.
 *
 *   send(req)  -> validate -> outbound_messages row (UNIQUE idempotency_key) -> decide() session / template /
 *                 defer / drop from the 24h window -> enqueue `outbound-<phone_number_id>` (jobId out-<id>)
 *   processOutboundJob(job) -> per-recipient order -> pair pacing (burst 3, 1 per 2 s) -> per-number bucket
 *                 (70/s, 18/s coexistence) -> claim (CAS on attempts) -> Transport.send -> record wamid,
 *                 or classify the error (modules/wa/errors.ts) and retry / switch to template / fail / pause.
 *
 * Only this module writes `outbound_messages` rows for sends (§13.3 rule 2); delivery statuses are merged
 * forward-only by the status handler (`applyStatusUpdate` in modules/wa, WP-02).
 */
import { sql, type Kysely, type Selectable } from 'kysely';
import {
  BUCKETS,
  isFlagOn,
  newId,
  outboundQueueName,
  pairBucketKey,
  toJsonb,
  type Clock,
  type Config,
  type Database,
  type Db,
  type Logger,
  type OutboundMessagesTable,
  type QueueSystem,
  type RateLimiter,
} from '@katalog/platform';
import { classifyWaError } from '@katalog/wa';
import { t as copyT } from '@katalog/copy';
import {
  TransportError,
  type Notifier,
  type OutboundKind,
  type OutboundPayload,
  type OutboundRequest,
  type SendOptions,
  type SendResult,
  type Transport,
} from './contract.js';
import { decide, windowFromConversation, type Delivery } from './decide.js';
import { prependToBody, renderGraphBody, type GraphBody, type MediaUrlResolver } from './render.js';
import { defaultTemplateRegistry, type TemplateRef, type TemplateRegistry } from './templates.js';
import { OutboundValidationError, payloadProblems, validateRequest } from './validate.js';

type OutboundRow = Selectable<OutboundMessagesTable>;
type Exec = Kysely<Database>;

/** What `outbound_messages.payload` holds (versioned like job payloads, §13.8). */
export interface StoredPayload {
  v: 1;
  kind: OutboundKind;
  /** The session payload as requested (null for template-only requests). */
  request: OutboundPayload | null;
  /** Template to switch to on 131047 / when the window is closed. */
  templateFallback: TemplateRef | null;
  critical: boolean;
  /** The exact Graph body the transport sends for the current `mode`. */
  graph: GraphBody;
  conversationId?: string;
  switchedFromSession?: boolean;
  releasedAt?: string;
}

/** Job data on `outbound-<phone_number_id>` (§6.6). */
export interface OutboundJob {
  outboundMessageId: string;
}

export type ProcessOutcome = 'sent' | 'skipped' | 'failed' | 'deferred' | 'dropped' | 'orphan';

/** Thrown to make the queue retry the job later with backoff (§6.9 outbound: 8 attempts, 2 s -> 5 min). */
export class RetryLaterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RetryLaterError';
  }
}

/**
 * Per-process circuit breakers (§6.6: spam/policy -> circuit-break the shop; 368/131031 -> pause the number).
 * In memory, so each worker process trips its own; a restart clears them. GATE: IDEA-WP-03-10
 */
export class CircuitBreakers {
  readonly #open = new Map<string, { reason: string; at: Date }>();
  trip(key: string, reason: string, at: Date): void {
    this.#open.set(key, { reason, at });
  }
  reset(key: string): void {
    this.#open.delete(key);
  }
  isOpen(key: string): boolean {
    return this.#open.has(key);
  }
  list(): Array<{ key: string; reason: string; at: Date }> {
    return [...this.#open].map(([key, v]) => ({ key, ...v }));
  }
}

export interface NotifierDeps {
  config: Pick<Config, 'APP_ENV' | 'WA_PHONE_NUMBER_ID' | 'STAGING_RECIPIENT_ALLOWLIST' | 'FEATURE_FLAGS_DEFAULTS' | 'PUBLIC_BASE_URL' | 'R2_PUBLIC_BASE_URL'>;
  db: Db;
  queues: QueueSystem;
  logger: Logger;
  clock: Clock;
  transport: Transport;
  limiter: RateLimiter;
  templates?: TemplateRegistry;
  breakers?: CircuitBreakers;
  /** Waiting for a token. Tests pass one that advances a FakeClock. */
  sleep?: (ms: number) => Promise<void>;
  /** Coexistence numbers get the 18/s bucket instead of 70/s (F17, F20). */
  coexistenceNumbers?: ReadonlySet<string>;
  /** Longest in-job wait for a pair token before handing the job back to the queue. Default 10 s. */
  maxInlineWaitMs?: number;
  /** §6.6: at most 8 attempts. */
  maxAttempts?: number;
  /** Resolve `imageKey` to a public URL (default: R2_PUBLIC_BASE_URL, else PUBLIC_BASE_URL/media). */
  mediaUrl?: MediaUrlResolver;
}

const DEFAULT_MAX_ATTEMPTS = 8;
/** A job whose row is not visible yet (sent inside a still-open transaction) is retried this many times. */
const ORPHAN_RETRIES = 3;
/** Earlier queued messages to the same recipient sent first by one job (§6.6 "in sequence"). */
const ORDER_BATCH = 20;
/** After 130429, hold the number this long ("lower the bucket rate", §13.6 rule 14). */
const THROUGHPUT_COOLDOWN_MS = 1_000;

const jobIdFor = (id: string, suffix = ''): string => `out-${id}${suffix}`;

export class KatalogNotifier implements Notifier {
  readonly breakers: CircuitBreakers;
  readonly templates: TemplateRegistry;
  readonly #d: NotifierDeps;
  readonly #sleep: (ms: number) => Promise<void>;
  readonly #cooldown = new Map<string, number>();
  readonly #mediaUrl: MediaUrlResolver;

  constructor(deps: NotifierDeps) {
    this.#d = deps;
    this.breakers = deps.breakers ?? new CircuitBreakers();
    this.templates = deps.templates ?? defaultTemplateRegistry();
    this.#sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    const base = (deps.config.R2_PUBLIC_BASE_URL ?? `${deps.config.PUBLIC_BASE_URL}/media`).replace(/\/$/, '');
    this.#mediaUrl = deps.mediaUrl ?? ((key) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`);
  }

  get #maxAttempts(): number {
    return this.#d.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  }

  // ------------------------------------------------------------------------------------------- send

  async send(req: OutboundRequest, opts: SendOptions = {}): Promise<SendResult> {
    validateRequest(req);
    const { config, logger, clock } = this.#d;
    const exec: Exec = opts.tx ?? this.#d.db;
    const phoneNumberId = req.phoneNumberId ?? config.WA_PHONE_NUMBER_ID;
    const to = { waId: req.to.waId ?? null, bsuid: req.to.bsuid ?? null };
    // The window is judged on the injected clock (FakeClock in tests and the simulator's time travel, §13.7.3),
    // not DB now() as §13.6 rule 10 asks. GATE: IDEA-WP-03-9
    const now = clock.now();

    // Templates must exist in templates/*.yaml (§8.7).
    if (req.payload.kind === 'template' && !this.templates.get(req.payload.name)) {
      throw new OutboundValidationError([`unknown template "${req.payload.name}"`]);
    }
    if (req.templateFallback && !this.templates.get(req.templateFallback.name)) {
      throw new OutboundValidationError([`unknown fallback template "${req.templateFallback.name}"`]);
    }
    const mapped = this.templates.forIntent(req.intent);
    if (mapped && !req.templateFallback && req.payload.kind !== 'template') {
      logger.warn({ evt: 'notify.template_params_missing', intent: req.intent, template: mapped.name, idempotencyKey: req.idempotencyKey });
    }

    const existing = await findByKey(exec, req.idempotencyKey);
    if (existing) return this.#duplicate(existing);

    const windowExpiresAt =
      req.conversation?.windowExpiresAt !== undefined ? req.conversation.windowExpiresAt : await loadWindow(exec, phoneNumberId, to);
    const notAllowlisted = config.APP_ENV === 'staging' && !(to.waId && config.STAGING_RECIPIENT_ALLOWLIST.includes(to.waId));
    const hasSessionPayload = req.payload.kind !== 'template';
    const templateRef: TemplateRef | null = req.payload.kind === 'template' ? req.payload : (req.templateFallback ?? null);
    const delivery: Delivery = notAllowlisted
      ? { mode: 'drop' }
      : decide(
          {
            hasSessionPayload,
            templateName: templateRef?.name ?? null,
            critical: req.critical === true,
            windowExpiresAt,
            forceTemplateOnly: isFlagOn('force_template_only', null, config.FEATURE_FLAGS_DEFAULTS),
          },
          now,
        );

    const mode: 'session' | 'template' = delivery.mode === 'template' || !hasSessionPayload ? 'template' : 'session';
    const graph =
      mode === 'template' && templateRef
        ? renderGraphBody({ kind: 'template', ...templateRef }, this.#mediaUrl)
        : renderGraphBody(req.payload, this.#mediaUrl);
    const status = delivery.mode === 'defer' ? 'deferred' : delivery.mode === 'drop' ? 'dropped' : 'queued';
    const stored: StoredPayload = {
      v: 1,
      kind: req.kind,
      request: hasSessionPayload ? req.payload : null,
      templateFallback: req.templateFallback ?? (req.payload.kind === 'template' ? req.payload : null),
      critical: req.critical === true,
      graph,
      ...(req.conversation?.conversationId ? { conversationId: req.conversation.conversationId } : {}),
    };
    const id = newId();
    const inserted = await exec
      .insertInto('outbound_messages')
      .values({
        id,
        shop_id: req.shopId ?? null,
        phone_number_id: phoneNumberId,
        to_wa_id: to.waId,
        to_bsuid: to.bsuid,
        intent: req.intent,
        mode,
        template_name: mode === 'template' ? (templateRef?.name ?? null) : null,
        idempotency_key: req.idempotencyKey,
        payload: toJsonb(stored),
        status,
        // expected category (§13.6 rule 5.1); the status webhook's `pricing` object overwrites it (§5.3 R5)
        pricing_category: mode === 'template' ? (this.templates.get(templateRef!.name)?.category.toLowerCase() ?? null) : 'service',
        trace_id: req.traceId ?? null,
      })
      .onConflict((oc) => oc.column('idempotency_key').doNothing())
      .returning('id')
      .executeTakeFirst();
    if (!inserted) {
      const raced = await findByKey(exec, req.idempotencyKey);
      if (raced) return this.#duplicate(raced);
      throw new Error('outbound insert conflicted but no row found');
    }

    const log = { outboundMessageId: id, intent: req.intent, idempotencyKey: req.idempotencyKey, mode, traceId: req.traceId };
    if (status === 'queued') {
      await this.#enqueue(phoneNumberId, id);
      logger.info({ evt: 'notify.queued', ...log });
      return { outcome: 'queued', outboundMessageId: id, mode };
    }
    // §13.6 rule 5.2: window closed and no template -> refuse and alert, never fail silently.
    logger.warn({
      evt: 'notify.refused',
      ...log,
      outcome: status,
      reason: notAllowlisted ? 'staging_allowlist' : windowExpiresAt ? 'window_closed' : 'no_window',
      alert: status === 'deferred' || req.critical === true,
    });
    return { outcome: status, outboundMessageId: id, mode };
  }

  async #duplicate(row: OutboundRow): Promise<SendResult> {
    // A crash between insert and enqueue leaves a queued row without a job: re-enqueue (same jobId = no-op if known).
    if (row.status === 'queued' && !row.wa_message_id) await this.#enqueue(row.phone_number_id, row.id);
    this.#d.logger.info({ evt: 'notify.duplicate', outboundMessageId: row.id, idempotencyKey: row.idempotency_key });
    return { outcome: 'duplicate', outboundMessageId: row.id, waMessageId: row.wa_message_id ?? undefined, mode: row.mode };
  }

  async #enqueue(phoneNumberId: string, id: string, suffix = ''): Promise<void> {
    await this.#d.queues.add<OutboundJob>(outboundQueueName(phoneNumberId), 'send', { outboundMessageId: id }, { jobId: jobIdFor(id, suffix) });
  }

  // ------------------------------------------------------------------------------- deferred release

  /**
   * §8.9: deferred messages go out as session messages on the user's next inbound, the first one prefixed
   * "While you were away:". Call after the inbound has reopened the window (conversation handler).
   * Returns how many were re-queued.
   */
  async releaseDeferred(recipient: { phoneNumberId?: string; waId?: string | null; bsuid?: string | null }, opts: SendOptions = {}): Promise<number> {
    const exec: Exec = opts.tx ?? this.#d.db;
    const pnid = recipient.phoneNumberId ?? this.#d.config.WA_PHONE_NUMBER_ID;
    const rows = await recipientQuery(exec, pnid, recipient).where('status', '=', 'deferred').orderBy('id').execute();
    let n = 0;
    for (const r of rows) {
      const stored = r.payload as unknown as StoredPayload;
      if (!stored.request) continue;
      let request = stored.request;
      if (n === 0) {
        const prefixed = prependToBody(request, copyT('common.while_away_prefix'));
        if (prefixed && payloadProblems(prefixed).length === 0) request = prefixed;
      }
      const next: StoredPayload = { ...stored, request, graph: renderGraphBody(request, this.#mediaUrl), releasedAt: this.#d.clock.now().toISOString() };
      const upd = await exec
        .updateTable('outbound_messages')
        .set({ status: 'queued', mode: 'session', template_name: null, payload: toJsonb(next) })
        .where('id', '=', r.id)
        .where('status', '=', 'deferred')
        .executeTakeFirst();
      if (Number(upd.numUpdatedRows) === 0) continue;
      await this.#enqueue(r.phone_number_id, r.id, '-rel');
      n++;
    }
    if (n) this.#d.logger.info({ evt: 'notify.deferred_released', count: n });
    return n;
  }

  /**
   * Safety net for the sweeper: re-enqueue `queued` rows with no wamid older than `olderThanMs` (a job lost
   * between insert and enqueue, or a send made inside a transaction that committed late). GATE: IDEA-WP-03-8
   */
  async requeueQueued(olderThanMs = 120_000, limit = 500): Promise<number> {
    const cutoff = new Date(this.#d.clock.now().getTime() - olderThanMs);
    const rows = await this.#d.db
      .selectFrom('outbound_messages')
      .select(['id', 'phone_number_id', 'attempts'])
      .where('status', '=', 'queued')
      .where('wa_message_id', 'is', null)
      .where(sql<boolean>`created_at < ${cutoff}`)
      .orderBy('id')
      .limit(limit)
      .execute();
    for (const r of rows) await this.#enqueue(r.phone_number_id, r.id, `-rq${r.attempts}`);
    return rows.length;
  }

  // ----------------------------------------------------------------------------------- the job

  /** Handle one `outbound-<phone_number_id>` job. Throws to make the queue retry (with backoff). */
  async processOutboundJob(job: OutboundJob, ctx: { attemptsMade: number } = { attemptsMade: 0 }): Promise<ProcessOutcome> {
    const { db, logger } = this.#d;
    if (!job || typeof job.outboundMessageId !== 'string') {
      logger.error({ evt: 'notify.bad_job', job });
      return 'skipped';
    }
    const row = await db.selectFrom('outbound_messages').selectAll().where('id', '=', job.outboundMessageId).executeTakeFirst();
    if (!row) {
      if (ctx.attemptsMade < ORPHAN_RETRIES) throw new RetryLaterError(`outbound ${job.outboundMessageId} not visible yet`);
      logger.warn({ evt: 'notify.orphan_job', outboundMessageId: job.outboundMessageId });
      return 'orphan';
    }
    if (row.wa_message_id || row.status !== 'queued') return 'skipped'; // idempotent: never resend
    if (this.breakers.isOpen(`number:${row.phone_number_id}`)) throw new RetryLaterError(`number ${row.phone_number_id} is paused`);

    // §6.6: messages to one user go in sequence - send earlier queued ones to this recipient first.
    const batch = await recipientQuery(db, row.phone_number_id, { waId: row.to_wa_id, bsuid: row.to_bsuid })
      .where('status', '=', 'queued')
      .where('wa_message_id', 'is', null)
      .where('id', '<=', row.id)
      .orderBy('id')
      .limit(ORDER_BATCH)
      .execute();
    let own: ProcessOutcome | null = null;
    for (const r of batch) {
      const res = await this.#sendOne(r);
      if (res === 'retry') {
        throw new RetryLaterError(r.id === row.id ? `outbound ${row.id} will be retried` : `outbound ${row.id} waits for earlier message ${r.id}`);
      }
      if (r.id === row.id) own = res;
    }
    if (own === null) throw new RetryLaterError(`outbound ${row.id} is behind ${ORDER_BATCH} earlier messages`);
    return own;
  }

  async #pace(phoneNumberId: string, recipientKey: string): Promise<void> {
    const { limiter, clock } = this.#d;
    const maxWait = this.#d.maxInlineWaitMs ?? 10_000;
    for (;;) {
      const until = this.#cooldown.get(phoneNumberId) ?? 0;
      const now = clock.now().getTime();
      if (until > now) {
        await this.#sleep(until - now);
        continue;
      }
      const pair = await limiter.take(pairBucketKey(phoneNumberId, recipientKey), BUCKETS.perRecipientPair);
      if (pair.allowed) break;
      if (pair.retryAfterMs > maxWait) throw new RetryLaterError(`pair bucket for ${recipientKey} needs ${pair.retryAfterMs}ms`);
      await this.#sleep(pair.retryAfterMs);
    }
    const cfg = this.#d.coexistenceNumbers?.has(phoneNumberId) ? BUCKETS.perCoexistenceNumber : BUCKETS.perNumber;
    for (;;) {
      const num = await limiter.take(`num:${phoneNumberId}`, cfg);
      if (num.allowed) return;
      await this.#sleep(Math.max(1, num.retryAfterMs)); // paced, never dropped
    }
  }

  async #sendOne(r: OutboundRow): Promise<'sent' | 'failed' | 'deferred' | 'dropped' | 'retry'> {
    const { db, logger, clock, transport } = this.#d;
    if (r.shop_id && this.breakers.isOpen(`shop:${r.shop_id}`)) return 'retry';
    try {
      await this.#pace(r.phone_number_id, r.to_wa_id ?? `bsuid:${r.to_bsuid}`);
    } catch (e) {
      if (e instanceof RetryLaterError) return 'retry';
      throw e;
    }
    // Claim this attempt (compare-and-set on attempts): two workers never send the same row concurrently.
    const claimed = await db
      .updateTable('outbound_messages')
      .set({ attempts: r.attempts + 1 })
      .where('id', '=', r.id)
      .where('attempts', '=', r.attempts)
      .where('status', '=', 'queued')
      .where('wa_message_id', 'is', null)
      .returning(['attempts'])
      .executeTakeFirst();
    if (!claimed) return 'retry';
    const stored = r.payload as unknown as StoredPayload;
    const log = { outboundMessageId: r.id, intent: r.intent, mode: r.mode, attempt: claimed.attempts, traceId: r.trace_id ?? undefined };

    try {
      const { waMessageId } = await transport.send({
        phoneNumberId: r.phone_number_id,
        to: { waId: r.to_wa_id, bsuid: r.to_bsuid },
        body: stored.graph,
        idempotencyKey: r.idempotency_key,
      });
      await db
        .updateTable('outbound_messages')
        .set({ wa_message_id: waMessageId, status: 'sent', status_rank: 1, sent_at: clock.now(), error_code: null })
        .where('id', '=', r.id)
        .where('status', '=', 'queued')
        .execute();
      logger.info({ evt: 'notify.sent', ...log, waMessageId, transport: transport.name });
      return 'sent';
    } catch (err) {
      const te = err instanceof TransportError ? err : null;
      const cls = classifyWaError({ httpStatus: te?.httpStatus ?? null, metaCode: te?.metaCode ?? null });
      const errLog = { ...log, errorCode: cls.code, httpStatus: te?.httpStatus ?? null, action: cls.action, err: te ? te.message : String(err) };
      switch (cls.action) {
        case 'retry_with_backoff': {
          if (cls.slowDownNumber) this.#cooldown.set(r.phone_number_id, clock.now().getTime() + THROUGHPUT_COOLDOWN_MS);
          if (claimed.attempts >= this.#maxAttempts) {
            await this.#markFailed(r.id, cls.code);
            logger.error({ evt: 'notify.dead_letter', ...errLog, alert: true });
            return 'failed';
          }
          await db.updateTable('outbound_messages').set({ error_code: cls.code }).where('id', '=', r.id).execute();
          logger.warn({ evt: 'notify.retry', ...errLog });
          return 'retry';
        }
        case 'switch_to_template': {
          if (r.mode === 'session' && stored.templateFallback) {
            const next: StoredPayload = {
              ...stored,
              graph: renderGraphBody({ kind: 'template', ...stored.templateFallback }, this.#mediaUrl),
              switchedFromSession: true,
            };
            await db
              .updateTable('outbound_messages')
              .set({
                mode: 'template',
                template_name: stored.templateFallback.name,
                payload: toJsonb(next),
                error_code: cls.code,
                pricing_category: this.templates.get(stored.templateFallback.name)?.category.toLowerCase() ?? null,
              })
              .where('id', '=', r.id)
              .execute();
            logger.info({ evt: 'notify.switched_to_template', ...errLog, template: stored.templateFallback.name });
            const fresh = await db.selectFrom('outbound_messages').selectAll().where('id', '=', r.id).executeTakeFirstOrThrow();
            return this.#sendOne(fresh);
          }
          const status = stored.critical ? 'deferred' : 'dropped';
          await db.updateTable('outbound_messages').set({ status, error_code: cls.code }).where('id', '=', r.id).execute();
          logger.warn({ evt: 'notify.refused', ...errLog, outcome: status, reason: 'window_closed_at_send', alert: status === 'deferred' });
          return status;
        }
        case 'drop_and_alert': {
          await this.#markFailed(r.id, cls.code);
          if (cls.breaker === 'shop' && r.shop_id) this.breakers.trip(`shop:${r.shop_id}`, `meta ${cls.code}`, clock.now());
          logger.error({ evt: 'notify.failed', ...errLog, alert: true, page: cls.page === true, shopId: r.shop_id });
          return 'failed';
        }
        case 'pause_number': {
          await this.#markFailed(r.id, cls.code);
          this.breakers.trip(`number:${r.phone_number_id}`, `meta ${cls.code}`, clock.now());
          logger.fatal({ evt: 'notify.number_paused', ...errLog, phoneNumberId: r.phone_number_id, page: true });
          return 'failed';
        }
      }
    }
  }

  async #markFailed(id: string, code: number | null): Promise<void> {
    await this.#d.db
      .updateTable('outbound_messages')
      .set({ status: 'failed', status_rank: 9, failed_at: this.#d.clock.now(), error_code: code })
      .where('id', '=', id)
      .where('status', '=', 'queued')
      .execute();
  }
}

export function createNotifier(deps: NotifierDeps): KatalogNotifier {
  return new KatalogNotifier(deps);
}

// ------------------------------------------------------------------------------------------ queries

function findByKey(exec: Exec, key: string): Promise<OutboundRow | undefined> {
  return exec.selectFrom('outbound_messages').selectAll().where('idempotency_key', '=', key).executeTakeFirst();
}

function recipientQuery(exec: Exec, phoneNumberId: string, to: { waId?: string | null; bsuid?: string | null }) {
  const q = exec.selectFrom('outbound_messages').selectAll().where('phone_number_id', '=', phoneNumberId);
  return to.waId ? q.where('to_wa_id', '=', to.waId) : q.where('to_wa_id', 'is', null).where('to_bsuid', '=', to.bsuid ?? '');
}

/** F6: the window for (number, recipient) from `conversations` (latest of the wa_id / BSUID rows). */
async function loadWindow(exec: Exec, phoneNumberId: string, to: { waId: string | null; bsuid: string | null }): Promise<Date | null> {
  const rows = await exec
    .selectFrom('conversations')
    .select(['window_expires_at', 'last_inbound_at'])
    .where('phone_number_id', '=', phoneNumberId)
    .where((eb) => {
      const ors = [];
      if (to.waId) ors.push(eb('wa_id', '=', to.waId));
      if (to.bsuid) ors.push(eb('bsuid', '=', to.bsuid));
      return eb.or(ors);
    })
    .execute();
  let best: Date | null = null;
  for (const r of rows) {
    const w = windowFromConversation(r);
    if (w && (!best || w > best)) best = w;
  }
  return best;
}
