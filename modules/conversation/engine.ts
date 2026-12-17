/**
 * The conversation engine's I/O shell - KATALOG.md §6.4 (Conversation Engine), §6.8.1 steps 8-12, §6.9
 * (idempotency, ordering, stale messages, dead letters), §13.6 rules 5, 6, 7, 10.
 *
 *   BEGIN
 *     pg_advisory_xact_lock(hashtextextended(conversation key, 0))      -- rule 6, works before a row exists
 *     inbound_messages row FOR UPDATE: already done/stale/ignored/dead -> duplicate (no second reply)
 *     > 24h old -> 'stale', not answered (§6.9); unknown phone_number_id -> 'ignored' + alert (§8.2 rule 1)
 *     upsert customers (identity) ; find active seller (identity)
 *     conversations row: get-or-create, SELECT ... FOR UPDATE
 *     classify (pure) -> resolve lookups -> idle timeout (pure) -> route (pure)
 *     save conversation ; run effects: notify.send(..., { tx }) only (rule 5), identity writes
 *     inbound_messages.status = 'done'   (this module owns the row's lifecycle after ingress. GATE: IDEA-WP-04-5)
 *   COMMIT
 *
 * Replies are idempotent on `<wamid>:<intent>` (§7.6), so a retried job never messages twice.
 * Time: database now() inside the transaction (§13.6 rule 10).
 */
import { sql } from 'kysely';
import { advisoryXactLock, dbNow, toJsonb, type Clock, type Config, type Db, type Timestamp, type Logger, type QueueSystem, type Tx } from '@katalog/platform';
import type { NormalizedInboundMessage } from '@katalog/wa';
import { normalizeStoredInbound } from '@katalog/wa';
import { prependToBody, send, type OutboundPayload } from '@katalog/notify';
import { findActiveSeller, findShopOwnerWaId, getOrCreateCustomer, optInCustomer, optOutCustomer, type Participant } from '@katalog/identity';
import { findProductByCode, findShopByCode, findShopById, findShopByOwnNumber, isShopPhoneNumber, listShopProducts, type ShopSummary } from '@katalog/catalog';
import { getCopy } from '@katalog/copy';
import { classify } from './classify.js';
import { buildId } from './ids.js';
import { SHOP_PAGE_SIZE } from './messages.js';
import { applyIdleTimeout, route } from './router.js';
import { isCustomerState, isSellerState } from './states.js';
import type { ConvoState, CustomerCtx, InboundEvent, ResolvedTarget, RouteContext, SellerCtx, SellerInfo } from './types.js';

export interface ConversationDeps {
  db: Db;
  queues: QueueSystem;
  clock: Clock;
  logger: Logger;
  /** Model A number (`WA_PHONE_NUMBER_ID`) - a known number for §8.2 rule 1. */
  config: Pick<Config, 'WA_PHONE_NUMBER_ID'>;
  /** notify's deferred-release hook (§8.9 "delivered ... on the user's next inbound"). Optional wiring. */
  releaseDeferred?: (recipient: { phoneNumberId?: string; waId?: string | null; bsuid?: string | null }, opts: { tx?: Tx }) => Promise<number>;
}

export type HandleInboundOutcome = 'handled' | 'duplicate' | 'stale' | 'ignored';

export interface HandleInboundResult {
  outcome: HandleInboundOutcome;
  conversationId?: string;
  /** Which §8.2 rule answered (logs/tests). */
  rule?: string;
}

/** §6.9: messages older than 24h are not answered (the window is closed anyway). */
export const STALE_AFTER_MS = 24 * 3_600_000;
/** §6.9: "If now - wa_timestamp > 10 min, the reply starts with 'Sorry for the delay 🙏'". */
export const DELAY_PREFIX_AFTER_MS = 10 * 60_000;
/** F6: the customer-service window opens or resets on every inbound user message. */
export const WINDOW_MS = 24 * 3_600_000;

const FINISHED = new Set(['done', 'stale', 'ignored', 'dead']);

/** Advisory-lock key for one chat: phone_number_id + (wa_id or bsuid). Works before a row exists. */
export function conversationKey(phoneNumberId: string, participant: { waId?: string | null; bsuid?: string | null }): string {
  const who = participant.waId ? `wa:${participant.waId}` : participant.bsuid ? `bsuid:${participant.bsuid}` : null;
  if (!who) throw new Error('conversationKey needs a wa_id or a bsuid');
  return `conv:${phoneNumberId}:${who}`;
}

type ConvoRow = {
  id: string;
  wa_id: string | null;
  bsuid: string | null;
  active_persona: string;
  customer_state: string;
  customer_ctx: Record<string, unknown>;
  seller_state: string | null;
  seller_ctx: Record<string, unknown>;
  current_shop_id: string | null;
  language: string;
  last_inbound_at: Date | null;
  window_expires_at: Date | null;
  entry_point: string | null;
  unknown_input_streak: number;
};

async function findConversations(tx: Tx, phoneNumberId: string, p: Participant): Promise<ConvoRow[]> {
  const rows = await tx
    .selectFrom('conversations')
    .select([
      'id',
      'wa_id',
      'bsuid',
      'active_persona',
      'customer_state',
      'customer_ctx',
      'seller_state',
      'seller_ctx',
      'current_shop_id',
      'language',
      'last_inbound_at',
      'window_expires_at',
      'entry_point',
      'unknown_input_streak',
    ])
    .where('phone_number_id', '=', phoneNumberId)
    .where((eb) => {
      const ors = [];
      if (p.waId) ors.push(eb('wa_id', '=', p.waId));
      if (p.bsuid) ors.push(eb('bsuid', '=', p.bsuid));
      return eb.or(ors);
    })
    .orderBy('updated_at', 'desc')
    .forUpdate()
    .execute();
  return rows as unknown as ConvoRow[];
}

/** Get-or-create the conversation row and lock it (`SELECT ... FOR UPDATE`, §6.4). */
async function loadConversation(tx: Tx, phoneNumberId: string, p: Participant): Promise<{ row: ConvoRow; created: boolean }> {
  let rows = await findConversations(tx, phoneNumberId, p);
  let created = false;
  if (rows.length === 0) {
    const ins = await tx
      .insertInto('conversations')
      .values({ phone_number_id: phoneNumberId, wa_id: p.waId, bsuid: p.bsuid })
      .onConflict((oc) => oc.doNothing())
      .returning('id')
      .executeTakeFirst();
    created = Boolean(ins);
    rows = await findConversations(tx, phoneNumberId, p);
  }
  const row = rows.find((r) => p.waId && r.wa_id === p.waId) ?? rows[0];
  if (!row) throw new Error('conversation upsert could not re-read the row');
  // Fill in the missing half of (wa_id, bsuid) when no other row owns it (both are unique per number, F28).
  const others = rows.filter((r) => r.id !== row.id);
  const patch: { wa_id?: string; bsuid?: string } = {};
  if (p.waId && !row.wa_id && !others.some((r) => r.wa_id === p.waId)) patch.wa_id = p.waId;
  if (p.bsuid && !row.bsuid && !others.some((r) => r.bsuid === p.bsuid)) patch.bsuid = p.bsuid;
  if (patch.wa_id || patch.bsuid) await tx.updateTable('conversations').set(patch).where('id', '=', row.id).execute();
  return { row, created };
}

function toState(r: ConvoRow): ConvoState {
  return {
    activePersona: r.active_persona === 'seller' ? 'seller' : 'customer',
    customerState: isCustomerState(r.customer_state) ? r.customer_state : 'IDLE',
    customerCtx: (r.customer_ctx ?? {}) as CustomerCtx,
    sellerState: isSellerState(r.seller_state) ? r.seller_state : null,
    sellerCtx: (r.seller_ctx ?? {}) as SellerCtx,
    currentShopId: r.current_shop_id,
    language: r.language,
    unknownInputStreak: r.unknown_input_streak,
    lastInboundAt: r.last_inbound_at ? new Date(r.last_inbound_at) : null,
    entryPoint: r.entry_point,
  };
}

/** Resolve what the message points at: a token, a prd:/shop: tap, or a bare shop code (§8.1 resolution order). */
async function resolveTarget(tx: Tx, ev: InboundEvent, ownShop: ShopSummary | null): Promise<ResolvedTarget | null> {
  let shopCode: string | undefined;
  let productCode: string | undefined;
  let src: string | undefined;
  let page = 1;
  let quiet = false; // loose tokens and bare codes: ignore an unknown shop instead of asking
  if ((ev.kind === 'text' || ev.kind === 'image') && ev.token && !ev.token.reserved) {
    shopCode = ev.token.shop ?? ownShop?.shortCode;
    productCode = ev.token.product;
    src = ev.token.src;
    quiet = ev.token.loose;
  } else if (ev.kind === 'tap' && ev.parsed) {
    const id = ev.parsed;
    if (id.domain === 'prd') {
      shopCode = id.ref.shop;
      productCode = id.ref.product;
    } else if (id.domain === 'shop') {
      shopCode = id.shop;
      if (id.action === 'page') page = id.page;
    }
  } else if (ev.kind === 'text' && ev.shopCode) {
    shopCode = ev.shopCode;
    quiet = true;
  }
  if (!shopCode) return null;

  const shop = await findShopByCode(tx, shopCode);
  if (!shop) return quiet ? null : { kind: 'unknown_shop', code: shopCode };
  if (shop.status === 'paused') return { kind: 'shop_paused', shop };
  if (shop.status !== 'active') return { kind: 'shop_unavailable', shop };
  if (productCode) {
    const product = await findProductByCode(tx, shop.id, productCode);
    // §8.1 step 3: archived / out_of_stock are shown as "Sold out"; drafts and policy holds are not shown.
    if (product && (product.status === 'active' || product.status === 'out_of_stock' || product.status === 'archived')) {
      return { kind: 'product', shop, product, ...(src ? { src } : {}) };
    }
  }
  const { items, total } = await listShopProducts(tx, shop.id, { offset: (page - 1) * SHOP_PAGE_SIZE, limit: SHOP_PAGE_SIZE + 1 });
  return { kind: 'shop', shop, page, items, total, ...(src ? { src } : {}) };
}

async function markInbound(tx: Tx, waMessageId: string, status: 'done' | 'stale' | 'ignored', now: Date, error?: string): Promise<void> {
  await tx
    .updateTable('inbound_messages')
    .set({ status, processed_at: now, attempts: sql<number>`attempts + 1`, ...(error ? { error: error.slice(0, 2000) } : {}) })
    .where('wa_message_id', '=', waMessageId)
    .execute();
}

/**
 * Process one inbound message end to end in one transaction. Idempotent: a second call for the same wamid is
 * a 'duplicate' and sends nothing.
 */
export async function processInbound(msg: NormalizedInboundMessage, deps: ConversationDeps): Promise<HandleInboundResult> {
  const { db, logger, config } = deps;
  const participant: Participant = { waId: msg.fromWaId, bsuid: msg.fromBsuid };
  const log = logger.child({ waMessageId: msg.waMessageId, traceId: msg.traceId, phoneNumberId: msg.phoneNumberId });

  return db.transaction().execute(async (tx) => {
    if (!participant.waId && !participant.bsuid) {
      await markInbound(tx, msg.waMessageId, 'ignored', await dbNow(tx), 'no sender id');
      log.warn({ evt: 'conversation.no_sender' });
      return { outcome: 'ignored' as const };
    }
    await advisoryXactLock(tx, conversationKey(msg.phoneNumberId, participant));

    const stored = await tx.selectFrom('inbound_messages').select(['status']).where('wa_message_id', '=', msg.waMessageId).forUpdate().executeTakeFirst();
    if (stored && FINISHED.has(stored.status)) {
      log.info({ evt: 'conversation.duplicate', status: stored.status });
      return { outcome: 'duplicate' as const };
    }
    const now = await dbNow(tx);
    const age = now.getTime() - msg.waTimestamp.getTime();

    if (age > STALE_AFTER_MS) {
      await markInbound(tx, msg.waMessageId, 'stale', now);
      log.info({ evt: 'conversation.stale', ageMs: age });
      return { outcome: 'stale' as const };
    }

    // §8.2 rule 1: phone_number_id unknown -> drop + alert (misconfigured webhook).
    const known = msg.phoneNumberId === config.WA_PHONE_NUMBER_ID || (await isShopPhoneNumber(tx, msg.phoneNumberId));
    if (!known) {
      await markInbound(tx, msg.waMessageId, 'ignored', now, 'unknown_phone_number_id');
      log.error({ evt: 'conversation.unknown_phone_number_id', alert: true });
      return { outcome: 'ignored' as const };
    }

    const customer = await getOrCreateCustomer(tx, participant, { profileName: msg.profileName, now });
    const sellerRec = await findActiveSeller(tx, participant);
    let seller: SellerInfo | null = null;
    if (sellerRec) {
      const shop = await findShopById(tx, sellerRec.shopId);
      if (shop) seller = { id: sellerRec.id, shopId: shop.id, shopCode: shop.shortCode, shopName: shop.name };
    }
    const { row, created } = await loadConversation(tx, msg.phoneNumberId, participant);
    const ownShop = msg.phoneNumberId === config.WA_PHONE_NUMBER_ID ? null : await findShopByOwnNumber(tx, msg.phoneNumberId);

    const ev = classify(msg, { shopImplied: Boolean(ownShop) });
    const state = applyIdleTimeout(toState(row), now);
    const target = await resolveTarget(tx, ev, ownShop);
    const currentShop = state.currentShopId ? await findShopById(tx, state.currentShopId) : null;
    const usableShop = currentShop && currentShop.status === 'active' ? currentShop : null;
    const ownerWaId = usableShop ? await findShopOwnerWaId(tx, usableShop.id) : null;
    let viewing: RouteContext['viewing'] = null;
    const ref = state.customerCtx.product_ref;
    if (state.customerState === 'VIEWING_PRODUCT' && ref && ev.kind === 'text') {
      const shop = await findShopByCode(tx, ref.shop);
      const product = shop ? await findProductByCode(tx, shop.id, ref.product) : null;
      if (shop && product) viewing = { shop, product };
    }

    const ctx: RouteContext = {
      now,
      firstContact: created,
      customer: { id: customer.id, optedOutAt: customer.optedOutAt },
      seller,
      currentShop: usableShop,
      currentShopOwnerWaId: ownerWaId,
      target,
      viewing,
    };
    const result = route(state, ev, ctx);
    const next = result.next;
    if (!next.entryPoint) next.entryPoint = msg.referral ? 'ctwa' : 'direct';

    // F6: the window opens / resets on this inbound (from the moment the user sent it).
    const opened = new Date(msg.waTimestamp.getTime() + WINDOW_MS);
    const windowExpiresAt = row.window_expires_at && new Date(row.window_expires_at) > opened ? new Date(row.window_expires_at) : opened;

    await tx
      .updateTable('conversations')
      .set({
        active_persona: next.activePersona,
        customer_state: next.customerState,
        customer_ctx: toJsonb(next.customerCtx),
        seller_state: next.sellerState,
        seller_ctx: toJsonb(next.sellerCtx),
        current_shop_id: next.currentShopId,
        language: next.language,
        last_inbound_at: now,
        window_expires_at: windowExpiresAt,
        entry_point: next.entryPoint,
        unknown_input_streak: next.unknownInputStreak,
        version: sql<number>`version + 1`,
        updated_at: sql<Timestamp>`now()`, // db-types `Generated<Timestamp>` rejects a Date on update; now() = `now` (tx start)
      })
      .where('id', '=', row.id)
      .execute();

    if (deps.releaseDeferred) {
      await deps.releaseDeferred({ phoneNumberId: msg.phoneNumberId, waId: participant.waId, bsuid: participant.bsuid }, { tx });
    }

    // Effects, in order, inside this transaction (§13.6 rule 7).
    const delayed = age > DELAY_PREFIX_AFTER_MS;
    const seen = new Map<string, number>();
    let firstSend = true;
    for (const e of result.effects) {
      switch (e.type) {
        case 'send': {
          let payload: OutboundPayload = e.payload;
          if (firstSend && delayed) payload = prependToBody(payload, getCopy(next.language).t('common.delay_prefix')) ?? payload;
          firstSend = false;
          const n = (seen.get(e.intent) ?? 0) + 1;
          seen.set(e.intent, n);
          await send(
            {
              to: { waId: participant.waId, bsuid: participant.bsuid },
              phoneNumberId: msg.phoneNumberId,
              kind: payload.kind,
              intent: e.intent,
              payload,
              idempotencyKey: `${msg.waMessageId}:${e.intent}${n > 1 ? `:${n}` : ''}`, // §7.6 `wamid.X:product_card`
              shopId: e.shopId ?? null,
              conversation: { conversationId: row.id, windowExpiresAt, language: next.language },
              ...(e.critical ? { critical: true } : {}),
              ...(msg.traceId ? { traceId: msg.traceId } : {}),
            },
            { tx },
          );
          break;
        }
        case 'opt_out':
          await optOutCustomer(tx, customer.id, now);
          break;
        case 'opt_in':
          await optInCustomer(tx, customer.id);
          break;
        case 'todo':
          log.info({ evt: 'conversation.todo', wp: e.wp, feature: e.feature });
          break;
        case 'log':
          log[e.level]({ evt: e.evt, ...(e.data ?? {}) });
          break;
      }
    }

    await markInbound(tx, msg.waMessageId, 'done', now);
    log.info({
      evt: 'conversation.routed',
      conversationId: row.id,
      rule: result.rule,
      persona: next.activePersona,
      customerState: next.customerState,
      sellerState: next.sellerState,
      sends: result.effects.filter((x) => x.type === 'send').length,
    });
    return { outcome: 'handled' as const, conversationId: row.id, rule: result.rule };
  });
}

