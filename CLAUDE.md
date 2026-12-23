# Katalog - binding rules for every agent and developer

> **Founder directive, 2026-12-19 (IDEA-WP-22-1, amendment pending):** the main project is now the
> **Next.js web app at the repository root** - a mobile-first seller dashboard plus a shareable shop link
> (`app/`, `components/`, `lib/`; see `README.md`). The WhatsApp bot this file describes is set aside in
> **`whatsapp-bot/`** (its own `package.json`; run its commands from that folder). Until KATALOG.md and this file
> are rewritten through the gate, read the rules below this way: sections 2-5 bind code in `whatsapp-bot/`;
> for the web app, D-04/D-06/D-07/D-09/D-10/D-15 are superseded by the directive, and everything else still
> holds (kobo integers, E.164-without-plus phones, the naming contract, seller confirms before payment, paid only
> from the provider, never hold funds, no email, official WhatsApp APIs only). The Review Gate (section 6) is
> unchanged and `node tools/gate.mjs` still runs from the root.
>
> **Founder directive, 2026-12-19 (IDEA-WP-22-2, amendment pending):** the web app is a **catalogue and sharing
> tool only**. It takes no orders, no payments and no customer details. The customer's cart lives in their own
> browser; one button opens the seller's WhatsApp chat with the item list, the total and a link to the cart. Do
> not add checkout, order records, order tracking or customer accounts to the web app.
>
> **Founder directive, 2026-12-20 (IDEA-WP-22-3, amendment pending):** web-app **sellers** sign in with an email
> and password, and confirm a new account with an emailed 6-digit code. For that one purpose "no email" and "no
> login" (PR-3, D-08, D-12, D-19) are superseded. Since 2026-12-23 (IDEA-WP-22-19) sign-in is **real**: a scrypt
> password hash, an emailed code (6 digits to confirm an email, 8 characters to reset a password), and a random
> session token in the `katalog_session` cookie, of which only the sha256 is stored. The rules are in
> `lib/server/accounts.ts`. Every seller read and write must find the seller from that session on the server
> (`currentSeller`, `sellerForWrite`, `mutate`), never from anything the browser sends. The design was
> security-reviewed on 2026-12-23 and its nine findings fixed and tested; the fixes were not reviewed again. The data
> of sellers who leave is kept (founder, 2026-12-23).

Katalog is WhatsApp-native commerce for Nigerian sellers: a seller builds a catalogue by chat, posts it to
Status, a customer orders in chat, the seller confirms, the customer pays a per-order bank account, and both
sides see "paid" from the bank. Everything happens on WhatsApp.

## 1. Source of truth and precedence

1. **`KATALOG.md` is the source of truth.** If code, a ticket, an agent or a conversation disagrees with it,
   either KATALOG.md is changed through the decision log (§0.7) or the code is wrong.
2. **Never edit KATALOG.md directly.** Changes go through the Review Gate (section 6) and need approval:
   the founder for product, money and policy; the lead engineer for technical-only changes (§0.7).
3. **Never read KATALOG.md whole** (~80k words). Use the section index in `governance/ORG.md` and read only
   the line ranges you need.
4. **Owning sections win when sections overlap (§0.6):** WhatsApp facts §5.1 · names §7.2 DDL + §0.9 ·
   state machines §7.3-§7.4 · copy/button IDs/templates §8.4-§8.7 · money/provider/matching §9 ·
   pricing and fee §14.8 · message budget §5.3 · runtime §6, tooling/process §13.
5. `> ⚠️ Verify:` marks an unconfirmed fact. Do not build anything irreversible on it until it is answered
   through the gate (VERIFY-ANSWER).
6. Engineering-only decisions (library, index) go in `docs/adr/NNNN-title.md` - still filed through the gate.

## 2. Founder decisions - non-negotiable (§0.2)

Agents never decide product, money or policy. These are fixed until a founder-signed decision-log entry says otherwise:

- **Everything happens on WhatsApp** - onboarding, products, status posts, ordering, confirmation, payment notices, delivery (D-10).
- **No email**, for sellers or customers, anywhere in the order loop (PR-3; D-08, D-12).
- **No login.** The WhatsApp number is the identity; a 4-digit PIN guards only sensitive seller actions (D-12, D-19).
- **Pictures and quantities go to the seller with no links** - the ORDER CARD image (D-06 via D-16).
- **Status deep links** land the customer in the bot on that product (D-15).
- **Seller confirms before the customer pays**; declines never need refunds (D-16, D-17).
- **A per-order bank account**, confirmed by the provider webhook + verify API, **never by a screenshot** (D-17).
- **Katalog never holds funds** - money settles to the seller via a provider subaccount split (PR-8).
- **Official WhatsApp Business Platform only** - no Baileys, whatsapp-web.js, venom-bot, wppconnect (D-11).
- Web storefront, email confirmation and remembered-browser login (D-04, D-07, D-09) are history. Do not re-propose them.

## 3. Naming contract (§0.9 - never rename, never invent synonyms)

- **Tables:** `shops`, `sellers`, `products`, `variants`, `product_images`, `customers` (global, D-25), `carts`,
  `cart_items`, `orders`, `order_items`, `inventory_reservations`, `payments`, `virtual_accounts`, `payouts`,
  `conversations`, `inbound_messages`, `outbound_messages`, `message_templates`, `status_posts`, `events` (outbox),
  `audit_log`. Scale tier (§11): `wa_numbers`, `shop_directory`, `seller_directory`, `order_code_index`, `inbound_dedupe`.
- **Codes:** slug `amaka-styles`, shop code `AMK`, product `P12`, variant `V1`, tokens `[AMK-P12]` / `[AMK]` /
  `[AMK-P12.7Q]`, order `KT-4821`, UUIDv7 internally.
- **Order states:** `draft` → `pending_confirmation` → `confirmed` → `awaiting_payment` → `paid` →
  `out_for_delivery` → `delivered`; side exits `declined`, `expired`, `cancelled`, `refunded`.
- **Payment states:** `pending` → `successful` | `failed` | `reversed` (partial/overpayment are flags).
- **Customer conversation:** `IDLE`, `VIEWING_PRODUCT`, `CHOOSING_VARIANT`, `CHOOSING_QTY`, `CART`, `CHECKOUT_FORM`,
  `AWAITING_CONFIRMATION`, `AWAITING_PAYMENT`. **Seller:** `ONBOARDING_NAME`, `ONBOARDING_PIN`, `IDLE`,
  `ADDING_PRODUCT`, `CONFIRMING_PRODUCT`, `EDITING_PRODUCT`.
- **Outbox events:** `order.created`, `order.confirmed`, `order.declined`, `order.expired`, `payment.received`,
  `order.delivered`, `product.created`, `product.updated`, `inventory.low`.
- **Deployment models:** `A_shared_number`, `B_own_number`.
- **Canonical example (§0.5):** Amaka Styles `2348030000001`, Tunde `2348031234567`, order KT-4821 = ₦35,000 = `3500000` kobo.

## 4. Top coding rules (§13.6 - code review rejects violations)

1. **Money is integer kobo.** Columns `*_kobo bigint`; TS branded `Kobo`; floats never touch money; fees in basis points.
2. **Phones are E.164 without the plus** (`2348031234567`), normalised once at the edge by `modules/identity` only.
   Handle a customer with a BSUID and no phone.
3. **Idempotency everywhere** money, stock or messages are touched - keys per §7.6 (`wa_message_id`,
   `(provider, provider_reference)`, `checkout:<wamid>`, `pay:issue:<order_id>:<attempt>`, `KT-4821:payment_details:v1`).
