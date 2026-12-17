---
id: IDEA-WP-05-9
title: "Partial payment arriving after expiry has no 9.7 row"
origin_role: payments-engineer
work_package: WP-05
type: gap
spec_refs: "§9.7 (3204-3215),§7.3 (2248-2249)"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-30-late-partial-payment-rule-l3.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder
approved: "2026-12-17 by founder; applied in KATALOG.md 1.1"
---

# IDEA-WP-05-9 - Partial payment arriving after expiry has no 9.7 row

## Problem

§9.7 table (lines 3204-3215) covers U1 (underpaid, before expiry), U2 (underpaid then the top-up never comes ->
expired + refund R), and L1/L2 (late payment covering the order). It has no row for a payment that arrives after
the order is `expired` and, together with earlier payments, still does not cover `T`.

## Proposal

Treat it as U2's outcome: the order stays `expired`, everything received (R) is refunded (auto if >= ₦200, offered
below), flags `underpaid` + `late_payment`, customer told the order expired and the money is coming back.

## Impact on spec

- Sections/lines that would change: §9.7 table (add row "L3 late partial").
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? money (refund rule) - yes
- Stage (§4 / §14.3): Stage 1

## Evidence

Spec table.

## What I did meanwhile

`decideMatch` returns rule `U2`, orderAction `none`, refund R ('expired_underpaid'). `// GATE: IDEA-WP-05-9` in
modules/payments/matching.ts. Unit test "late partial payment".

## Recommendation

AMENDMENT (founder - money rule, minor).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder · **Outcome:** governance/amendments/D-30-late-partial-payment-rule-l3.md · **Reviewer:** spec-keeper (G1)

### Summary

§9.7 has no row for a payment that arrives after the order has `expired` and, with earlier payments, still does not cover the total. The build treats it like U2: order stays `expired`, everything received is refunded (automatic if ≥ ₦200, offered below), flags underpaid + late payment. Verdict: **AMENDMENT** - add row **L3** to §9.7; money rule, so the **founder** approves.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §9.7 | 3200-3219 | Rule zero; E1-F1 rows; auto-refund thresholds |
| §7.3 | 2248-2249 | `expired → paid` / `expired → refunded` only for late payments that cover the order |
| §9.10 | 3292 | Automatic refunds for O1, U2, L2, D1, C1 |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §9.7 owns matching rules; the table has no row for a partial payment after expiry | §9.7 l.3204-3215 |
| 5 | Money as kobo / LLM never decides money | pass - integer kobo; refund thresholds from §9.7 (auto ≥ ₦200) | §9.7 l.3219 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | one message to each party, same as U2 | §5.3 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | rule zero satisfied - money ends in an automatic refund or the ops queue | §9.7 l.3200 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec table | - |

### Reasoning

Without a rule, the money would sit in limbo, which violates rule zero. Refunding in full is the same outcome as U2 and needs no new state (the order is already `expired`; no transition happens, so no event; messages are outbound intents per §7.2 l.2213). An alternative the founder may prefer - hold the late part-payment and invite a top-up - is not recommended: the part-payment has already settled towards the seller's subaccount while no stock is reserved and the order is expired, so the customer would be left with money out and no order. §9.10's automatic-refund list gains L3.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-30-late-partial-payment-rule-l3.md` (awaiting founder).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
