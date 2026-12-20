# Katalog module contracts (WP-01)

WP-01 defined these interfaces so `apps/*` wiring and every work package compile from day one. The owning work
package replaces the placeholder implementation; **changing a shape below means updating this file in the same
change** (and filing a gate idea if it touches the spec). Source of truth: `KATALOG.md`. Each module exposes only
`modules/<name>/index.ts`, imported as `@katalog/<name>` (§13.3 rule 1).

| Module | Contract | Spec | Owner | State |
|---|---|---|---|---|
| `@katalog/platform` | config, logger, db, migrate, ids, money, clock, queue, lock, ratelimit, outbox, flags | §6.5, §7.1, §13.5-13.6 | WP-01 | implemented |
| `@katalog/wa` | `NormalizedInboundMessage`, `WaStatusUpdate`, `verifySignature`, `signBody`, `parseWebhook`, `ingestWebhook`, `normalizeStoredInbound`, `applyStatusUpdate` | §6.4, §6.9, §13.6 r4, r14 | WP-02 / WP-03 | ingress side implemented (WP-02) |
| `@katalog/notify` | `send(OutboundRequest)`, `Notifier`, `Transport`, `RecordingTransport`, `createNotifier`, `createTransport`, `SimTransport` | §6.6, §13.6 r5, §13.7.3 | WP-03 | implemented (WP-03); `send` rejects until a notifier is set |
| `@katalog/conversation` | `handleInbound(NormalizedInboundMessage)`, `handleInboundJob()`, `conversationKey()`, pure `route()`, `parseDeepLink`, `parseId`/`buildId`, state tables | §7.4, §8.1-8.9, §13.6 r6-r7 | WP-04 | implemented (WP-04); rejects until `configureConversation` |
| `@katalog/identity` | `normalisePhone`, `waMeLink`, `getOrCreateCustomer`, `findActiveSeller`, `isActiveSellerOf(shopId, ...)`, `findShopOwnerWaId(shopId)`, opt-out/in | §7.8, §8.2, §13.6 r2 | WP-04 | implemented (WP-04) |
| `@katalog/orders` (codes only) | `newOrderCode(insert)`, `OrderCodeGenerator`, `isOrderCode`, `parseOrderCode` | §7.7 | WP-04 (codes); WP-10/11 rest | order codes implemented |
| `@katalog/catalog` (lookup only) | read-only `findShopByCode`, `findShopById`, `findShopByOwnNumber`, `isShopPhoneNumber`, `findProductByCode(shopId, code)`, `listShopProducts(shopId, ...)`; D-26 category list `SHOP_CATEGORIES` / `SHOP_CATEGORY_CODES` / `shopCategory(code)` / `startingPolicyTier(code)` | §8.1, §10.11 (D-26) | WP-04 (additive); WP-07/08 rest | lookups implemented |
| `@katalog/payments` | `PaymentProvider` (§9.14 verbatim, platform `Kobo`), `PaystackProvider`, `FakeProvider`, webhook ingest, verify worker core, §9.7 matching, `OrdersPaymentPort` | §9.1-9.7, §9.14 | WP-05 / WP-14 | adapter + webhook/verify path implemented (WP-05); orders port awaits WP-10 |
| `nlu`, `media`, `admin` | placeholder `index.ts` | §6.5 | 06-13, 17-18 | empty |

Placeholders throw `NotImplementedError(feature, ownerWp)` from `@katalog/platform`.

## @katalog/platform (implemented)

- **Config** - `loadConfig(env)` validates every §13.5 variable with zod and throws `ConfigError` listing all problems
  (never the values). `testConfig(overrides)` / `TEST_ENV` give a valid dev config with fake placeholders. Rails:
  prod needs `sk_live_`, other envs refuse it; prod refuses `WA_TRANSPORT=sim`, `pglite://`, `memory://`, non-TLS
  Redis; staging/prod require Flow key and R2.
- **Logger** - `createLogger({ level, service, pretty }, destination?)` (pino). Redacts keys matching
  token/secret/pin/account_number/authorization/password; masks phones to `234803****567` in values and messages.
  Name events with `evt` (`wa.inbound.received`, `order.transition`, `notify.sent`, `payment.verified`).
