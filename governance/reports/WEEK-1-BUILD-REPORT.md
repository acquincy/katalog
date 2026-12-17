# Week-1 build report - spec-auditor (G1 Governance)

Date: 2026-12-17. Scope: WP-01 to WP-05, checked against KATALOG.md §14.3 week 1 (line 5635), the §0.9 naming
contract, the §13.3 and §13.6 rules and the §13.9 Definition of Done. Environment: Windows 11, Node 24.14.1,
pnpm 10.33.2, with no Docker daemon, Postgres or Redis. Nothing was committed and KATALOG.md was not edited.

## 1. Verdict

| WP | Title | Verdict | Status |
|---|---|---|---|
| WP-01 | Foundation | CONFORMS-WITH-NOTES | **done** |
| WP-02 | WhatsApp ingress + outbox relay | CONFORMS-WITH-NOTES | **done** |
| WP-03 | notify.send, transports, simulator, copy | CONFORMS-WITH-NOTES | **done** |
| WP-04 | Identity + conversation core + hello flow | CONFORMS-WITH-NOTES | **done** |
| WP-05 | Payments adapter + Paystack split spike | code conforms; spike evidence missing | **blocked** |

**The week-1 exit demo (§14.3 line 5635) is only partly met:**

- **"Founder messages the dev test number from her phone and gets a button reply."** This works end to end in
  the simulator through the production wiring, both in an automated test and in a real `pnpm dev` run.
  It has **not** been shown on a real phone. That needs a Meta test number, a system-user token and a public
  HTTPS webhook URL (see IDEA-AUDIT-1).
- **"Paystack test-mode PwT charge with subaccount split works by script."** The script is ready, but it
  **has not been run**: no `sk_test_` key is available. This is the load-bearing assumption from §9.2, which is
  why WP-05 is blocked.

"Done" for WP-02 to WP-04 covers the code and the acceptance criteria. The founder signs off the real-phone
demo, as `governance/README.md` §2 requires for demo-bearing packages.

## 2. Check results (final audit run)

| Command | Result |
|---|---|
| `pnpm install` | already installed; lockfile unchanged |
| `pnpm typecheck` | exit 0, no errors |
| `pnpm lint` | exit 0, no problems |
| `pnpm depcheck` | exit 0: "no dependency violations found (165 modules, 461 dependencies cruised)" |
| `pnpm lockfile:check` | exit 0: no banned WhatsApp-automation packages |
| `pnpm test` | exit 0: **Test Files 41 passed, 2 skipped (43); Tests 693 passed, 5 skipped (698)** |

The first audit run, before any audit change, was also green: 40 files passed and 2 skipped (42), with 691
tests passed and 5 skipped. The difference is the new scenario file, which adds 2 tests.

All 5 skipped tests need a real Postgres or Redis, and they skip through `describe.skipIf(!reachable)`, as WP-01
requires:

- `test/integration/real-services.test.ts`: 3 tests (migrations and bigint on real Postgres; Redis
  `noeviction`; BullMQ delivers once per jobId).
- `test/integration/redis-token-bucket.test.ts`: 1 test.
- `modules/conversation/engine.test.ts`: 1 test, the real-Postgres advisory-lock concurrency variant.

Manual end-to-end run: `pnpm dev` with `DATABASE_URL=pglite://…`, `REDIS_URL=memory://` and `WA_TRANSPORT=sim` on port 3999.

- `GET /healthz` returned `{"status":"ok","db":true}`.
- `pnpm sim chat --as customer "hi"` printed `Katalog -> Tunde (interactive/button)` with the welcome text and
  `[1] Menu [2] My orders [3] Help`.

The server was stopped afterwards and its `.data/` files were removed.

## 3. Fixes made by the audit

1. **The production worker wiring did not share one notifier between outbound and inbound.**
   `apps/worker/handlers/index.ts` called `registerInbound` without `releaseDeferred`, which left a TODO from
   WP-03 and WP-04 open. As a result, messages deferred while the 24h window was closed (§8.9) were never
   released in production. The scenario test hid this because it wired the handlers by hand.
   - Fix: `registerHandlers(deps, overrides?)` now builds **one** notifier per process. Outbound is registered
     with it, and its `releaseDeferred` is passed to the inbound handler. The optional `overrides`
     (transport, limiter) lets tests use the same production wiring.
   - Files: `apps/worker/handlers/index.ts`, plus a comment in `apps/worker/handlers/inbound.ts`.
