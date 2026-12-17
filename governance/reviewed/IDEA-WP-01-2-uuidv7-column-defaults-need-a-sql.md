---
id: IDEA-WP-01-2
title: "uuidv7() column defaults need a SQL function on PostgreSQL 16/17"
origin_role: sre-scale-engineer
work_package: WP-01
type: gap
spec_refs: "§7.1 line 1766; §7.2 lines 1801-2182"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-01-2 - uuidv7() column defaults need a SQL function on PostgreSQL 16/17

## Problem

§7.1 line 1766: "Use `uuidv7()` on PostgreSQL 18+; on 16/17 the app generates it (`modules/platform/ids.ts`)."
But the §7.2 DDL gives every table `DEFAULT uuidv7()` (e.g. line 1801), and §13.1 / §13.4 pin PostgreSQL 16
(docker-compose `postgres:16`). On PG16/17 (and PGlite, which is PG17) `uuidv7()` does not exist, so the
verbatim DDL fails at `CREATE TABLE shops`.

## Proposal

Migration 0001 defines `public.uuidv7()` in SQL (48-bit ms timestamp over `gen_random_uuid()`, version
nibble set to 7) before the verbatim DDL. On PG18+ the built-in `pg_catalog.uuidv7()` resolves first, so the
function is inert there. The app keeps generating ids in `ids.ts` for the rows it inserts, as §7.1 says.
Amend §7.1 to say: "0001 defines a SQL `uuidv7()` so column DEFAULTs work on 16/17."

## Impact on spec

- Sections/lines that would change: §7.1 line 1766 (one sentence)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no - no table, column or type changes
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1, week 1

## Evidence

`test/db/migrations.test.ts` - "uuidv7() column defaults produce version-7 ids" passes on PGlite.

## What I did meanwhile

Implemented as proposed: `db/migrations/0001_init.sql` adaptation A1 (`GATE: IDEA-WP-01-2`), and in
`modules/platform/ids.ts`.

## Recommendation

ALIGNED (clarifying sentence in §7.1, technical-only, lead-engineer approval).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

§7.1 says the app generates UUIDv7 on PostgreSQL 16/17, but the §7.2 DDL uses `DEFAULT uuidv7()` on every table, which fails on 16/17 (and on PGlite). Migration 0001 defines a SQL `uuidv7()` so the verbatim DDL applies. Verdict: **AMENDMENT** (one clarifying sentence in §7.1, technical errata, lead engineer).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.1 | 1766 | `uuidv7()` on PG18+; on 16/17 the app generates it |
| §7.2 | 1801 | `id uuid PRIMARY KEY DEFAULT uuidv7()` |
| §13.4 | 5199 | Local Postgres 16 |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no column or type changes; `uuidv7()` default kept verbatim | §7.2 l.1801 |
| 4 | Owning section §0.6 | pass - §7.1/§7.2 own names and ids; the fix makes the verbatim DDL apply | §7.1 l.1766 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - PG18 built-in takes precedence, so the shim is inert after upgrade | §7.1 l.1766 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - migration test proves version-7 ids on PGlite (PG17) | test/db/migrations.test.ts |

### Reasoning

The spec contradicts itself: a DDL that only runs on PG18 next to a stated PG16 target. Defining the function keeps every name and the DDL text unchanged, and the app still generates ids for rows it inserts, as §7.1 says. This is a technical-only clarification; it changes no behaviour, names or money.

### Outcome actions

- [x] Errata item E1 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
