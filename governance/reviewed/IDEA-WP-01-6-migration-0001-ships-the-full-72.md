---
id: IDEA-WP-01-6
title: "Migration 0001 ships the full §7.2 DDL, not only the WP-01 core tables"
origin_role: sre-scale-engineer
work_package: WP-01
type: scope
spec_refs: "§7.2 lines 1776-2230; governance/work/WP-01.md"
status: reviewed
verdict: ALIGNED
outcome: governance/BACKLOG.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-01-6 - Migration 0001 ships the full §7.2 DDL, not only the WP-01 core tables

## Problem

`governance/work/WP-01.md` scopes migration 0001 to the core tables (`shops`, `sellers`, `customers`,
`conversations`, `inbound_messages`, `outbound_messages`, `events`, `audit_log`) and lists product/order/payment
tables as WP-06/WP-10/WP-14. The WP-01 build instruction asked for the FULL §7.2 DDL (lines 1776-2230) in 0001 and
a seed with products P1..P12, which needs `products` and `variants`.

## Proposal

Ship the whole §7.2 DDL in 0001 (done). Owning WPs then add behaviour, not tables; table ownership for writes
(§13.3 rule 2) is unchanged. Update WP-01.md scope and WP-06/10/14 "tables" wording accordingly. Any column change
those WPs need is a new forward-only migration (§13.8).

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; governance/work/WP-01.md (and BACKLOG notes)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no - DDL copied verbatim between markers
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

`test/db/migrations.test.ts` checks the table list equals the §0.9 contract exactly and spot-checks columns/enums.

## What I did meanwhile

0001 contains §7.2 lines 1779-2210 verbatim between `BEGIN/END §7.2 VERBATIM` markers (`GATE: IDEA-WP-01-6`).

## Recommendation

ALIGNED (governance scope note only).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** none · **Outcome:** governance/BACKLOG.md · **Reviewer:** spec-keeper (G1)

### Summary

Migration 0001 contains the whole §7.2 DDL rather than only the week-1 core tables, because the seed needs `products` and `variants`. Later WPs add behaviour and forward-only migrations, not tables. Verdict: **ALIGNED** - no KATALOG.md change; the backlog wording for WP-06/WP-10/WP-14 is updated.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.2 | 1776-2230 | Full DDL |
| §13.3 r2 | 5184 | Only the owning module writes its tables |
| §13.8 | 5555 | Forward-only, expand/contract migrations |
| §14.3 | 5635 | Week-1 core tables |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - DDL copied verbatim between markers; table list tested equal to §0.9 | §0.9 l.137; §7.2 l.1776-2230 |
| 4 | Owning section §0.6 | pass - §7.2 owns the DDL; WP scoping is governance, not spec | §0.6 l.103 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - write ownership (§13.3 rule 2) unchanged: a table existing early does not let a module write it | §13.3 l.5184 |
| 9 | Stage fit §4 / §14.3 | pass - §14.3 lists the week-1 core tables as a minimum; shipping the rest early adds no behaviour | §14.3 l.5635 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - migration test checks the table list | test/db/migrations.test.ts |

### Reasoning

The DDL is the naming contract; shipping it whole, verbatim, is the most conforming option. The risk to watch is that an early table invites early writes from the wrong module; the dependency-cruiser boundary rules and code review cover that. Any column change later is a new forward-only migration.

### Outcome actions

- [x] BACKLOG updated: WP-01 note and WP-06/WP-10/WP-14 "tables exist since 0001; WP adds behaviour + forward-only migrations".
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