- **DB** - `Db = Kysely<Database>`, `Tx = Transaction<Database>`. `createPgDb(url)`, `createPgliteDb()`,
  `createDbFromUrl(url)`. Table types in `db-types.ts` mirror §7.2 exactly. bigint is parsed to `number` with a
  safe-integer check; write jsonb with `toJsonb(value)`. Helpers: `setShopScope(tx, shopId)` (RLS `SET LOCAL
  app.shop_id`), `advisoryXactLock(tx, key)` (§13.6 rule 6), `dbNow(db)` (TTL logic uses DB time), `pingDb`.
  On PGlite there is one connection: always use `tx` inside `db.transaction()`.
- **Migrations** - `migrate(db)` applies `db/migrations/NNNN_name.sql` forward-only, one transaction each,
  recorded in `schema_migrations(version, checksum)`; an edited applied file is an error.
- **IDs** - `newId()` UUIDv7; `isUuidV7`, `uuidV7Time`; `pseudonymize(ID_HASH_KEY, value)` for logs/analytics.
- **Money** - `Kobo`, `kobo(n)` (brands an integer; rejects floats), `naira(n)` (seller input only), `pct(amount, bps)`
  half-up integer maths, `addKobo`/`subKobo`/`mulKobo`, `koboFromDb`, `formatNaira(kobo(3_500_000)) === '₦35,000'`.
- **Clock** - `Clock { now() }`, `systemClock`, `FakeClock` (`advance`, `advanceHours`), `formatWatTime` ("2:05pm"),
  `formatWatDateTime`, `watDate` (Africa/Lagos, UTC+1).
- **Queue** - `QueueSystem { add(queue, name, data, { jobId, delayMs, retry }), process(queue, handler, { concurrency }), close() }`.
  `QUEUES` names, `outboundQueueName(phoneNumberId)` -> `outbound-<id>`, `RETRY_POLICIES` per §6.9,
  `backoffDelayMs`. `InMemoryQueueSystem(clock)` (deterministic: `runDue()`/`drain()`, `jobs()`, `deadLetters`) and
  `BullMqQueueSystem({ redisUrl })` (versioned envelope `{ v: 1, data }`, job ids with `:` encoded).
  `checkRedisPolicy(url)` verifies `noeviction`. Duplicate `jobId` = dropped.
- **Lock** - `LockManager.withLock(key, fn, { ttlMs })`; `InMemoryLockManager`. (`RedisLockManager` TODO.)
- **Rate limit** - `RateLimiter.take(key, BucketConfig, cost)` -> `{ allowed, remaining, retryAfterMs }`;
  `BUCKETS.perNumber` (70/s), `perCoexistenceNumber` (18/s), `perRecipientPair` (burst 3, 1 per 2 s);
  `pairBucketKey(phoneNumberId, recipient)`; `InMemoryTokenBucket(clock)`. `RedisTokenBucket` and `createRateLimiterFromUrl` (WP-03).
- **Outbox** - `emitEvent(tx, { type, shopId, aggregateType, aggregateId, payload })` writes `events` inside the
  caller's transaction; types limited to the §0.9 list. `OutboxEnvelope` (what the relay delivers, `v: 1`,
  `eventId` = consumer idempotency key) and `OutboxConsumer { name, types, handle }`.
- **Outbox relay (WP-02)** - `relayOutboxOnce({ db, queues, logger }, { batchSize?, lagAlertMs? })` publishes
  unpublished `events` (ORDER BY id, LIMIT 500, FOR UPDATE SKIP LOCKED) to queue `outbox-relay` with jobId
  `evt-<id>`, then sets `published_at` in the same transaction; logs `outbox.lag` (alert) past 60 s. The scheduler
  runs it every second (`outbox-relay` entry in `apps/worker/sweepers.ts`). Consumers: modules call
  `registerOutboxConsumer({ name, types, handle })` at process start; the worker's `outbox-relay` handler
  (`createOutboxDispatcher`) runs each matching consumer once per `(eventId, name)` (`ConsumerLedger`: Redis
  `SET NX PX 7d`, or `InMemoryConsumerLedger`), retries only the failed ones, and defers a consumer whose
  previous event of the same aggregate is not done yet (ordering guard, 300 s cap). Handlers must still be
  idempotent (domain CAS for exactly-once effects). GATE: IDEA-WP-02-6.
- **Flags** - `isFlagOn(flag, shopOverrides, globalDefaults)`, `resolveFlags(...)`; kill switches are global only.

## @katalog/wa (WP-02 / WP-03)

```ts
interface NormalizedInboundMessage {          // alias: NormalizedInbound
  waMessageId: string; phoneNumberId: string; fromWaId: string | null; fromBsuid: string | null;
  profileName: string | null; type: InboundType; text?: string; replyId?: string; replyTitle?: string;
  replyDescription?: string; interactiveType?: 'button_reply' | 'list_reply' | 'nfm_reply';   // WP-02 additive
  flowResponse?: Record<string, unknown>; flowToken?: string;                                // PIN fields redacted
  order?: { catalogId; text; items: { productRetailerId; quantity; currency }[] };         // no item_price (F13)
  errors?: { code; title?; message? }[]; media?: { id; mimeType?; sha256?; caption? };
  contextWamid: string | null; referral?: Record<string, unknown>; waTimestamp: Date;
  inboundId?: string; traceId?: string; raw: unknown;   // raw = redacted Meta message object
}
interface WaStatusUpdate { waMessageId; phoneNumberId; recipientWaId; recipientBsuid?; status: 'sent'|'delivered'|'read'|'played'|'failed'; timestamp; pricing?; errors? }
verifySignature(rawBody: Buffer, header: string | string[] | undefined, appSecret: string): boolean   // implemented
signBody(rawBody, appSecret): string                                                                  // implemented (sim/tests)
parseWebhook(body: unknown): { messages; statuses; unparsed: UnparsedItem[] }   // WP-02; pure, never throws
ingestWebhook({ db, queues, logger }, body, rawBody): IngestResult               // WP-02; insert ON CONFLICT DO NOTHING + enqueue
normalizeStoredInbound(row: { id, phone_number_id, payload }): NormalizedInboundMessage  // WP-02; for the inbound worker
requeueUnprocessed({ db, queues, logger }, { olderThanSeconds = 120 })           // WP-02; the requeue-unprocessed sweeper
mergeStatus(current, incoming) / applyStatusUpdate(db, WaStatusUpdate): 'applied'|'stale'|'orphan'  // WP-02 (GATE: IDEA-WP-02-4)
redactMessage(raw) / redactFlowResponse(resp) / isPinKey(key)                     // WP-02 (§10.3, GATE: IDEA-WP-02-3)
STATUS_RANK  // queued 0, sent 1, delivered 2, read/played 3, failed 9 (§6.9)
type WaErrorAction = 'retry_with_backoff' | 'switch_to_template' | 'drop_and_alert' | 'pause_number'  // table: WP-03 errors.ts
WA_ERROR_RULES; classifyWaError({ httpStatus, metaCode }): { action; retryable; meaning; breaker?: 'shop'|'number'; page?; slowDownNumber?; code }
  // WP-03 (§6.6, §13.6 r14; codes unverified: GATE IDEA-WP-03-1, IDEA-WP-03-2). Unknown 4xx -> drop_and_alert; 5xx/429/timeout -> retry.
```

**Queue payloads (WP-02).** `inbound`: `InboundJobData { id (inbound_messages.id), waMessageId, traceId }`,
jobId = wa_message_id. `wa-status`: `StatusJobData` (WaStatusUpdate with ISO timestamp), jobId =
`<wamid>:<status>`; the worker handler (`apps/worker/handlers/wa-status.ts`) applies the forward-only merge and
retries an orphan (status before wamid stored), logging `wa.status.orphan` on the last attempt.
**Stored rows.** `inbound_messages.payload` = the redacted message object plus `_katalog: { profile_name,
contact_wa_id, contact_user_id, trace_id }` (GATE: IDEA-WP-02-2). `type` = Meta's type, except Flow completions
are `nfm_reply`. Unparseable items are parked with `status='ignored'`, `error='parse_error: ...'` or
`'unhandled_field'` (non-message fields), synthetic content-hash ids where Meta gives none (GATE: IDEA-WP-02-1).

The Graph messages client lives in `modules/notify/transports/cloud.ts` (`CloudApiTransport`,
`createCloudApiTransport`) and is NOT exported from `@katalog/notify`'s index. ESLint (`no-restricted-imports`)
rejects those names from `@katalog/wa` or `@katalog/notify`, and any `**/notify/transports/*` path, outside
`modules/notify` (test: `test/contract/graph-client-boundary.test.ts`).

## @katalog/notify (WP-03)

```ts
send(req: OutboundRequest, opts?: { tx?: Tx }): Promise<SendResult>   // the ONLY sender (§13.6 rule 5); tx = write the row in the caller's transaction
setNotifier(n: Notifier | null): void                     // wire the implementation at process start / in tests
interface OutboundRequest {
  to: { waId?: string | null; bsuid?: string | null };   // E.164 without plus (validated: /^[1-9][0-9]{7,14}$/)
  phoneNumberId?: string;                                 // default: Model A number (WA_PHONE_NUMBER_ID)
  kind: 'text' | 'buttons' | 'list' | 'image' | 'cta_url' | 'template' | 'flow';   // WP-03: + cta_url (F11)
  intent: string;                                         // outbound_messages.intent, e.g. 'order_card' (no ':')
  payload: OutboundPayload;                               // discriminated by kind; buttons header may be { type:'image', imageKey|mediaId|link }
  idempotencyKey: string;                                 // 'KT-4821:payment_details:v1' (§7.6); same key never sends twice
  shopId?: string | null;
  conversation?: { conversationId?; windowExpiresAt?; language?; humanTakeoverUntil? };  // windowExpiresAt given -> used; else loaded from conversations
  critical?: boolean;                                     // window closed + no template: defer (true) or drop
  templateFallback?: { name; language; components };      // also auto-picked from templates/*.yaml `intents`
  traceId?: string;
}
type SendResult = { outcome: 'queued' | 'sent' | 'deferred' | 'dropped' | 'duplicate'; outboundMessageId?; waMessageId?; mode? }
interface Transport { name: 'cloud' | 'sim' | 'memory'; send(msg: TransportMessage): Promise<{ waMessageId }> }  // = WhatsAppTransport
class RecordingTransport implements Transport  // tests
class TransportError { httpStatus: number | null; metaCode: number | null }   // null status = network/timeout

// WP-03 implementation
createNotifier(deps: NotifierDeps): KatalogNotifier    // deps: config, db, queues, logger, clock, transport, limiter; optional templates, breakers, sleep, maxAttempts, mediaUrl
KatalogNotifier.send / processOutboundJob(job, { attemptsMade }) / releaseDeferred(recipient, { tx? }) / requeueQueued(olderThanMs, limit)
decide({ hasSessionPayload, templateName, critical, windowExpiresAt, forceTemplateOnly }, now)  // pure; 10-min safety margin
createTransport(config, { simStore? }): Transport       // WA_TRANSPORT=sim -> SimTransport(FileSimStore), cloud -> CloudApiTransport
SimTransport({ appEnv, store, now }) / MemorySimStore / FileSimStore(path = '.data/sim/outbound.jsonl')  // throws when APP_ENV=prod
TemplateRegistry / defaultTemplateRegistry()           // templates/*.yaml (§8.7), build(name, { headerImage, body[], buttonPayloads, otpCode })
isInteractiveId(id) / isFlowToken(t) / payloadProblems(payload) / validateRequest(req)   // §8.4 grammar, F9-F11 limits
```

**Queue.** `outbound-<phone_number_id>` (`outboundQueueName`), jobId `out-<outbound_messages.id>`, data `{ id }`.
Handler: `apps/worker/handlers/outbound.ts` (`registerOutboundWith(deps, notifier)`, concurrency 4). Pacing:
per-number bucket (70/s; 18/s coexistence) + per-recipient pair bucket (§5.2); waits up to 10 s inline, else
RetryLater. A job sends every earlier queued row for the same recipient first (order kept).
**Rows.** `outbound_messages` row per send (status `queued|deferred|dropped|sent|failed`, `mode session|template`,
`pricing_category` expected: 'service' or the template category lowercased). Webhook statuses are applied by
`@katalog/wa` `applyStatusUpdate` (WP-02, GATE IDEA-WP-02-4).
**Copy.** `@katalog/copy`: `enNG`, `t(key, vars)`, `getCopy(lang)`, `fit(text, max)`, `COPY_LIMITS`, `SLOT_LIMITS`,
`copyLength` (§8.5, §13.6 rule 12; D-31; GATE IDEA-WP-03-4).
**Rate limit (platform).** `RedisTokenBucket(redisUrl, clock)` (Lua, keyPrefix `rl:`) and
`createRateLimiterFromUrl(url, clock)` (`memory://` -> in-memory) implemented by WP-03.

