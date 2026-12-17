---
id: IDEA-WP-05-10
title: "WP-05 built the webhook route, verify worker and matching that WP-05.md lists as WP-14"
origin_role: payments-engineer
work_package: WP-05
type: scope
spec_refs: "§14.3 (5629-5645),governance/work/WP-05.md"
status: reviewed
verdict: ALIGNED
outcome: governance/BACKLOG.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-05-10 - WP-05 built the webhook route, verify worker and matching that WP-05.md lists as WP-14

## Problem

`governance/work/WP-05.md` lists "webhook route wiring to orders, matching rules (WP-14)" as out of scope, and
BACKLOG WP-14 owns "webhook (legacy + v2 signatures), `/transaction/verify`, amount matching, under/over flags, late
payment". The WP-05 build assignment from the orchestrator asked WP-05 to build the webhook route, the payments
worker with the verify double-check and §9.7 matching (order transitions behind an interface).

## Proposal

Record that these pieces exist (modules/payments ingest.ts, verify.ts, matching.ts; apps/web/routes/webhooks.payments.ts;
apps/worker/handlers/payments.ts) and narrow WP-14 to: issue-account consumer of `order.confirmed` (+ circuit breaker),
the real `OrdersPaymentPort` with WP-10, [I've paid] verify, refunds (§9.10), raw archive (IDEA-WP-05-8), live test
with real phones.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; BACKLOG.md WP-14 scope.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1, week 1 vs week 4

## Evidence

governance/work/WP-05.md "Out of scope"; BACKLOG.md WP-14 row.

## What I did meanwhile

Built them as assigned; nothing is marked paid until modules/orders registers the port. Build notes in WP-05.md.

## Recommendation

ALIGNED (backlog update by spec-keeper).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** none · **Outcome:** governance/BACKLOG.md · **Reviewer:** spec-keeper (G1)

### Summary

WP-05 built the payments webhook route, the verify worker and §9.7 matching, which BACKLOG assigns to WP-14, because the build instruction asked for them. Verdict: **ALIGNED** - Stage 1 scope built early, behind a port that refuses to mark anything paid; BACKLOG narrows WP-14 to what remains.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §14.3 | 5635, 5638 | Week 1 spike; week 4 payments live path |
| §9.5-§9.7 | 3057-3222 | Confirm → PAID, webhook verification, matching |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §9 content built as written; only the week assignment moved | §9.5-§9.7 l.3057-3222 |
| 5 | Money as kobo / LLM never decides money | pass - nothing is marked paid until orders registers the port; matching is a pure function over kobo | §9.7 l.3202 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1 scope; built in week 1 instead of week 4; §0.4 l.80 still puts the spike first | §14.3 l.5638 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | integration tests on real Postgres (concurrent payments) still required before WP-14 is done (IDEA-WP-01-1) | §13.9 l.5582 |
| 16 | Evidence quality §0.8 | see reasoning | §0.8 l.123 |

### Reasoning

No spec rule is broken by building earlier, and the safety rail (default port throws, jobs retry) is right. Two cautions: the work rests on the unproven split (IDEA-WP-05-1), and work-package scope was changed by the orchestrator's instruction rather than by updating the WP file first - a process gap noted in the week-1 report. WP-14 keeps: issue-account consumer of `order.confirmed` with circuit breaker, the real `OrdersPaymentPort` with WP-10, [I've paid] verify, refunds (§9.10), raw archive (IDEA-WP-05-8), the D-34 event fix, real-Postgres concurrency tests, and the live test with real phones.

### Outcome actions

- [x] BACKLOG: WP-14 row narrowed and annotated.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
