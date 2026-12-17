---
id: IDEA-WP-02-6
title: "Outbox relay trigger, consumer registry and per-aggregate ordering guard"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: improvement
spec_refs: "§6.9,§13.2,§13.6 r9"
status: reviewed
verdict: ALIGNED
outcome: docs/adr/0005-outbox-relay-trigger-and-ordering-guard.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-02-6 - Outbox relay trigger, consumer registry and per-aggregate ordering guard

## Problem

- §6.9 line 1737 defines what the relay does: `published_at IS NULL ORDER BY id LIMIT 500 FOR UPDATE SKIP LOCKED`, `jobId = event.id`, set `published_at`, consumers idempotent per `(event_id, consumer)` via Redis SETNX for 7 days.
- §13.2 line 5127 shows "queue outbox-relay -> events table -> fan-out to queues".
- The spec does not say:
  1. what triggers the poll (it is not in the §6.9 sweeper table, lines 1751-1760);
  2. how consumers are registered or fanned out;
  3. anything about ordering between events of one aggregate when a consumer job retries. With retries, `order.confirmed` could be handled before a retried `order.created`.

## Proposal

As built:

- **Trigger.** A 1-second `outbox-relay` entry in the scheduler (single instance), next to the §6.9 sweepers. It publishes each event to the `outbox-relay` queue (jobId `evt-<id>`).
- **Fan-out.** The worker's `outbox-relay` handler runs every consumer registered with `registerOutboxConsumer({ name, types, handle })`. A ledger key `outbox:<event_id>:<consumer>` (Redis `SET NX PX 7d`) records success, so a failing consumer is retried alone.
- **Ordering guard.** Before running consumer C on event N, the dispatcher checks that C finished the previous event of the same aggregate that it subscribes to. If not, the job is deferred with backoff. The guard expires 5 minutes after the predecessor was published (logged `outbox.order_guard.expired`), so a lost Redis ledger cannot stall an aggregate forever.
- **Lag alert.** `outbox.lag` is logged at error level when the oldest unpublished event is older than 60 s (§6.9 table, line 1749).

## Impact on spec

- Sections/lines that would change: §6.9 Outbox paragraph (add the trigger + ordering guard), sweeper table note.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no (no new tables, events or columns)
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1. Stage 2 may want an index `events (aggregate_type, aggregate_id, id)` for the guard query.

## Evidence

Internal spec lines. Behaviour is covered in `test/db/outbox-relay.test.ts`.

## What I did meanwhile

Built as described:

- `modules/platform/outbox-relay.ts` (`// GATE: IDEA-WP-02-6`)
- `apps/worker/handlers/outbox-relay.ts`
- the `outbox-relay` entry in `apps/worker/sweepers.ts`

## Recommendation

ALIGNED as an implementation detail, plus an ADR. The guard window (300 s) and the Stage 2 index are lead-engineer choices.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** docs/adr/0005-outbox-relay-trigger-and-ordering-guard.md · **Reviewer:** spec-keeper (G1)

### Summary

§6.9 defines what the outbox relay does but not what triggers it, how consumers register, or how ordering is kept per aggregate when a consumer retries. The build adds a 1-second scheduler trigger, a consumer registry with a per-(event, consumer) ledger, and a per-aggregate ordering guard (expires after 5 minutes). Verdict: **ALIGNED** as an implementation of §6.9, recorded as an ADR - **with one required fix**: the ledger key must use the §7.6 name `evt:<consumer>:<event_id>`, not `outbox:<event_id>:<consumer>`.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.9 | 1737 | Relay query, `jobId = event.id`, consumers idempotent via Redis SETNX 7 days |
| §6.9 | 1749 | outbox queue: infinite attempts, alert if lag > 60 s |
| §7.6 | 2479 | Outbox consumption key `evt:<consumer>:<event_id>` |
| §13.2 | 5127 | `queue outbox-relay -> events table -> fan-out` |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | FAIL (fixable) - the consumer ledger key is `outbox:<event_id>:<consumer>`; §7.6 names it `evt:<consumer>:<event_id>` | §7.6 l.2479; modules/platform/outbox-relay.ts l.41 |
| 4 | Owning section §0.6 | pass - §6.9 owns the relay; trigger, registry and guard fill gaps without contradicting it | §6.9 l.1737, l.1749 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - consumers idempotent per (event_id, consumer); exactly-once effects still rely on domain CAS | §6.9 l.1737 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - lag alert > 60 s implemented | §6.9 l.1749 |
| 14 | Scale path §11 | note - Stage 2 index `events (aggregate_type, aggregate_id, id)` for the guard query | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - test/db/outbox-relay.test.ts (duplicates, crash between publish and mark, ordering) | - |

### Reasoning

The trigger and registry are pure implementation. The ordering guard is an addition that only makes delivery safer; because it expires, it cannot stall an aggregate, and the domain CAS still protects exactly-once effects. The reviewer found an untracked naming deviation while checking the code: §7.6 is the canonical key list (§13.6 r3 l.5326), and the implementation changed both prefix and segment order without filing it. That is a blocking fix for the WP-02 audit, not a reason to reject the idea. Note for IDEA-WP-05-2: the guard keys on (aggregate_type, aggregate_id), so events for one order must share the `order` aggregate to stay ordered.

### Outcome actions

- [x] ADR drafted: `docs/adr/0005-outbox-relay-trigger-and-ordering-guard.md`.
- [x] BACKLOG: gate follow-up GF-05 (rename the ledger key to `evt:<consumer>:<event_id>`; blocking for the WP-02 audit).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
