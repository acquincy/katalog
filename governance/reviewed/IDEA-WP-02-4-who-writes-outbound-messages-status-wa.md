---
id: IDEA-WP-02-4
title: "Who writes outbound_messages status - wa ingress or notify"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: conflict
spec_refs: "§13.3 r2,§13.6 r5,§6.8.1,§6.9"
status: reviewed
verdict: ALIGNED
outcome: governance/BACKLOG.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-02-4 - Who writes outbound_messages status - wa ingress or notify

## Problem

- WP-02 is assigned the forward-only status merge into `outbound_messages` (WP-02.md scope; §6.9 lines 1722-1735; §6.8.1 step 17 "wa-status jobs -> forward-only update of status_rank").
- §13.3 rule 2 (line 5184): "Only the owning module writes its tables."
- §13.6 rule 5 item 5 (line 5369): `notify.send()` "records the returned `wamid` and later the delivery status and pricing". This makes `modules/notify` the owner of `outbound_messages`.
- So a `modules/wa` function writing status columns crosses the boundary.

## Proposal

Confirm one of these:

- **(a)** The status merge is part of the webhook side and `modules/wa` may update `status`, `status_rank`, `*_at`, `error_code`, `pricing_category` and `billable` on `outbound_messages`. This is a documented exception to rule 2.
- **(b)** Move `applyStatusUpdate` into `modules/notify` (`notify.recordStatus(update)`), and have the `wa-status` worker call notify.

## Impact on spec

- Sections/lines that would change: §13.3 rule 2 (exception list) or §6.5/§6.9 wording.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? message cost data only (R5 pricing)
- Stage (§4 / §14.3): Stage 1

## Evidence

Internal spec lines only.

## What I did meanwhile

I built it in `modules/wa/status-merge.ts`: pure `mergeStatus` plus `applyStatusUpdate`, with the §6.9 SQL verbatim (`// GATE: IDEA-WP-02-4`). The `apps/worker/handlers/wa-status.ts` handler is wiring only. If (b) is chosen, notify can re-export or move the function unchanged.

## Recommendation

ALIGNED with (b) as the end state. It is a one-file move once WP-03's notify module settles. Lead engineer decides.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** none · **Outcome:** governance/BACKLOG.md · **Reviewer:** spec-keeper (G1)

### Summary

The forward-only status merge into `outbound_messages` was built in `modules/wa`, but rule 5 makes `notify` the module that records delivery status, and rule 2 allows only the owning module to write its tables. Verdict: **ALIGNED with option (b)** - the spec already decides this: move `applyStatusUpdate` into `modules/notify` (`notify.recordStatus(update)`), and the `wa-status` worker calls notify. Option (a), a documented exception to rule 2, is **rejected** (§13.3 l.5184). No KATALOG.md change.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.3 r2 | 5184 | Only the owning module writes its tables |
| §13.6 r5 | 5363-5371 | `notify.send()` records the wamid "and later the delivery status and pricing" |
| §6.9 | 1722-1735 | Forward-only status SQL |
| §6.8.1 | 1610 | `wa-status jobs -> forward-only update of status_rank` |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §13.6 r5 (item 5) makes notify the owner of `outbound_messages` status; §13.3 r2 single writer | §13.6 r5 l.5369; §13.3 l.5184 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | FAIL today - `modules/wa` writes `outbound_messages`; option (b) fixes it, option (a) is rejected | §13.3 r2 l.5184; §6.5 l.1522 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec lines | - |

### Reasoning

There is no real conflict to resolve: §6.9 says *what* the update does; §13.6 rule 5 says *who* records it. Agents must not create table-ownership exceptions when the spec names an owner. The move is mechanical (the proposer says the function moves unchanged). It is a blocking finding for the WP-02/WP-03 conformance review until done.

### Outcome actions

- [x] BACKLOG: gate follow-up GF-04 (move status merge to notify; blocking for the WP-02/WP-03 audit).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
