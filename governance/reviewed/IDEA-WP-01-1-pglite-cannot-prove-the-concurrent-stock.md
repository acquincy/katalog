---
id: IDEA-WP-01-1
title: "PGlite cannot prove the concurrent stock case required by the DoD"
origin_role: spec-keeper
work_package: WP-01
type: conflict
spec_refs: "§13.7,§13.9,§13.8"
status: reviewed
verdict: ALIGNED
outcome: docs/adr/0001-pglite-local-database-tests.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-01-1 - PGlite cannot prove the concurrent stock case required by the DoD

## Problem

The spec requires real Postgres for money and stock tests:

- §13.7 line 5426: integration layer is "Module + real Postgres + Redis … Vitest + Docker service containers", target "all money/stock paths".
- §13.9 line 5582: "Any money or stock path has an integration test against real Postgres, including the concurrent case."
- §13.8 line 5553: CI stage "integration tests - Postgres + Redis containers".

The development environment has no running Docker daemon and no local Postgres/Redis. The build plan therefore
runs database tests on `@electric-sql/pglite` (in-process Postgres) and uses in-memory queue/bucket/lock
implementations. PGlite is a single-connection, single-process engine: two transactions cannot truly run in
parallel, so `pg_advisory_xact_lock` contention, `SELECT … FOR UPDATE` blocking and the oversell race on the last
unit (§7.5) cannot be demonstrated on it. A local green run would therefore not satisfy the "concurrent case" in §13.9.

## Proposal

1. Keep §13.7/§13.9 unchanged as the bar for CI and for "done" on money/stock WPs (WP-10, WP-14, WP-15).
2. Locally: PGlite tests apply the real migrations and cover correctness, idempotency (unique constraints) and
   deterministically interleaved transaction sequences; tests that need true concurrency are tagged
   `requires-real-pg` and **skip with a clear reason** when `DATABASE_URL` is unreachable.
3. A money/stock WP cannot be marked done by the spec-auditor until the `requires-real-pg` suite has passed at
   least once against real Postgres 16 (CI service container or `docker-compose.yml`), with output attached to the audit report.
4. Record the PGlite choice as an ADR in `docs/adr/` (engineering-only, §0.7.2).

## Impact on spec

- Sections/lines that would change: none if ALIGNED + ADR; optionally a one-line note in §13.7 naming PGlite for the local unit/integration tier.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? money test evidence only; no behaviour change.
- Stage (§4 / §14.3): Stage 1, week 1 foundation; matters from week 3 (WP-10).

## Evidence

Environment facts given to the governance group on 2026-12-17: Docker CLI installed, daemon not running; no local
Postgres or Redis. PGlite runs Postgres as WASM in a single process with one connection.

## What I did meanwhile

WP-01, WP-04 and qa-engineer instructions require PGlite tests plus clean skips for real-PG tests, and the
spec-auditor treats a skipped concurrency test without a real-PG run as NON-CONFORMING for money/stock WPs.
Code using the split should carry `// GATE: IDEA-WP-01-1`.

## Recommendation

ALIGNED with an ADR (lead-engineer approval): the spec's bar stays; PGlite is a local tool, not a replacement for
the real-Postgres concurrent test. Reviewer must not be the proposer (spec-keeper filed this) - lead engineer reviews.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** docs/adr/0001-pglite-local-database-tests.md · **Reviewer:** spec-keeper (G1)

### Summary

PGlite cannot run two transactions in parallel, so the concurrent oversell case required by §13.9 cannot be proven locally. The idea keeps the spec bar unchanged: PGlite is a local tool, tests that need real concurrency are tagged `requires-real-pg` and skip cleanly, and no money or stock work package can be marked done until that suite has passed against real Postgres 16. Verdict: **ALIGNED** - this is how the spec is met in this environment, not a change to it. Recorded as an ADR for the lead engineer.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.7 | 5426 | Integration layer = module + real Postgres + Redis, all money/stock paths |
| §13.8 | 5553 | CI stage "integration tests - Postgres + Redis containers" |
| §13.9 | 5582 | Money/stock path needs a real-Postgres integration test, including the concurrent case |
| §14.3 | 5637 | Week 3: concurrent checkout on the last unit never oversells |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §13.7 (tooling/process, §0.6 l.109) owns the test layers; the idea keeps them | §13.7 l.5426; §13.9 l.5582 |
| 5 | Money as kobo / LLM never decides money | pass - strengthens evidence for money paths; no behaviour change | §13.9 l.5582 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - this idea defines how the no-Docker rule meets the DoD | §13.7 l.5426 |
| 16 | Evidence quality §0.8 | pass - environment fact (no Docker daemon) recorded 2026-12-17; PGlite single-connection limit is a documented property of the library | §0.8 l.123 |

### Reasoning

Nothing in the idea lowers the bar: the concurrent case still has to be shown on real Postgres, and a skipped test counts as missing evidence (NON-CONFORMING) for WP-10, WP-14 and WP-15. That matches governance/README.md §2 ("Missing evidence is NON-CONFORMING"). Conflict of interest: the spec-keeper filed this idea, so this verdict is provisional until the lead engineer countersigns the ADR. The real-Postgres run needs either a CI service container (§13.8) or `docker compose up` on a machine with a running daemon; that is now a named prerequisite for week 3.

### Outcome actions

- [x] ADR drafted: `docs/adr/0001-pglite-local-database-tests.md` (status proposed, lead engineer to countersign).
- [x] BACKLOG: gate follow-up GF-01 - money/stock WPs need a recorded `requires-real-pg` run before done; CI service containers are required by week 3.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