2. **New test: the week-1 demo through the production wiring.** The file is
   `test/scenarios/week1-demo.production-wiring.test.ts`. It uses `registerHandlers` and `buildApp`, exactly as
   `apps/worker/main.ts` and `apps/web/main.ts` do. Steps and results:
   - A bad signature gets 401, and no `inbound_messages` row is written.
   - A signed "hi" from an **unknown** number (`2348055550001`, not in the seed) gets 200 from ingress before
     any reply exists.
   - The inbound queue, conversation, `notify.send` and outbound queue then deliver to SimTransport. The
     reply is one interactive/button message with `[Menu][My orders][Help]` to `2348055550001`, from
     `WA_PHONE_NUMBER_ID`.
   - Redelivering the same wamid gets 200 and still only **one** reply. There is one `inbound_messages` row,
     one `outbound_messages` row (status `sent`), and the `customers` row is created with E.164 without plus.
   - The existing `test/scenarios/hello-on-a-real-phone.test.ts` (WP-04) also passes.
3. `README.md`: the `pnpm sim` row no longer says "placeholder until WP-03".

## 4. Conformance checklist

| # | Rule | Result | Evidence |
|---|---|---|---|
| 1 | Naming contract: tables | PASS | `db/migrations/0001_init.sql` has exactly 21 tables, the §0.9 list. Test: `test/db/migrations.test.ts:60` |
| 1b | Naming contract: states | PASS | `0001_init.sql:46-55` (order_status, payment_status, customer_state, seller_state, deployment_model). Test: `migrations.test.ts:65` |
| 1c | Naming contract: events | PASS | `modules/platform/db-types.ts:54-64` lists the 9 §0.9 events. The `events.type` CHECK is tested at `migrations.test.ts:127`; the outbox refuses other types at `test/db/outbox.test.ts:53` |
| 2 | Money only as integer kobo | PASS | `modules/platform/money.ts:9` (branded `Kobo`), `:19-21` (`kobo()` rejects non-integers). There are 17 `*_kobo bigint` columns, tested at `migrations.test.ts:78`. Fees use integer basis points (`money.test.ts:41`), with fast-check properties at `money.test.ts:64-78`. Payments matching rejects non-integers (WP-05). No `parseFloat`/`toFixed` in `modules/` outside tests. Open: IDEA-WP-01-5 (§9.14 `Kobo` clash) |
| 3 | Phones E.164 without plus | PASS | `modules/identity/phone.ts:20,48`. `libphonenumber-js` is imported only in `modules/identity/phone.ts:18`, guarded by `phone.test.ts`. DB CHECK tested at `migrations.test.ts:119`. Audit scenario: reply `to.waId === '2348055550001'` |
| 4 | Webhook: 200 without business logic, dedupe on wa_message_id | PASS | `apps/web/routes/webhooks.whatsapp.ts:44-58` (verify → `ingestWebhook` → 200; 503 on DB failure). `modules/wa/ingress.ts:199` (`ON CONFLICT (wa_message_id) DO NOTHING`), `:218` (enqueue only new rows, jobId = wamid). Import allowlist test in `test/contract/wa-webhook.contract.test.ts`. Audit scenario: duplicate gives one row and one reply |
| 5 | Timing-safe HMAC on the raw body: Meta | PASS | Raw body is captured in `apps/web/app.ts:41-50`. `modules/wa/contract.ts:125-131` uses sha256 HMAC, a length check and `timingSafeEqual`. The verify token is compared with a hashed constant-time compare (`webhooks.whatsapp.ts:20-21,35`) |
| 5b | Timing-safe HMAC on the raw body: Paystack | PASS | `apps/web/routes/webhooks.payments.ts:18-31` returns 401 and logs the IP. `modules/payments/paystack/webhook.ts:41-45` uses `timingSafeEqual` for legacy SHA-512 and v2. Tests: `test/contract/paystack-webhook.contract.test.ts`. Open: IDEA-WP-05-5 (v2 header names unverified) |
| 6 | Single outbound sender (only notify calls Graph) | PASS | The only Graph URL is in `modules/notify/transports/cloud.ts:16,66`. ESLint `no-restricted-imports` on Graph client names is in `eslint.config.js:6,57,61`, proven by `test/contract/graph-client-boundary.test.ts`. The Paystack URL appears only in `modules/payments/paystack/http.ts:9` |
| 7 | Module boundaries by dependency-cruiser | PASS | `.dependency-cruiser.cjs` rules: only-via-index, modules-not-to-apps, platform-is-the-base, payment SDKs only in payments, banned WA packages, no cycles. A deep-import fixture is rejected (`test/contract/depcruise-rules.test.ts:10`). The `pnpm depcheck` run is clean. Not statically enforced: "only the owning module writes its tables" (noted in the config header). Open: IDEA-WP-02-4 (status merge writes `outbound_messages`) |
| 8 | 24h-window rule in notify | PASS with note | `modules/notify/decide.ts:11-13,30,33-45` (24h minus a 10-minute margin), called from `notifier.ts:189` on every `send`. Table tests in `decide.test.ts`. Note: it uses the injected app clock, not DB `now()` as §13.6 r10 asks (IDEA-WP-03-9) |
| 9 | Secrets only in env; .env.example complete | PASS with note | `.env.example` has placeholders only and matches the zod schema (`modules/platform/config.test.ts:87-92`). An audit grep for live/test key and token patterns found only obvious placeholders. There is no `.env` in the tree. The logger redacts secrets and masks phones (`modules/platform/logger.ts:6,19-24`). Note: `ORDER_CODE_DIGITS` is not in the §13.5 config (IDEA-WP-04-6) |
| 10 | Outbox: at-least-once delivery, idempotent consumers | PASS | `modules/platform/outbox-relay.ts:155` (`FOR UPDATE SKIP LOCKED`, id order), `:245-249` (ledger checked before and marked **after** a consumer succeeds, so at-least-once, SET NX with 7-day TTL). Same-transaction write: `test/db/outbox.test.ts:24,39`. Crash between publish and mark, redelivery and ordering: `test/db/outbox-relay.test.ts`. No consumers are registered yet; that is expected in week 1 |
| 11 | Tests run without Docker | PASS | Everything runs on PGlite and in-memory queue, limiter and lock. Real-service tests use `describe.skipIf` (`test/integration/real-services.test.ts:14,27`, `redis-token-bucket.test.ts:11`). Result: 693 passed, 5 skipped |
| 12 | Conversation lock (§13.6 r6) | PASS | `modules/conversation/engine.ts:224` (`advisoryXactLock` on the conversation key). Lock test in `engine.test.ts`; its real-Postgres variant is skipped |
| 13 | Copy in `/copy` with length tests | PASS | `copy/en-NG.ts` and `copy/en-NG.test.ts`. A 21-character button title fails the test. Open: IDEA-WP-04-2 (copy keys missing from §8.5), IDEA-WP-03-4 (i18n location) |
| 14 | Official APIs only | PASS | `tools/check-lockfile.mjs`, `test/contract/lockfile-denylist.test.ts:11-28`, and the depcruise rule `no-whatsapp-automation` |
| 15 | RLS as the second tenant fence (§13.6 r8) | **FAIL (filed)** | The policies exist on all 14 tenant tables (`migrations.test.ts:100`), but the app connects as the table owner, which bypasses RLS. There are no grants for `katalog_app`. Filed as IDEA-WP-01-3. This does not block the week-1 demo, but it **must be fixed before real seller data reaches staging (WP-06)** |