## @katalog/conversation (WP-04)

```ts
configureConversation(deps: { db; queues; clock; logger; config: { WA_PHONE_NUMBER_ID }; releaseDeferred? } | null): void
handleInbound(msg: NormalizedInboundMessage): Promise<{ outcome: 'handled' | 'duplicate' | 'stale' | 'ignored'; conversationId?; rule? }>
handleInboundJob({ id /* inbound_messages.id */ }, { attemptsMade, maxAttempts })   // the `inbound` queue job; last failure -> row 'dead' + common.error reply, rethrows
setInboundHandler(fn | null): void   // tests/simulator stand-in; null restores the engine
conversationKey(phoneNumberId, { waId, bsuid }): string   // 'conv:<pnid>:wa:<wa_id>' | 'conv:<pnid>:bsuid:<bsuid>'
```

Engine (one transaction): `pg_advisory_xact_lock(conversationKey)` -> inbound row FOR UPDATE (done/stale/ignored/dead
-> 'duplicate') -> > 24h 'stale' / unknown phone_number_id 'ignored' -> identity get-or-create -> conversation row
get-or-create FOR UPDATE -> `classify` (pure) -> lookups -> `applyIdleTimeout` + `route(convo, event, ctx) ->
{ next, effects, rule }` (pure) -> save -> effects via `notify.send(req, { tx })` only, idempotency key
`<wamid>:<intent>` -> inbound row 'done'. Replies to messages > 10 min old start with `common.delay_prefix`.
The module writes `inbound_messages.status/processed_at/attempts/error` after ingress (GATE: IDEA-WP-04-5).

Pure pieces (no I/O): `parseDeepLink(text, { shopImplied? })` / `formatDeepLink`, `parseId(raw)` (never throws) /
`buildId.*` (throw on bad input) / `personaOf` / `shopOf`, `matchGlobalCommand` / `matchSellerCommand`,
`CUSTOMER_TRANSITIONS` / `SELLER_TRANSITIONS` / `customerTransition` / `sellerTransition` (unlisted pairs rejected),
`classify`, `route`, `applyIdleTimeout`. Week-1 features owned by later WPs reply `common.coming_soon` + [Menu] and
emit a `todo` effect naming the WP.

## @katalog/identity (WP-04)

```ts
normalisePhone(input, defaultCountry = 'NG', { allowInternational = true }): string | null   // E.164 without plus; libphonenumber-js/max
isE164NoPlus(s) ; waMeLink(waId, text?)
getOrCreateCustomer(tx, { waId, bsuid }, { profileName?, now }): CustomerRecord   // race-safe upsert; links BSUID <-> wa_id
optOutCustomer(tx, customerId, now) ; optInCustomer(tx, customerId)
findActiveSeller(tx, { waId, bsuid }): SellerRecord | null
isActiveSellerOf(tx, shopId, { waId, bsuid }) ; findShopOwnerWaId(tx, shopId)              // shopId first (§13.6 r3)
```

## @katalog/orders - order codes (WP-04)

`newOrderCode(insert: (code) => Promise<boolean>)` - `KT-` + 4..9 digits, no leading zero, 6 attempts, widens after
the 3rd failure (§7.7); `configureOrderCodes({ digits })` (GATE: IDEA-WP-04-6), `OrderCodeGenerator.stats()`
for the > 1% collision alert, `isOrderCode`, `parseOrderCode("kt 4821") -> 'KT-4821'`.

## @katalog/payments (WP-05 / WP-14)

`PaymentProvider` exactly as §9.14 (lines 3360-3447) - `resolveBankAccount`, `createSellerSubaccount`,
`issueTransferAccount`, `closeTransferAccount`, `parseWebhook` (throws `WebhookSignatureError`), `verifyPayment`,
`listSuccessfulPayments`, `refund`, `listSettlements`, `health` - with one change: `Kobo` is the platform type and
there is no second `kobo()` helper (GATE: IDEA-WP-01-5); and `TransferAccountRequest.customer` also carries `id`
(customers.id), from which the Paystack adapter derives the D-29 pseudonymous email. `registerProvider(p)` / `getProvider(name)`.

