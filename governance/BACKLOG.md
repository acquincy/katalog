# Katalog backlog - six-week MVP (§14.3, lines 5629-5645)

Source: KATALOG.md §14.3 six-week plan and §14.2 week-0 critical path. Owned by the spec-keeper; status
changes to `done` only after the spec-auditor's BUILD-gate verdict (`governance/README.md` §2).
Statuses: `planned` · `in-progress` · `in-review` · `done` · `blocked`.

Not in the six weeks (§14.3 line 5644): web catalogue (D-20), Monnify (Stage 2), multi-product messages,
voice notes, ratings, delivery partners, Model B. Ideas proposing them get REJECTED (stage fit) or parked for Stage 2.

## Week 0 - founder tasks (non-code critical path, §14.2 lines 5613-5627)

| ID | Task | Why it blocks | Owner | Lead time | Status |
|---|---|---|---|---|---|
| FT-01 | CAC registration of the Katalog company | Paystack registered business, Meta verification, contracts | Founder | 1-3 weeks | open |
| FT-02 | Meta Business Verification of the portfolio | Lifts 250 → 2,000 unique users/24h; up to 20 numbers (§5) | Founder | days-weeks | open |
| FT-03 | Dedicated SIM for the Model A number, never used in the WhatsApp app | Cloud API registration only | Founder | 1 day | open |
| FT-04 | Display name application | Display names are reviewed; renaming is friction | Founder | days | open |
| FT-05 | Paystack live marketplace account; Pay with Transfer on API; confirm split (§9.2) | No real money without it | Founder + payments-engineer | 1-3 weeks | open |
| FT-06 | Fintech lawyer's written opinion on "never holds funds" and marketing language (§10.9) | Launch risk | Founder | 2-4 weeks | open |
| FT-07 | Trademark search and name decision (§14.10, D-24) | Branding, display name, domain | Founder + IP agent | 2-6 weeks | open |
| FT-08 | NDPC registration plan, DPO appointment, DPIA draft (§10.10) | Legal obligation past thresholds | Founder + DPO | 4-6 weeks | open |
| FT-09 | Recruit pilot sellers (§14.4) | Week-6 go-live needs real sellers | Founder | ongoing | open |

> ⚠️ Verify (§14.2 line 5627): Meta Business Verification turnaround for Nigerian companies and Paystack's
> marketplace onboarding requirements. Answers go through the gate as `verify-answer` ideas.

## Work packages