// ------------------------------------------------------------------------------------------- the job

export interface InboundJobInput {
  /** inbound_messages.id */
  id: string;
  traceId?: string;
}

/**
 * The `inbound` queue job (§13.2, §6.9): load the stored row, normalise it (WP-02's `normalizeStoredInbound`),
 * process it. On the last attempt a failure marks the row `dead` and sends the best-effort
 * "Sorry, something went wrong on our side" (§6.9, §8.9), then rethrows so the queue dead-letters it.
 */
export async function processInboundJob(job: InboundJobInput, attempt: { attemptsMade: number; maxAttempts: number }, deps: ConversationDeps): Promise<HandleInboundResult> {
  const { db, logger } = deps;
  if (!job || typeof job.id !== 'string') {
    logger.error({ evt: 'conversation.bad_job', job });
    return { outcome: 'ignored' };
  }
  const row = await db.selectFrom('inbound_messages').select(['id', 'wa_message_id', 'phone_number_id', 'status', 'payload', 'from_wa_id', 'from_bsuid']).where('id', '=', job.id).executeTakeFirst();
  if (!row) {
    logger.warn({ evt: 'conversation.inbound_row_missing', inboundId: job.id });
    return { outcome: 'ignored' };
  }
  if (FINISHED.has(row.status)) return { outcome: 'duplicate' };
  try {
    const msg = normalizeStoredInbound({ id: row.id, phone_number_id: row.phone_number_id, payload: row.payload });
    if (job.traceId && !msg.traceId) msg.traceId = job.traceId;
    return await processInbound(msg, deps);
  } catch (err) {
    const last = attempt.attemptsMade + 1 >= attempt.maxAttempts;
    logger.error({ evt: last ? 'conversation.inbound_dead' : 'conversation.inbound_failed', inboundId: row.id, waMessageId: row.wa_message_id, attempt: attempt.attemptsMade + 1, alert: last, err });
    if (last) await deadLetter(row, err, attempt.attemptsMade + 1, deps);
    throw err;
  }
}

async function deadLetter(
  row: { id: string; wa_message_id: string; phone_number_id: string; from_wa_id: string | null; from_bsuid: string | null },
  err: unknown,
  attempts: number,
  deps: ConversationDeps,
): Promise<void> {
  try {
    await deps.db
      .updateTable('inbound_messages')
      .set({ status: 'dead', attempts, error: String(err instanceof Error ? err.message : err).slice(0, 2000) })
      .where('id', '=', row.id)
      .execute();
    if (!row.from_wa_id && !row.from_bsuid) return;
    const c = getCopy('en');
    await send({
      to: { waId: row.from_wa_id, bsuid: row.from_bsuid },
      phoneNumberId: row.phone_number_id,
      kind: 'buttons',
      intent: 'error',
      payload: { kind: 'buttons', body: c.t('common.error'), buttons: [{ id: buildId.nav('menu'), title: c.t('btn.menu') }] },
      idempotencyKey: `${row.wa_message_id}:error`,
    });
  } catch (e) {
    deps.logger.error({ evt: 'conversation.dead_letter_reply_failed', inboundId: row.id, err: e });
  }
}