§13.9 Definition of Done items that cannot be met in this environment:

- Line 5582 asks for a real-Postgres integration test including the concurrent case. The tests exist and skip
  here; CI (`.github/workflows/ci.yml`) has Postgres 16 and Redis 7 service containers, but CI has never run
  because there is no repository. See IDEA-WP-01-1.
- Line 5601 asks for staging with a real phone. See IDEA-AUDIT-1.

## 5. What is built, per WP, against the §14.3 week-1 row

| §14.3 week-1 item | WP | Built | Gap |
|---|---|---|---|
| Repo, CI | WP-01 | pnpm single package with `@katalog/*` aliases, strict TypeScript, ESLint, dependency-cruiser, a CI workflow (stages B-E) and the lockfile deny-list | CI has never run because there is no git repository |
| PaaS (staging + prod) | WP-01 | `infra/Dockerfile` only | **No staging or prod blueprint** (IDEA-AUDIT-1) |
| Postgres schema core | WP-01 | The full §7.2 DDL in migration 0001 (more than the core list; IDEA-WP-01-6), a forward-only migrator with checksums and an advisory lock, and the seed (Amaka/AMK P1-P12, MTK, Tunde, Chioma) | RLS not effective at runtime (IDEA-WP-01-3) |
| Webhook ingress: signature check, dedupe, enqueue | WP-02 | GET handshake; POST with HMAC, `ON CONFLICT` insert and enqueue; 4 MiB limit; PIN redaction; status merge; 17 Meta fixtures; requeue-unprocessed sweeper | The fixtures are built from Meta's documentation, not recorded from a dev number (IDEA-WP-02-5) |
| Outbox relay | WP-02 | `SKIP LOCKED` publisher, consumer registry, SET NX ledger, per-aggregate ordering guard, lag alert | none for week 1 |
| `notify.send()` with token bucket and window check | WP-03 | Idempotent outbound row; `decide()` (session / template / defer / drop); pair pacing and per-number bucket (Redis + memory); error classification for 131026, 131047, 368, 131048 and 5xx; dead-letter after 8 attempts | IDEA-WP-03-8 (enqueue before commit; the `requeue-queued-outbound` sweeper is not registered), IDEA-WP-03-10 (circuit breakers held in memory) |
| `WhatsAppTransport` + `SimTransport` | WP-03 | `CloudApiTransport` (tested with an undici MockAgent) and `SimTransport` (memory and file stores; refuses to run in prod) | The Cloud transport has never been called against the real Graph API |
| Simulator v0 (text + buttons) | WP-03 | CLI with `chat`, `tap`, `inbox` and interactive mode, signed webhooks and a JSONL store | It is a CLI, not the :3100 web UI (IDEA-WP-03-7) |
| Copy file and length tests | WP-03/04 | `copy/en-NG.ts` with worst-case rendering against WhatsApp slot limits; 13 template YAML files | Pidgin strings for the new keys |
| (B, week 1 support) Identity and conversation core | WP-04 | Phone normaliser, BSUID support, deep-link, button-id and command codecs, a pure router, the engine with a lock and stale-tap handling, the hello flow, order codes | `todo` branches in the router for WP-06 to WP-14 |
| Paystack PwT split by script | WP-05 | Adapter (§9.14), legacy and v2 signatures, ingest route, verify worker, matching, FakeProvider, spike and replay tools | **The spike has not been run** (IDEA-WP-05-1); the orders port throws until WP-10 |

