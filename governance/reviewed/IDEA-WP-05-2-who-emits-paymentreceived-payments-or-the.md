---
id: IDEA-WP-05-2
title: "Who emits payment.received - payments or the order transition"
origin_role: payments-engineer
work_package: WP-05
type: conflict
spec_refs: "§6.5 (1523),§6.8.4 (1703),§7.3 (2272;2295),§9.5 (3091)"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-34-who-writes-payment-received.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-05-2 - Who emits payment.received - payments or the order transition

## Problem

Three passages disagree on who writes the `payment.received` outbox event and in which transaction:

- §6.5 line 1523: "Cross-module reactions go through outbox events. Example: `payment.received` → orders marks the
  order paid → notify tells both parties." (payments emits; orders reacts asynchronously.)
- §7.3 line 2272 (awaiting_payment → paid effects: "event `payment.received`") and the `transitionOrder` code at
  line 2295 (`EVENT_FOR[p.to]`): the ORDER transition emits it.
- §9.5 line 3091 / §6.8.4 lines 1701-1703: one transaction - payments pending→successful; match; CAS →paid;
  events(payment.received) - with the Order service writing the event.

Also, §9.7 outcomes that do not move the order to `paid` (U1 "We got ₦34,000. ₦1,000 is left", O1 surplus refund,
D1, C1, L2) must notify customer and seller, but §0.9 has no event type for them. If only the →paid transition
emits `payment.received`, U1/D1/C1/L2 have no event to drive the messages.

## Proposal

One `payment.received` per VERIFIED successful payment, emitted by modules/payments in the same transaction as the
payments CAS and the order transition (satisfies §9.5's single transaction and §6.5's ownership):
`aggregate_type='payment'`, `aggregate_id=payments.id`, payload `{paymentId, orderId, orderCode, rule (E1/U1/O1/L1/L2/D1/C1/U2),
amountReceivedKobo, totalKobo, receivedSumKobo, outstandingKobo, isPartial, isOverpayment, flags, refund}`.
Order transitions are done through an `OrdersPaymentPort` (modules/payments/orders-port.ts) that modules/orders
implements on `transitionOrder`; for the `paid` transition triggered by payments, `EVENT_FOR` must NOT emit a second
`payment.received`. Notify consumes `payment.received` and picks copy by `rule`.

## Impact on spec

- Sections/lines that would change: §7.3 line 2272 effect column and line 2295 (`EVENT_FOR[paid]` = none when the
  actor is the provider), §6.8.4 line 1703 (PS writes the event), §6.5 line 1523 example wording.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no (same event name; aggregate_type 'payment' already allowed)
- Money, message budget (§5.3) or security (§10) touched? no new messages; payload carries no PII
- Stage (§4 / §14.3): Stage 1 (WP-10/WP-14)

## Evidence

Internal spec conflict; lines quoted above.

## What I did meanwhile

`modules/payments/verify.ts` emits exactly one `payment.received` (aggregate payment) per successful verified
payment, same transaction; `OrdersPaymentPort.markPaid` is documented "MUST NOT emit payment.received". Default port
throws NotImplementedError (owner WP-10) so nothing is marked paid until orders wires it. `// GATE: IDEA-WP-05-2`
in verify.ts and orders-port.ts.

## Recommendation

AMENDMENT (lead engineer, technical; minor). WP-10 implements the port accordingly.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-34-who-writes-payment-received.md · **Reviewer:** spec-keeper (G1)

### Summary

The spec seems to disagree on who writes `payment.received`: §6.5's example has orders react asynchronously, §7.3 has the order transition emit it, and §9.5/§6.8.4 put everything in one transaction. The build has payments emit one `payment.received` per verified payment (aggregate `payment`), including outcomes that leave the order unpaid. Verdict: **AMENDMENT with a counter-proposal** (lead engineer): keep the owning section §7.3 - the payments worker runs the single transaction and calls orders' port, whose `transitionOrder` writes `payment.received` on the **order** aggregate; outcomes that do not move the order to `paid` send their messages as outbound intents in the same transaction (§7.2 l.2213). Only §6.5's example sentence changes. The build must be changed (blocking for the WP-05 audit).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.5 | 1523 | Example: `payment.received` → orders marks paid → notify |
| §6.8.4 | 1700-1704 | PS verifies; OS transitions; events(payment.received) in one transaction |
| §7.2 note | 2213 | Strict event list; transitions with no contract event use outbound intents in the same transaction |
| §7.3 | 2272, 2274, 2295 | `awaiting_payment → paid` and `expired → paid` emit `payment.received` via `EVENT_FOR` |
| §9.5 | 3091 | One transaction: payment CAS, matching, order CAS, event, audit |
| §9.7 | 3204-3215 | Outcomes E1-F1 and who is told what |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass on name; FAIL on semantics - the build emits `payment.received` on aggregate `payment` and for outcomes that do not pay the order | §0.9 l.143; §7.3 l.2272 |
| 4 | Owning section §0.6 | §7.3 owns state machines and says the `awaiting_payment → paid` transition emits `payment.received`; §9.5 / §6.8.4 agree on one transaction; only the §6.5 example (async reaction) disagrees | §0.6 l.104; §7.3 l.2272, l.2295; §9.5 l.3091; §6.5 l.1523 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - payments CAS + order CAS in one transaction | §9.6 l.3196 |
| 8 | Module boundaries §13.3 | pass - payments calls orders through its public port; orders writes its own transition | §13.3 l.5184 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | U1/D1/C1/L2/O1 notifications are outbound intents in the same transaction, as §7.2 already prescribes for transitions without a contract event | §7.2 l.2213 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | the outbox ordering guard keys on (aggregate_type, aggregate_id); a `payment`-aggregate event is not ordered with `order.confirmed` / `order.delivered` of the same order | IDEA-WP-02-6 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec lines quoted | - |

### Reasoning

Three of the four passages agree; only the §6.5 example is out of line, so the fix is one sentence, not a new event model. The proposer's design has three problems. (1) It contradicts the owning section §7.3. (2) Emitting `payment.received` for underpayments changes the event's meaning, so the existing "Payment received ✅" consumer would message a customer who still owes money. (3) Putting the event on the `payment` aggregate breaks per-order ordering in the outbox guard (IDEA-WP-02-6). The gap the proposer worries about - U1/D1/C1/L2 have no event - is already covered by §7.2 l.2213: send those messages as outbound intents in the same transaction. No naming-contract change is needed.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-34-who-writes-payment-received.md` (awaiting lead engineer).
- [x] BACKLOG: gate follow-up GF-08 (change `modules/payments/verify.ts`: no own `payment.received`; `OrdersPaymentPort.markPaid` uses `transitionOrder`; non-paid outcomes via `notify.send({tx})`). Blocking for the WP-05 audit.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