WP-05 additions (all through `modules/payments/index.ts`):

```ts
class PaystackProvider implements PaymentProvider          // undici fetch; opts { secretKey, idHashKey, webhookSigningSecrets, customerEmailDomain?, dispatcher?, clock?, logger?, enforceIp? }
createPaystackProvider(config, extra?)                     // from PAYSTACK_SECRET_KEY + PAYSTACK_WEBHOOK_SECRET + ID_HASH_KEY + PAYSTACK_EMAIL_DOMAIN
class FakeProvider implements PaymentProvider              // tests/simulator: simulateTransfer(ref, kobo) -> signed webhook, setStatus, failNext, overrideVerify
ensurePaymentProviders({ config, logger?, clock? })        // registers Paystack unless something is registered; clearProviders() for tests
verifyPaystackWebhook(raw, headers, cfg) / signPaystackLegacy / signPaystackV2 / parseSigningSecrets   // §9.6 legacy + v2 (GATE: IDEA-WP-05-5)
buildChargeBody(req, now, { idHashKey, emailDomain? }) / clampExpiry / syntheticCustomerEmail(customerId, idHashKey, domain?)   // exact /charge body with the split; email = c+HMAC pseudonym of customers.id, no phone (D-29)
transferReference('KT-4821', 1) = 'KT-4821-1'; issueIdempotencyKey(orderId, n) = 'pay:issue:<id>:<n>'    // GATE: IDEA-WP-05-3
katalogFeeKobo(total, plan)                                 // §14.8 fee for transaction_charge
ingestProviderWebhook({ db, queues, logger }, provider, rawBody, headers, ip): IngestResult
   // gate 1 (throws WebhookSignatureError) -> INSERT payments(pending) ON CONFLICT DO NOTHING -> queue `payments`
   // job 'verify' { provider, reference, source }, jobId verify-<provider>-<reference>
verifyAndApplyPayment({ db, logger, orders }, provider, reference, { source }): VerifyOutcome
   // gate 3 verify -> payments CAS -> decideMatch (§9.7) -> OrdersPaymentPort -> VA paid -> event payment.received
   // (aggregate 'payment', payload { paymentId, orderId, orderCode, rule, amountReceivedKobo, totalKobo,
   //  receivedSumKobo, outstandingKobo, isPartial, isOverpayment, flags, refund }) + audit_log. GATE: IDEA-WP-05-2
decideMatch({ orderStatus, totalKobo, priorReceivedKobo, amountKobo }): MatchDecision   // pure; rules E1 U1 U2 O1 L1 L2 D1 C1 X1
interface OrdersPaymentPort { loadOrder; markPaid; holdForTopUp; markRefunded; addFlags }  // implemented by modules/orders (WP-10)
setOrdersPaymentPort(port) / getOrdersPaymentPort()       // default throws NotImplementedError (owner WP-10)
saveVirtualAccount(tx, shopId, { orderId, account }); recordOpsReview(...)               // ops case = audit_log 'payment.ops_review' (GATE: IDEA-WP-05-4)
```

## Apps wiring

- `apps/web/app.ts` - `buildApp({ config, db, queues, logger, clock })` returns a Fastify instance; `req.rawBody`
  holds the exact bytes of every JSON request (HMAC). Routes are plugins in `apps/web/routes/` receiving
  `{ deps }`. `GET /healthz` is live; the webhook, Flow and `/s/:src` routes answer 501 naming their owner WP.
- `apps/worker/handlers/*.ts` - each exports `register*(deps: WorkerDeps)`; `registerHandlers(deps)` wires all.
  Placeholders throw `NotImplementedError` (jobs retry and dead-letter per §6.9).
- `apps/worker/sweepers.ts` - `SWEEPERS` (§6.9 table + §13.2 daily jobs) with owner WPs; `startSweepers(deps)`.

## Test harness

`@katalog/test-helpers`: `createTestDb({ seed?, migrated? })` (PGlite from a cached snapshot, ~1 s),
`FakeClock`, `InMemoryQueueSystem`, `InMemoryLockManager`, `InMemoryTokenBucket`, `testConfig`, `silentLogger`,
`tcpReachable(url)` + `TEST_DATABASE_URL`/`TEST_REDIS_URL` for real-service tests that `describe.skipIf(!up)`.