4. **Never block the webhook:** verify signature over the raw body, parse, insert raw rows, enqueue, return 200. No Graph, LLM, image or business work.
5. **One sender:** `notify.send()` is the only way to message anyone (outbound row, window check, token bucket, pacing, retries).
6. **One conversation, one message at a time** - advisory lock on the conversation key.
7. **State machines are pure functions** - `transition(state, event, ctx) → {state, effects[]} | Rejected`, no I/O.
8. **Tenant scoping explicit** - every tenant-table repo function takes `shopId` first; RLS is the second fence.
9. **Write the event with the change** (outbox row in the same transaction); never publish to a queue from business code.
10. **Time:** `timestamptz` UTC, display `Africa/Lagos`; TTL/expiry uses DB `now()`.
11. **Per-shop feature flags** for every new behaviour; kill switches are global.
12. **Every user-facing string lives in `/copy`** with length tests (button ≤ 20, row title ≤ 24, row desc ≤ 72, footer ≤ 60).
13. **Structured, redacted logs** - mask phones; never log secrets, PINs, full account numbers.
14. **Errors map to actions** (`retry_with_backoff`, `switch_to_template`, `drop_and_alert`, `pause_number`).
15. **Official APIs only** - CI fails on banned packages in the lockfile.
16. **The LLM never decides money** - seller sees [Save][Edit][Cancel] before any price is stored.

**Module boundaries (§13.3, lint-enforced):** import other modules only through `index.ts`; only the owning
module writes its tables; only `modules/notify` imports the Graph messages client; only `modules/payments`
talks to a payment provider; cross-module reactions go through outbox events; `apps/*` hold wiring only.

## 5. Tests and environment

- Node 24, pnpm 10. Commands are defined by WP-01 in `package.json` (that file wins for exact names). Expected:
  `pnpm install` · `pnpm lint` · `pnpm typecheck` · `pnpm test` (unit + contract + integration that can run) ·
  `pnpm sim run test/scenarios/<file>.sim.yaml`.
- **No Docker daemon here.** Database tests use `@electric-sql/pglite` (in-process Postgres); queue, rate-limit
  buckets and locks use in-memory implementations behind interfaces. Tests needing real Postgres/Redis must
  **skip cleanly** when unreachable. `docker-compose.yml` (Postgres 16, Redis 7 `noeviction`) is for real local dev.
- Never put real secrets in files. `.env.example` holds placeholders only. Never `git init` or commit unless told.
- Definition of done is §13.9; the spec-auditor checks it.

## 6. The Review Gate (mandatory)

Every idea, gap, contradiction, better approach, scope change or ⚠️ Verify answer goes through ONE gate:

1. **File it** - do not act on it silently:
   `node tools/gate.mjs new --title "..." --by <role> --wp WP-0X --type gap|conflict|improvement|verify-answer|scope|risk --refs "§7.2"`
   This creates `governance/inbox/IDEA-<WP>-<n>-<slug>.md` from `governance/templates/IDEA.md`. Fill in
   Problem, Proposal, Impact on spec, Recommendation.
2. **Keep working on the most spec-conforming choice** and mark the code: `// GATE: IDEA-WP-0X-n`.
3. The **spec-keeper** reviews it against KATALOG.md and gives a verdict: ALIGNED, AMENDMENT, VERIFY-ANSWER,
   NEEDS-VERIFY, REJECTED or DUPLICATE. Amendments are drafted in `governance/amendments/` as D-26+ with status
   `awaiting-founder`. **Only after approval** is KATALOG.md edited and its version bumped (§0.7).
4. `node tools/gate.mjs list` shows ideas by status; `node tools/gate.mjs register` rebuilds `governance/REGISTER.md`.
5. Work packages follow the BUILD gate: plan → build → spec-auditor conformance review + tests green → done.

Never silently deviate from the naming contract, kobo integers, E.164-without-plus phones, module boundaries
or founder decisions. "It was faster" is not a reason; file an idea.

## 7. Where things are

- `governance/README.md` - the Review Gate and BUILD gate in full, verdicts, approval rights, review checklist.
- `governance/ORG.md` - the eight agent groups, owned sections and code paths, RACI, handoffs, KATALOG.md section index.
- `governance/BACKLOG.md` - work packages WP-01..WP-20 (§14.3); `governance/work/WP-0X.md` - active packages.
- `governance/REGISTER.md` - ledger of every idea and its verdict.
- `.claude/agents/` - the nine role definitions.
