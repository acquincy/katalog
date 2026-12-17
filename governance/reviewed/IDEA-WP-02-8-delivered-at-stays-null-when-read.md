---
id: IDEA-WP-02-8
title: "delivered_at stays NULL when read arrives before delivered"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: improvement
spec_refs: "§6.9,§12.4,F31"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-02-8 - delivered_at stays NULL when read arrives before delivered

## Problem

The §6.9 status SQL (lines 1724-1732) sets `delivered_at` only when the incoming status is `delivered`. Meta delivers statuses out of order (F30), so this can happen:

1. `read` arrives first. The rank moves to 3.
2. The late `delivered` is refused (`status_rank < 3` is false), so `delivered_at` stays NULL forever.

§12.4 (line 4666) wants "how long until the seller actually *received* the order card" as one query. It undercounts exactly the fast readers.

## Proposal

When `read` (or `played`) lands, also fill `delivered_at = COALESCE(delivered_at, <ts>)`, since read implies delivered. Optionally also accept the late `delivered` callback to fill `delivered_at` only (not the status) when it is still NULL.

## Impact on spec

- Sections/lines that would change: §6.9 SQL block.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no (observability)
- Stage (§4 / §14.3): Stage 1

## Evidence

Internal spec lines.

## What I did meanwhile

I implemented the §6.9 SQL verbatim, plus `COALESCE` fills of `sent_at` / `failed_at`, which are §7.2 columns the SQL omits. The comment `// GATE: IDEA-WP-02-8` is in `modules/wa/status-merge.ts`.

## Recommendation

ALIGNED (technical, lead engineer). It is a two-line SQL change once approved.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

The §6.9 status SQL sets `delivered_at` only on a `delivered` status, so when `read` arrives first the late `delivered` is refused and `delivered_at` stays NULL forever - undercounting the §12.4 "time until the seller received the order card" metric. Verdict: **AMENDMENT** (technical errata, lead engineer): `read`/`played` also fill `delivered_at` if still NULL (read implies delivered), and the `sent_at`/`failed_at` fills the build already added are written into the spec SQL.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.9 | 1724-1732 | Forward-only UPDATE; fills only `delivered_at` and `read_at` |
| §7.2 | 2142 | `sent_at`, `delivered_at`, `read_at`, `failed_at` columns |
| F31 | 1317 | Keep the furthest status; never overwrite failed |
| §12.4 | 4666 | Receipt latency as one query |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - uses existing §7.2 columns `sent_at`, `delivered_at`, `read_at`, `failed_at` | §7.2 l.2142 |
| 4 | Owning section §0.6 | pass - §6.9 owns the SQL; F31 (never downgrade, never overwrite failed) is kept | §6.9 l.1724-1732; F31 l.1317 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | pass - improves R5 cost/receipt measurement; no messages added | §5.3 R5 l.1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec lines; F30 says deliveries arrive out of order | F30 l.1316 |

### Reasoning

Correct and small. The build also deviated from "verbatim" by filling `sent_at`/`failed_at`; those columns exist and the spec SQL simply forgot them, so the errata records both. Accepting a late `delivered` to fill only the timestamp is not adopted: it needs a second statement and the read-time approximation is good enough for the metric.

### Outcome actions

- [x] Errata item E6 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