| WP | Week | Title | Owner group / agent | Support | Spec refs | Status |
|---|---|---|---|---|---|---|
| **WP-01** | 1 | Foundation: repo, CI, config, `modules/platform`, core schema, test harness | G7 `sre-scale-engineer` | G4, G8 | §13.1-13.8 (5067-5574), §6.5 (1496-1524), §7.1-7.2 core tables (1764-2230). Gate: 0001 ships the full §7.2 DDL (IDEA-WP-01-6, ALIGNED); RLS not yet enforced (GF-02, D-33) | **done** (with GF-01, GF-02) |
| **WP-02** | 1 | WhatsApp ingress (signature, dedupe, enqueue) + outbox relay | G3 `whatsapp-platform-engineer` | G7 | §6.4 (1479), §6.9 (1710-1761), §13.6 r4, r9 (5338-5361, 5391) | **done** |
| **WP-03** | 1 | `notify.send()` + token bucket + window check, `WhatsAppTransport` + `SimTransport`, simulator v0, copy + length tests | G3 `whatsapp-platform-engineer` | G2 `product-conversation-designer` | §6.6 (1525-1554), §5.1, §8.3 (2664), §13.6 r5, r12, §13.7.3 (5474) | **done** |
| **WP-04** | 1 | Identity (phone normalisation, sellers, customers, BSUID) + conversation core (lock, router, pure SM) + hello flow | G4 `catalog-orders-engineer` | G2, G3 | §7.8 (2505-2558), §7.4 (2304), §8.2 (2635), §13.6 r2, r6, r7 | **done** |
| **WP-05** | 1 | Payments adapter interface + Paystack PwT split spike (test mode, by script) | G5 `payments-engineer` | G6 | §9.2 (2971), §9.3 (3002), §9.14 (3360-3447), §0.4.2 (80) | **blocked** (spike evidence, IDEA-WP-05-1) |
| WP-01b | 2 | Staging on the PaaS (IDEA-AUDIT-1, ALIGNED): blueprint (`render.yaml`/`fly.toml`) for web + worker + scheduler, managed Postgres 16, Redis 7 `noeviction`, EU Frankfurt, pre-deploy migrations, secrets in the PaaS store; prod follows in WP-19. One dev-tunnel demo allowed for week 1 (dev Meta app/number and `sk_test_` keys only) | G7 `sre-scale-engineer` | G3 | §14.3 (5635), §13.1 (5089-5094), §13.5 (5290-5291), §13.9 (5601) | planned |
| WP-06 | 2 | Seller onboarding: name, category gate, short code, PIN Flow, payout bank + name resolution → subaccount, `audit_log`. Gate: tables exist since 0001 (add behaviour + forward-only migrations only); category list per D-26 (approved, KATALOG 1.1); short codes avoid `P\d+` once D-27 is approved; **Flow data_exchange endpoint for the PIN screens is built here** if D-32 is approved (G3) | G4 | G5, G6, G2, G3 | §3.3 J1 (576), §3.15 J13 (1110), §9.4 (3044), §10.3 (3501), §10.11 (3780) | planned |
| WP-07 | 2 | Product entry: photo + caption → rule parser → LLM fallback → [Save][Edit][Cancel]; product codes `P12` | G4 | G2, G6 (policy screen, AI terms) | §3.4-3.5 J2-J3 (633-719), §13.6 r16, §10.12 (3837) | planned |
| WP-08 | 2 | Media: download and re-host to R2 with variants; WA media cache | G4 | G3 | §6.7 (1555-1577), §11.6 (4282) | planned |
| WP-09 | 2 | Seller commands: `my products`, `change price P12 to 14000`, `out of stock P12` | G4 | G2 | §8.6 (2789-2865) | planned |
| WP-10 | 3 | Orders: `carts`, `cart_items`, `orders`, `order_items`, `inventory_reservations` (TTL, atomic decrement), order SM, expiry sweeper, codes `KT-4821`. Gate: tables exist since 0001; implements `OrdersPaymentPort.markPaid` on `transitionOrder` (D-34); done needs a real-Postgres concurrent run (GF-01) | G4 | G8 | §7.3 (2231), §7.5 (2379-2467), §7.6 (2468), §7.7 (2482) | planned |
| WP-11 | 3 | Deep links `[AMK-P12]`, product card, variant + quantity buttons, cart, customer conversation SM | G4 | G2, G3 | §8.1 (2561-2634), §8.4 (2676), §8.5 (2701), §3.7 J5 (761) | planned |
| WP-12 | 3 | Checkout Flow (name, area, address) + chat fallback; reuses the Flow data-exchange endpoint built in WP-06 (D-32; if D-32 is declined, WP-12 builds it) | G3 | G2, G4 | §3.7 J5, D-18, §8.4, §13.4 Flow keys (5189-5260) | planned |
| WP-13 | 3 | ORDER CARD image renderer + seller [Confirm][Decline][More] | G4 (media) | G2, G3 | §3.8 J6 (844), §6.7, §8.5.2, D-16 | planned |
| WP-14 | 4 | Payments live path. **Already built in WP-05** (IDEA-WP-05-10): webhook route (legacy + v2 signatures), verify worker, §9.7 matching. **Remaining:** issue-account consumer of `order.confirmed` + circuit breaker; real `OrdersPaymentPort` with WP-10; event fix per D-34 (GF-08); [I've paid] verify; refunds (§9.10); raw webhook archive to object storage (IDEA-WP-05-8, before the first live ₦ order); `ops_cases` per D-28; real-Postgres concurrent payment tests (GF-01); live test with real phones. Blocked until the PwT split spike passes (IDEA-WP-05-1) | G5 | G6, G8 | §9.5-9.7 (3057-3222), §9.10 (3288), §7.4 (2304) | planned |
| WP-15 | 4 | Reconciliation job + continuous money invariants | G5 | G7 | §9.8 (3223), §12.3 (4606) | planned |
| WP-16 | 4 | Payment + delivery messaging; templates for everything outside the window submitted to Meta | G2 | G3, G5 | §3.9-3.10 J7-J8 (888-977), §8.7 (2866), §13.8 template sync | planned |
| WP-17 | 5 | Admin console (read-only + resolve late payment + suspend seller), metrics/alerts, cost dashboard, per-seller rate limits | G7 | G6, G5 | §12.4-12.5 (4647-4735), §10.8 (3641), §5.3 (1329) | planned |
| WP-18 | 5 | Status posts: 1080×1920 image + caption + `/s/` redirect with click counting; `orders today`; confirmation reminder + expiry messages; away mode | G4 | G2, G3 | §3.6 J4 (720), §3.12 J10 (1011), §8.1, D-15 | planned |
| WP-19 | 6 | Hardening: load tests, security review (§10.8 checklist), backup/restore drill, runbooks, DPIA final | G7 | G6 | §12.7-12.9 (4743-5010), §13.7.5 (5534), §10.8, §10.10 | planned |
| WP-20 | 6 | Scenario suite J1-J13 green, low-end-phone pass, copy review (plain English, Pidgin-friendly), first 3 friendly sellers, go/no-go | G8 | G2, all | §3 (552-1131), §13.7 (5418), §14.3 go/no-go (5642), §14.4 | planned |
| WP-21 | 2-3 | Simulator v1 (IDEA-WP-03-7): `pnpm sim run test/scenarios/*.sim.yaml` scenario runner first (needed by the DoD from week 2), then the web UI (:3100 phone frames, per-message cost panel, "+24h" time travel, Flow renderer, fault toggles) over WebSocket | G3 `whatsapp-platform-engineer` | G8, G2 | §13.7.3 (5474-5500), §13.7 (5427), §13.9 (5588) | planned |

## Gate follow-ups from the week-1 Review Gate (governance/reports/GATE-REVIEW-week1.md)

Work the gate verdicts created. "Blocking" means the spec-auditor should treat it as a condition on the WP's
done status. Owners are the agents named; the spec-keeper tracks them here.

| ID | From | What | Owner | Blocking for | Status |
|---|---|---|---|---|---|
| GF-01 | IDEA-WP-01-1 (ALIGNED, ADR 0001) | CI integration stage with Postgres 16 + Redis 7 service containers; money/stock WPs need a recorded `requires-real-pg` run before done | G7 sre-scale-engineer, G8 | WP-10, WP-14, WP-15 done | open |
| GF-02 | IDEA-WP-01-3 (D-33) | GRANT / FORCE RLS migration; app connects as `katalog_app`, jobs as `katalog_system`; boot check | G7 + G6 | any real seller data (WP-06) | waiting on D-33 |
| GF-03 | IDEA-WP-02-1 (D-39 E4) | Alert consumer for `template_category_update` / `message_template_status_update` (F8) | G3 | WP-16 | open |
| GF-04 | IDEA-WP-02-4 (ALIGNED) | Move `applyStatusUpdate` from `modules/wa` to `modules/notify` (`notify.recordStatus`); wa-status worker calls notify | G3 | WP-02 / WP-03 done (rule 2) | open |
| GF-05 | IDEA-WP-02-6 (ALIGNED, ADR 0005) | Rename the outbox consumer ledger key to the §7.6 form `evt:<consumer>:<event_id>` | G3 / G7 | WP-02 done (§7.6 naming) | open |
| GF-06 | IDEA-WP-03-2, -03-10 (D-35) | Redis-backed breakers (`cb:shop:*`, `cb:number:*`); admin reset (WP-17); runbook (WP-19) | G3 + G7 | any deploy with >1 worker | waiting on D-35 |
| GF-07 | IDEA-WP-03-8 (D-36) | After-commit enqueue in `notify.send({tx})`; register `requeue-queued-outbound`; §12.3 invariant | G3 + G7 | WP-10 (first business tx that sends) | waiting on D-36 |
| GF-08 | IDEA-WP-05-2 (D-34) | `modules/payments/verify.ts` stops emitting `payment.received`; `markPaid` via `transitionOrder`; non-paid outcomes via `notify.send({tx})` | G5 + G4 | WP-05 done; WP-10 port | waiting on D-34 |
| GF-09 | IDEA-WP-02-5, -03-1, -03-3, -03-5, -03-6 (NEEDS-VERIFY) | One Meta-docs session + the dev test number: record real fixtures; verify error codes, `flow_cta` limit, template variable-position rule, BSUID recipient field | G3 (founder supplies FT-02/FT-03) | WP-02 done (recorded fixtures); go-live | open |
| GF-10 | IDEA-WP-05-1, -05-5, -05-7 (NEEDS-VERIFY) | Run `pnpm tools:paystack-spike` with an `sk_test_` key; paste evidence; refile as verify-answer | Founder + G5 | WP-05 done; WP-14 | open |

Amendments: D-26, D-29, D-30, D-31 approved by the founder on 2026-12-17 and applied in KATALOG.md 1.1. D-27 and D-28 are founder-approved and await the lead-engineer countersign. D-32 to D-40 await the lead engineer.

## Acceptance criteria by week (the §14.3 demo is the exit test)

**Week 1 - WP-01..WP-05.** Founder messages the dev test number from her phone and gets a button reply.
Paystack test-mode Pay-with-Transfer charge with subaccount split works by script (load-bearing assumption, §9.2).
Per WP: see `governance/work/WP-01.md` … `WP-05.md`.

**Week 2 - WP-06..WP-09.** Amaka (seed persona) onboards and adds 5 products from real photos in under 10
minutes, in the simulator and on a phone. PIN set by Flow and hashed (§10.3); payout account resolves to a
subaccount; prices stored only after [Save]; `out of stock P12` reflected in the product card.

**Week 3 - WP-10..WP-13.** Tunde taps a link, picks size M × 2, checks out; Amaka receives the ORDER CARD
(photos, quantities, prices, total - no links) with [Confirm][Decline] and the customer's number. Concurrent
checkout on the last unit never oversells (integration test). Unconfirmed orders expire and release stock.

**Week 4 - WP-14..WP-16.** End-to-end in Paystack test mode with real phones; payment confirmed only by
webhook + verify (screenshots ignored); duplicate webhooks are no-ops; under/overpayment flagged. First live
₦100 order between two team members with a real bank transfer.

**Week 5 - WP-17..WP-18.** Amaka posts a generated image to her real Status; clicks and orders show on the
dashboard; messages-per-paid-order visible and within §5.3 budget.

**Week 6 - WP-19..WP-20.** Go/no-go checklist (§14.3 line 5642): all J1-J13 scenarios pass; ≥ 20 real live
orders with zero money errors; number quality High; all templates APPROVED in the right category; Paystack
live split verified on a real settlement; on-call rota and runbooks exist; lawyer's opinion received or
explicitly accepted as pending by the founder.
