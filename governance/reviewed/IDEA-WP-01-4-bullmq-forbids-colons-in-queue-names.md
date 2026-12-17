---
id: IDEA-WP-01-4
title: "BullMQ forbids colons in queue names and job ids used by the spec"
origin_role: sre-scale-engineer
work_package: WP-01
type: conflict
spec_refs: "§6.6 line 1547; §6.9 line 1745; §7.6; §13.6 rule 3"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-01-4 - BullMQ forbids colons in queue names and job ids used by the spec

## Problem

§6.6 line 1547: "One BullMQ queue per `phone_number_id`" and §6.9 line 1745 names them `outbound:*`. §6.9 also
enqueues with `jobId = wa_message_id` / `jobId = event.id`, and outbound idempotency keys look like
`KT-4821:payment_details:v1` (§7.6, §13.6 rule 3). BullMQ (v5/v6) throws "Queue name cannot contain :" and
"Custom Id cannot contain :" (it allows only exactly two colons, for legacy repeatable jobs).

## Proposal

- Physical queue names use `-`: `outbound-<phone_number_id>` (`outboundQueueName()` in `modules/platform/queue.ts`).
  `outbound:*` in the spec is read as a logical name.
- The BullMQ adapter encodes job ids reversibly (`:` -> `|`, `|` -> `||`) so domain keys keep their spec format
  everywhere else (DB columns, logs).
- Amend §6.9 table wording to `outbound-<phone_number_id>` and note the encoding.

## Impact on spec

- Sections/lines that would change: §6.6 line 1547, §6.9 line 1745 (naming only)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no (queue names are not in the contract)
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

bullmq 6.7.15 `dist/esm/classes/queue-base.js` line 23 and `job.js` lines 913-915 (installed package source).

## What I did meanwhile

Implemented as proposed (`GATE: IDEA-WP-01-4` in `modules/platform/queue.ts` and `queue-bullmq.ts`); unit test
"BullMQ job ids never contain ':' and stay unique".

## Recommendation

ALIGNED (technical-only wording fix).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

BullMQ rejects `:` in queue names and custom job ids, but the spec names queues `outbound:<phone_number_id>` and uses keys like `KT-4821:payment_details:v1` as job ids. Physical queues become `outbound-<phone_number_id>` and job ids are encoded reversibly. Verdict: **AMENDMENT** (wording errata in §6.2/§6.8/§6.9, lead engineer).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.2 | 1401 | Queue list includes `outbound:<phone_number_id>` |
| §6.6 | 1547 | One BullMQ queue per `phone_number_id` |
| §6.8 | 1603 | `enqueue outbound:<phone_number_id>` |
| §6.9 | 1712, 1745 | `jobId = wa_message_id`; queue `outbound:*` |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - queue names are not in the naming contract; domain keys (§7.6) keep their exact form in DB and logs | §0.9 l.135-144; §7.6 l.2475 |
| 4 | Owning section §0.6 | pass - §6 owns runtime; the change is naming of physical queues only | §6.2 l.1401; §6.9 l.1745 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - job ids are encoded reversibly, so `jobId = wa_message_id` / `event.id` dedupe still holds | §6.9 l.1712, l.1737 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - one queue per `phone_number_id` kept (per-number buckets, §11) | §6.6 l.1547 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - installed bullmq 6.7.15 source (queue-base.js l.23, job.js l.913-915) | package source |

### Reasoning

A library constraint, evidenced from the installed source, makes the spec's literal names impossible. The fix keeps the design (one queue per number, dedupe by job id) and keeps every domain key unchanged where it matters (DB columns, logs). Pure wording; technical only.

### Outcome actions

- [x] Errata item E2 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