## 6. Open defects and risks (ranked)

1. **[BLOCKING week-1 exit] The Paystack split spike has not been run.** IDEA-WP-05-1 has no evidence, and
   §9.2 is the load-bearing assumption. Owner: the founder.
2. **[BLOCKING week-1 exit] The real-phone demo has not been done.** There is no Meta test number or token, and
   no public URL or staging environment (IDEA-AUDIT-1). Owner: the founder plus G7.
3. **[Security, blocks staging with real data] RLS is bypassed** because the app connects as the table owner
   and there are no grants for `katalog_app` (IDEA-WP-01-3).
4. **[Blocks WP-06] PIN redaction at ingress.** Ingress redacts the PIN, so the worker cannot verify or set
   it (IDEA-WP-02-3).
5. **[Reliability] Outbound enqueue can happen before the caller commits.** The sweeper that would recover
   this is not registered (IDEA-WP-03-8). This is harmless with the in-memory queue but a real race with
   BullMQ.
6. **[Spec deviation] The 24h-window check uses the app clock, not DB `now()`** (IDEA-WP-03-9; §13.6 r10).
7. **[Multi-instance] Circuit breakers and the number cooldown are held in process memory** (IDEA-WP-03-10).
8. **[Dev noise] Payments jobs fail until WP-10 registers the orders port.** Every Paystack webhook replayed in
   dev retries 10 times and dead-letters. This is safe (nothing is marked paid) but noisy. Owner: WP-10.
9. **[Unverified facts] Several ⚠️ Verify items are still open:**
   - Meta error codes, the BSUID recipient field and the Flow CTA limit (IDEA-WP-03-1, -6, -3)
   - The BSUID webhook fields (IDEA-WP-02-5)
   - Paystack v2 headers and duplicate-reference recovery (IDEA-WP-05-5, -7)
10. **[Spec conflicts awaiting the spec-keeper]**
    - BullMQ queue names `outbound-<id>` instead of `outbound:*` (IDEA-WP-01-4)
    - Two `Kobo` definitions (IDEA-WP-01-5)
    - Who emits `payment.received` (IDEA-WP-05-2)
    - The virtual-account reference key (IDEA-WP-05-3)
    - Shop code `P12` collides with the product token (IDEA-WP-04-3)
    - The shop category list is undefined (IDEA-WP-01-7). WP-06's category gate needs this answered.

The idea register has 46 ideas, all `submitted`: 45 from the work packages and IDEA-AUDIT-1 from this audit
(`governance/REGISTER.md`). None has been reviewed by the spec-keeper yet.

## 7. How to run it

**Without Docker (this machine):**

```sh
pnpm install
cp .env.example .env    # then set: DATABASE_URL=pglite://.data/pglite  REDIS_URL=memory://  WA_TRANSPORT=sim
pnpm db:migrate && pnpm db:seed
pnpm dev                # web + worker + scheduler in ONE process; GET http://localhost:3000/healthz
pnpm sim chat --as customer "hi"            # -> welcome + [Menu][My orders][Help]
pnpm sim chat "Hi! I want Ankara Gown [AMK-P12.7Q]"
pnpm test               # 693 passed, 5 skipped (real Postgres/Redis tests)
pnpm test test/scenarios                    # the week-1 demo scenarios only
```

**With Docker:**

```sh
docker compose up -d postgres redis         # Postgres 16, Redis 7 noeviction + AOF
cp .env.example .env                        # default postgres:// and redis:// URLs
pnpm db:migrate && pnpm db:seed
WA_TRANSPORT=sim pnpm dev                   # three processes (web, worker, scheduler)
pnpm test                                   # the integration tests now run instead of skipping
```

## 8. What the founder must do next

1. **Paystack spike (about 10 minutes).** Get a Paystack **test** secret key (`sk_test_…`) and run
   `pnpm tools:paystack-spike` as described in `tools/PAYSTACK-SPIKE.md`. Paste the saved, redacted output
   from `.data/paystack-spike/` into IDEA-WP-05-1's Evidence section. This also answers IDEA-WP-05-5 and -7.
   If the split is refused, file a blocking `risk` idea at once.
2. **Meta test number.**
   - In the Meta developer app, add the WhatsApp product and get the test phone number id, the WABA id and a
     system-user token.
   - Add your own phone as a test recipient.
   - Set `WA_TRANSPORT=cloud`, `WA_PHONE_NUMBER_ID`, `WA_WABA_ID`, `WA_ACCESS_TOKEN`, `WA_APP_SECRET` and
     `WA_VERIFY_TOKEN` in `.env`. Never commit that file.
3. **Public webhook URL.** Decide IDEA-AUDIT-1: staging in week 2, plus a one-off tunnel for the demo. Point the
   Meta webhook to `https://<url>/webhooks/whatsapp`, send "hi" from your phone, and confirm the button reply.
   This is the demo sign-off for WP-02 to WP-04.
4. **Week-0 tasks FT-01 to FT-09.** Above all FT-02 (Meta Business Verification), FT-03 (a dedicated SIM) and
   FT-05 (Paystack live marketplace).
5. **Decide the shop category list** (IDEA-WP-01-7) before WP-06.

## 9. Recommended week-2 work packages

Start with the prerequisites; the spec-keeper should review these ideas first:

- **IDEA-WP-02-3:** how the PIN reaches the verifier.
- **IDEA-WP-01-3:** RLS grants, and the app connecting as `katalog_app`.
- **IDEA-WP-01-7:** the shop category list.
- **IDEA-WP-04-3:** reserve `P\d+` as shop codes.
- **IDEA-WP-01-5:** settle on one `Kobo` type.
- **IDEA-AUDIT-1:** staging.

Then the §14.3 week-2 packages, as in BACKLOG:

- **WP-06 Seller onboarding** (G4 with G5, G6, G2): name, category gate, short code `AMK`, the PIN Flow, payout
  account resolution to a subaccount, and `audit_log`. It depends on IDEA-WP-02-3, IDEA-WP-01-3 and
  IDEA-WP-01-7.
- **WP-07 Product entry** (G4): photo and caption → rule parser → LLM fallback → [Save][Edit][Cancel], and
  product codes `P12`.
- **WP-08 Media** (G4): re-hosting to R2 with variants, and the WhatsApp media cache.
- **WP-09 Seller commands** (G4): `my products`, `change price P12 to 14000`, `out of stock P12`.
- **WP-01b (proposed, G7):** a staging blueprint with a migration-before-deploy job, register the
  `requeue-queued-outbound` sweeper (IDEA-WP-03-8), and the first real CI run once a repository exists.
