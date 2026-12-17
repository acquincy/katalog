---
id: IDEA-WP-03-8
title: "notify.send inside a caller transaction enqueues before commit"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: risk
spec_refs: "§6.6, §6.9, §13.6 rule 3"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-36-outbound-rows-are-their-own-outbox.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-03-8 - notify.send inside a caller transaction enqueues before commit

## Problem

`notify.send(req, {tx})` lets a caller insert the `outbound_messages` row inside its own transaction (e.g. order transition + message atomically, §6.6/§13.6 rule 3). But the queue job is enqueued immediately, before the caller commits. If the job runs before commit it cannot see the row; if the caller rolls back, the job points at nothing. With BullMQ these are real races. The spec does not say how outbound sends are made durable relative to a business transaction (the outbox in §6.9 covers domain events, not outbound rows).

## Proposal

Treat the `outbound_messages` row as its own outbox: (a) the outbound worker retries a missing row a few times (RetryLater) and then drops the job as orphaned; (b) add a `requeue-queued-outbound` repeatable job (every minute) that re-enqueues `status='queued' AND wa_message_id IS NULL AND created_at < now() - 30s` rows with a fresh jobId. Add it to the §6.9 job list next to `requeue-unprocessed`. Alternatively, have callers that pass `tx` call send after commit (simpler but loses atomicity).

## Impact on spec

- Sections/lines that would change: §6.9 (jobs list), §6.6 (send durability note)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? adds one job name
- Money, message budget (§5.3) or security (§10) touched? no (idempotency key still prevents a double send)
- Stage (§4 / §14.3): 1

## Evidence

Code reasoning; PGlite tests cover the duplicate/requeue paths.

## What I did meanwhile

Implemented (a) in `processOutboundJob` (missing row -> RetryLater for the first 3 attempts, then `orphan`) and `notifier.requeueQueued(olderThanMs, limit)` for (b) (`// GATE: IDEA-WP-03-8` in `modules/notify/notifier.ts`). The repeatable job is NOT registered yet - the scheduler wiring is WP-02/SRE territory and waits for this decision.

## Recommendation

AMENDMENT: add `requeue-queued-outbound` to §6.9; then register it in apps/worker.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-36-outbound-rows-are-their-own-outbox.md · **Reviewer:** spec-keeper (G1)

### Summary

`notify.send(req, {tx})` writes the `outbound_messages` row in the caller's transaction but enqueues the job immediately, before commit: the job may not see the row, or the caller may roll back. Verdict: **AMENDMENT** (lead engineer): treat the outbound row as its own outbox - enqueue after commit, keep the "missing row → retry, then orphan" worker rule, and add a `requeue-queued-outbound` sweeper plus an alert as the safety net.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.6 r6 | 5376-5382 | `writeEffects(tx, effects)` - outbox rows + outbound rows in the same transaction |
| §13.6 r9 | 5391 | Never publish to a queue directly from business code |
| §6.6 | 1546 | Idempotency by `outbound_messages.idempotency_key` |
| §6.9 | 1751-1760 | Sweeper table |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | adds one job name `requeue-queued-outbound` (not a contract name) | §6.9 l.1751-1760 |
| 4 | Owning section §0.6 | §6.9 owns retries and sweepers; §13.6 r6 already writes outbound rows in the business transaction; r9 forbids publishing to a queue from business code | §13.6 r6 l.5381; r9 l.5391 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - the outbound idempotency key still prevents a double send | §7.6 l.2475 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | needs an invariant/alert for `queued` rows older than a few minutes (order-card I2 covers only one intent) | §12.3 l.4620-4624 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - code reasoning; PGlite tests cover duplicate and requeue paths | modules/notify/notifier.test.ts |

### Reasoning

The spec already makes outbound rows transactional with the business change (rule 6) and forbids publishing from business code (rule 9) but never says how those rows reach the queue. Enqueuing inside the transaction is exactly the race rule 9 exists to avoid. The reviewer strengthens the proposal: enqueue in an after-commit hook (so the normal path is fast and never races) and keep the sweeper only as crash recovery; the proposer's alternative "callers send after commit" is rejected because it loses atomicity. The `requeueQueued()` function exists; registering the job waits on approval.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-36-outbound-rows-are-their-own-outbox.md`.
- [x] BACKLOG: gate follow-up GF-07 (after-commit enqueue + register `requeue-queued-outbound` once approved).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
