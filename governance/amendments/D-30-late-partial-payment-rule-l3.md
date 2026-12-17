---
id: AMD-D-30
decision_id: D-30
from_idea: IDEA-WP-05-9
title: "Rule L3: a partial payment that arrives after the order expired is refunded in full"
status: approved
approver: founder
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on: 2026-12-17
applied_in_version: "1.1"
---

# D-30. Rule L3: a late partial payment is refunded in full

**Context.** §9.7 (l.3204-3215) covers underpayment before expiry (U1), an underpaid order that then expires (U2), and late payments that cover the order (L1, L2). It has no row for a payment that arrives **after** the order is `expired` and, together with any earlier payments, still does not cover `T`. Rule zero (l.3200): money is never silently lost or kept.

**Decision.** Add row L3. The order stays `expired`; the whole amount received `R` is refunded (automatic if ≥ ₦200, otherwise offered by chat, l.3219); `orders.flags` gains `underpaid` and `late_payment`.

| # | Situation | Detection | Order outcome | Customer is told | Seller is told |
|---|---|---|---|---|---|
| L3 | **Late partial**: payment after the order `expired`, and `R < T` | verify OK, order `expired`, `R < T` | stays `expired`; **auto-refund `R` in full** | "Order KT-4821 had expired and ₦34,000 isn't the full amount, so we're refunding ₦34,000 to your bank." | "KT-4821: a late part-payment arrived and is being refunded." |

**Consequences.**
- No state transition, so no outbox event; both messages are outbound intents written in the same transaction (§7.2 l.2213). Message budget: one message per party, as U2.
- Refund via §9.10 with key `pay:refund:<payment_id>:<seq>` (§9.6 l.3195); §9.10 l.3292's automatic list gains L3.
- Copy keys for both messages go through `/copy` and the product-conversation-designer.
- Code: `decideMatch` already returns this outcome (labelled U2 with reason `expired_underpaid`); it is relabelled `L3` after approval.

**Status.** Accepted (founder, 2026-12-17). Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-30 \| Late partial payments are refunded in full (L3) \| Accepted \|` |
| §9.7 | after L2 (l.3211) | - | the L3 row above |
| §9.10 | 3292 | "Rules O1, U2, L2, D1, C1 (§9.7)" | "Rules O1, U2, L2, L3, D1, C1 (§9.7)" |

## Approval

- Approver: founder
- Recommended answer: approve (full refund; do not hold late part-payments).
- Decision: APPROVED by the founder as drafted (recommended answer accepted).
- Date: 2026-12-17
- Notes:
