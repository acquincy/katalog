---
id: IDEA-WP-04-7
title: "State tables lack any-state edges for deep link and cancel"
origin_role: catalog-orders-engineer
work_package: WP-04
type: gap
spec_refs: "§7.4 lines 2327-2378, §8.6, §8.1 line 2359"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-38-conversation-core-clarifications.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-04-7 - State tables lack any-state edges for deep link and cancel

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The §7.4 transition tables (lines 2327-2346 customer, 2363-2375 seller) do not list some edges that the rest of the spec requires.

**Customer table.** Three edges are missing:
1. A deep link or `prd:view` from any state goes to VIEWING_PRODUCT. §8.1 line 2359 calls deep links "non-blocking", and a customer in AWAITING_PAYMENT can open another product.
2. `cancel` from any customer state goes to IDLE (§8.6 "cancel: back to IDLE, cart kept").
3. idle_timeout applies only to VIEWING_PRODUCT, CHOOSING_VARIANT and CHOOSING_QTY (§8.9 30 minutes). The table does not say which states are exempt.

**Seller table.** The table has no `cancel` edge for ONBOARDING_NAME or ONBOARDING_PIN, so what "cancel" means during onboarding is undefined.

## Proposal

1. Add wildcard rows `* --deep_link/open_product--> VIEWING_PRODUCT` and `* --cancel--> IDLE` to the customer table, plus the 3-state idle list.
2. For sellers, `cancel` during onboarding abandons onboarding: seller_state becomes NULL, active_persona becomes customer, and no shop is created. WP-06 may refine this.

## Impact on spec

- Sections/lines that would change: §7.4 tables, §8.6 cancel row
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no (no new state names)
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

`modules/conversation/router.test.ts` covers the following:
- every (state, event) pair is either listed or rejected;
- cancel keeps carts and orders;
- the idle-reset tests.

## What I did meanwhile

`modules/conversation/states.ts` and `router.ts` (`GATE: IDEA-WP-04-7`) implement exactly the proposal. Unlisted pairs are rejected, and the router never applies a rejected transition.

## Recommendation

AMENDMENT to §7.4 (wildcard rows written out).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-38-conversation-core-clarifications.md · **Reviewer:** spec-keeper (G1)

### Summary

The §7.4 tables lack edges the rest of the spec requires: a deep link from any customer state (l.2359), `cancel` from any state (§8.9 hard reset, l.2921), which states have the 30-minute idle timeout, and what `cancel` means during seller onboarding. Verdict: **AMENDMENT** (lead engineer with product-conversation-designer): write the wildcard rows into the owning tables.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.4 | 2327-2346 | Customer state diagram (idle only on VIEWING_PRODUCT, CHOOSING_VARIANT, CHOOSING_QTY) |
| §7.4 | 2359 | AWAITING_CONFIRMATION / AWAITING_PAYMENT are non-blocking |
| §7.4 | 2363-2377 | Seller diagram; order actions work in any seller state |
| §8.9 | 2921 | Hard reset: `cancel` from any state → IDLE, never deletes carts/orders/products |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no new state names | §0.9 l.141-142 |
| 4 | Owning section §0.6 | §7.4 owns the state machines; the missing edges are already stated elsewhere (l.2359 non-blocking deep links; §8.9 l.2921 hard reset) but not in the owning tables | §0.6 l.104; §7.4 l.2327-2377 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - router tests reject every unlisted (state, event) pair | modules/conversation/router.test.ts |
| 16 | Evidence quality §0.8 | pass - spec text | - |

### Reasoning

Most of the proposal is already in the spec, just not in the owning tables, which is why the codec/router author had to infer it. Writing it into §7.4 makes the pure state machine (rule 7) testable against one source. The seller-onboarding `cancel` is the only new behaviour: the amendment proposes that `cancel` pauses onboarding (state cleared, persona customer) and that the `onboarding` shop row and its reserved codes stay so "start shop" resumes; releasing unused codes is left to WP-06.

### Outcome actions

- [x] Item (c) in `governance/amendments/D-38-conversation-core-clarifications.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
