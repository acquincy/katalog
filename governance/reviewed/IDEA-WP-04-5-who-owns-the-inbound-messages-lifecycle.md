---
id: IDEA-WP-04-5
title: "Who owns the inbound_messages lifecycle after ingress"
origin_role: catalog-orders-engineer
work_package: WP-04
type: gap
spec_refs: "§6.9 lines 1710-1761, §6.8.1, §13.3 rule 2"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-38-conversation-core-clarifications.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-04-5 - Who owns the inbound_messages lifecycle after ingress

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Two parts of the spec cover the `inbound_messages` row, but neither says which module writes its status after ingress:
- §6.9 lines 1743 and 1750-1755 define the statuses (`done`, `dead`, `stale`) and the 24h and 10-minute rules.
- §13.3 rule 2 gives each table one writing module.

WP-02 (wa) inserts the row at ingress as `received`. The processing outcome is known only inside the conversation transaction:
- done (answered);
- stale (> 24h, not answered);
- ignored (unknown phone_number_id, §8.2 rule 1);
- dead (last retry failed).

## Proposal

State in §6.5 and §13.3 that:
- `wa` owns insert and parking;
- `conversation` owns the post-ingress lifecycle (`status`, `processed_at`, `attempts`, `error`), written in the same transaction as the state change and the replies.

This keeps "a duplicate job finds `done` and sends nothing" atomic.

## Impact on spec

- Sections/lines that would change: §6.5 module table, §13.3 rule 2 owner list
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

`modules/conversation/engine.test.ts` covers the following cases:
- duplicate, stale, ignored and dead-on-the-last-attempt;
- ingress dedupe plus the engine's `FINISHED` check.

## What I did meanwhile

`modules/conversation/engine.ts` (`GATE: IDEA-WP-04-5`) writes these statuses: done, stale and ignored inside the routing transaction, and dead in `processInboundJob` on the final attempt.

## Recommendation

AMENDMENT (ownership note). No schema change.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-38-conversation-core-clarifications.md · **Reviewer:** spec-keeper (G1)

### Summary

Nobody is named as the writer of `inbound_messages` after ingress. The build lets `conversation` write `status`, `processed_at`, `attempts` and `error` inside its routing transaction while `wa` inserts and parks. Verdict: **AMENDMENT** (lead engineer) with a counter-proposal: name **one** owner, `modules/wa`, and have the conversation call `wa`'s public API (`markInboundProcessed(tx, ...)`) inside its own transaction. Atomicity is the same and rule 2 needs no exception. The proposer's split ownership is the fallback if the lead engineer prefers it.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.3 r2 | 5184 | Only the owning module writes its tables |
| §6.9 | 1743, 1750-1755 | `done`, `dead`, `stale`; requeue sweeper |
| §8.2 r1 | 2641 | Unknown phone_number_id → drop + alert |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §13.3 r2 requires one writer per table; neither §6.5 nor §13.3 names the owner of `inbound_messages` | §13.3 l.5184; §6.5 l.1505-1507 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - "a duplicate job finds `done` and sends nothing" must stay atomic with the routing transaction | §6.9 l.1712; §13.6 r6 l.5381 |
| 8 | Module boundaries §13.3 | counter-proposal - one owner (`modules/wa`) with an API the conversation calls inside its transaction, instead of split ownership | §13.3 l.5183-5184 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - engine tests cover duplicate, stale, ignored, dead | modules/conversation/engine.test.ts |

### Reasoning

The same pattern was applied to IDEA-WP-02-4 (status merge moves into notify, which owns `outbound_messages`): one owner per table and module APIs that accept the caller's `tx`. Splitting a table's columns between two writers creates exactly the ambiguity rule 2 prevents, and the sweeper (`requeue-unprocessed`, in wa) reads the same status column. Calling a public API with `tx` keeps the atomicity the proposer rightly wants.

### Outcome actions

- [x] Item (b) in `governance/amendments/D-38-conversation-core-clarifications.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
