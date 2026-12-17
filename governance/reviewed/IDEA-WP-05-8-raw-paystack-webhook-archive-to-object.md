---
id: IDEA-WP-05-8
title: "Raw Paystack webhook archive to object storage not wired"
origin_role: payments-engineer
work_package: WP-05
type: gap
spec_refs: "§9.6 (3142)"
status: reviewed
verdict: ALIGNED
outcome: governance/BACKLOG.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-05-8 - Raw Paystack webhook archive to object storage not wired

## Problem

§9.6 line 3142: "The raw webhook body is also written to object storage (`webhooks/paystack/2026/12/17/<uuid>.json`,
private, 400-day lifecycle) before processing". There is no object-storage abstraction in the codebase yet
(R2 settings exist in config; modules/media is a placeholder), and §13.6 rule 4 forbids slow work in the webhook.

## Proposal

Add a `RawArchive.put(key, bytes)` port in modules/platform (R2 implementation + in-memory for tests), called from
the payments webhook route after the signature check, fire-and-forget with a bounded in-process retry, or from the
payments worker using the pending row's raw body. Owner: whoever builds the R2 client (WP-13 media) + WP-14.

## Impact on spec

- Sections/lines that would change: none (implementation of §9.6 as written); maybe say "before or right after".
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? audit/dispute evidence
- Stage (§4 / §14.3): Stage 1 (before live money)

## Evidence

n/a

## What I did meanwhile

The signed body's parsed JSON is persisted in `payments.raw` (`{source:'webhook', event, data}`) for every payment
event that maps to an account we issued, until verify overwrites it with the verified payload. Not the exact bytes.
`// GATE: IDEA-WP-05-8` in modules/payments/ingest.ts.

## Recommendation

ALIGNED (backlog item for WP-14), no spec change.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** none · **Outcome:** governance/BACKLOG.md · **Reviewer:** spec-keeper (G1)

### Summary

§9.6 requires the raw Paystack webhook body to be written to private object storage with a 400-day lifecycle before processing; there is no object-storage abstraction yet. Meanwhile the parsed JSON is kept in `payments.raw` until verify overwrites it. Verdict: **ALIGNED** - no spec change; backlog item in WP-14 that must land before the first live ₦ order.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §9.6 | 3142 | Raw body to object storage before processing, 400-day lifecycle |
| §9.14 | 3400 | `raw` = verified payload stored in `payments.raw` |
| §13.6 r4 | 5338 | Never block the webhook |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - implements §9.6 as written | §9.6 l.3142 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - archive port in `modules/platform`, R2 client shared with media | §6.5 l.1504, l.1513 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | dispute evidence - required before live money | §9.6 l.3142 |
| 13 | Reliability invariants §12.3 | rule 4 - the webhook must stay fast: archive after the signature check without blocking, or from the worker | §13.6 r4 l.5338; §9.6 l.3194 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | see reasoning | §0.8 l.123 |

### Reasoning

The idea asks only to implement what the spec says. The interim is a small deviation: `payments.raw` is meant for the verified payload, and the webhook copy is overwritten on verify, so today there is no exact-bytes evidence. That is acceptable in test mode only; the week-4 first live ₦100 order is the deadline.

### Outcome actions

- [x] BACKLOG: WP-14 includes the raw archive (`RawArchive.put`, R2 + in-memory), blocking for the first live order.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
