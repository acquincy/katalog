---
id: AMD-D-36
decision_id: D-36
from_idea: IDEA-WP-03-8
title: "Outbound rows are their own outbox: enqueue after commit, sweep the rest"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-36. Outbound rows are their own outbox: enqueue after commit, sweep the rest

**Context.** §13.6 r6 (l.5381) writes outbound rows in the business transaction; r9 (l.5391) forbids publishing to a queue from business code. Nothing says how a committed `outbound_messages` row reaches the outbound queue. `notify.send(req, { tx })` enqueues immediately, before the caller commits, so the job can run before the row is visible, or point at a rolled-back row (IDEA-WP-03-8).

**Decision.**
1. `notify.send({ tx })` writes the row in the caller's transaction and registers the enqueue as an **after-commit hook**; a rolled-back transaction enqueues nothing. Without `tx`, notify commits its own row and enqueues after that commit.
2. The outbound worker treats a missing row as retry-later for 3 attempts, then logs it as an orphan.
3. New sweeper `requeue-queued-outbound`, every 1 min: re-enqueue `outbound_messages` with `status = 'queued' AND wa_message_id IS NULL AND created_at < now() - interval '30 seconds'` (job id = row id + attempt, encoded per the BullMQ rule).
4. New invariant (§12.3): any `queued` outbound row older than 5 minutes pages.

**Consequences.**
- No double sends: the row's idempotency key and `wa_message_id` check still decide (§6.6 l.1546).
- Code: after-commit hook in `modules/platform` tx helper; register the repeatable job in `apps/worker`.
- Reliability: covers crash between commit and enqueue and Redis loss, the same way `requeue-unprocessed` covers inbound.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-36 \| Outbound rows are their own outbox \| Accepted \|` |
| §6.6 | 1546 | Idempotency row | add "The row is written in the caller's transaction and enqueued after commit; `requeue-queued-outbound` recovers rows whose enqueue was lost (D-36)." |
| §6.9 | 1751-1760 | sweeper table | add row `requeue-queued-outbound \| every 1 min \| outbound_messages queued, no wamid, older than 30 s` |
| §12.3 | after I2 (l.4624) | - | invariant "no `queued` outbound row older than 5 min" |

## Approval

- Approver: lead engineer
- Recommended answer: approve.
- Decision:
- Date:
- Notes:
