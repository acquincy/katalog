---
id: AMD-D-34
decision_id: D-34
from_idea: IDEA-WP-05-2
title: "payment.received is written by the order transition inside the payments transaction"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-34. `payment.received` is written by the order transition inside the payments transaction

**Context.** §7.3 (owner of state machines, §0.6 l.104) says `awaiting_payment → paid` and `expired → paid` emit `payment.received` (l.2272, l.2274) through `EVENT_FOR` in `transitionOrder` (l.2295). §9.5 l.3091 and §6.8.4 l.1700-1704 run payment CAS, matching, order CAS and the event in one transaction. Only §6.5 l.1523's example has orders react asynchronously to a `payment.received` written by payments. WP-05 built a third model: payments writes one `payment.received` per verified payment on aggregate `payment`, including outcomes that do not pay the order (U1, D1, C1, L2), and orders must not emit it (IDEA-WP-05-2). §7.2 l.2213 says notifications for transitions without a contract event are outbound intents in the same transaction.

**Decision.** Keep §7.3. The payments worker opens the one transaction, does the payment CAS and §9.7 matching, and calls orders' public port; orders' `transitionOrder` writes `payment.received` on aggregate `order` (aggregate_id = `orders.id`). Payments never writes `payment.received` itself. Outcomes that do not move the order to `paid` (U1, D1, C1, F1 after paid, L2, L3, O1's surplus note) send their messages through `notify.send({ tx })` in the same transaction; no new event type. Only the §6.5 example sentence changes.

**Consequences.**
- Code (blocking for the WP-05 audit): `modules/payments/verify.ts` stops emitting `payment.received`; `OrdersPaymentPort.markPaid` (WP-10) is implemented on `transitionOrder`; notify's `payment.received` consumer picks copy from the order and its successful payments (`is_overpayment` etc.).
- Ordering: all events of one order share the `order` aggregate, so the outbox ordering guard (IDEA-WP-02-6) keeps `order.confirmed → payment.received → order.delivered` in order.
- Naming contract unchanged. Message budget unchanged.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-34 \| payment.received comes from the order transition in the payments transaction \| Accepted \|` |
| §6.5 | 1523 | "Example: `payment.received` → orders marks the order paid → notify tells both parties." | "Example: `order.confirmed` → payments issues the transfer account → notify sends the details. (Payment confirmation itself is one transaction: payments calls orders' `transitionOrder`, which writes `payment.received`; notify reacts to it - D-34.)" |
| §6.8.4 | 1702-1703 | `PS->>OS: ... ; OS->>DB: events(payment.received)` | unchanged; add note "(same transaction, opened by PS - D-34)" |

## Approval

- Approver: lead engineer (payments-engineer and catalog-orders-engineer consulted)
- Recommended answer: approve the counter-proposal; decline the payments-emits variant.
- Decision:
- Date:
- Notes:
