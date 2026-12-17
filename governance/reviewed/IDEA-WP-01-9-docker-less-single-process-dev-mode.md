---
id: IDEA-WP-01-9
title: "Docker-less single-process dev mode via pglite:// and memory://"
origin_role: sre-scale-engineer
work_package: WP-01
type: improvement
spec_refs: "§13.4 step 1; §13.5"
status: reviewed
verdict: ALIGNED
outcome: docs/adr/0003-dockerless-dev-mode.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-01-9 - Docker-less single-process dev mode via pglite:// and memory://

## Problem

§13.4 step 1 assumes Docker (`docker compose up -d postgres redis`). Some developer machines (including this
build environment) have no running Docker daemon. §13.5 defines `DATABASE_URL` as `postgres://...` and
`REDIS_URL` as `rediss://...` only.

## Proposal

Allow two dev-only URL forms, refused by the config schema when `APP_ENV` is staging/prod:
`DATABASE_URL=pglite://<dir>` (in-process Postgres on disk) and `REDIS_URL=memory://` (in-memory queue). In that
mode `pnpm dev` runs web + worker + scheduler in ONE process (PGlite and the in-memory queue cannot be shared across
processes) and applies migrations on start. Real Postgres/Redis stay the default and are what CI integration tests use.

## Impact on spec

- Sections/lines that would change: §13.4 step 1 (add a "without Docker" line), §13.5 rows for DATABASE_URL / REDIS_URL
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no (dev-only; prod refuses)
- Stage (§4 / §14.3): Stage 1

## Evidence

`modules/platform/config.test.ts`: "prod refuses ... dev-only backends", "dev accepts the Docker-less backends".

## What I did meanwhile

Implemented (`GATE: IDEA-WP-01-9` in `modules/platform/config.ts`; `modules/platform/runtime.ts`; `tools/dev.ts`).

## Recommendation

ALIGNED (tooling; lead-engineer approval).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** docs/adr/0003-dockerless-dev-mode.md · **Reviewer:** spec-keeper (G1)

### Summary

Adds a dev-only mode (`DATABASE_URL=pglite://<dir>`, `REDIS_URL=memory://`) in which web, worker and scheduler run in one process. Staging and prod refuse these URLs. Verdict: **ALIGNED** - additive tooling that keeps Docker as the default and CI on real Postgres/Redis; ADR for the lead engineer, linked from §13.4 when the next spec PR lands.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.4 | 5193-5200 | Step 1 assumes Docker for Postgres/Redis |
| §13.5 | 5263-5269 | zod-validated config; `DATABASE_URL`, `REDIS_URL` formats |
| §13.8 | 5553 | CI integration tests on containers |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §13 owns tooling; Docker remains the documented default | §13.4 l.5199; §13.5 l.5268-5269 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | pass - prod/staging refuse `pglite://` and `memory://` at boot (tested) | §13.5 l.5263 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - dev-only; production topology unchanged | §13.2 |
| 15 | Testability without Docker §13.7 | pass - this is what makes local runs possible without Docker | §13.7 |
| 16 | Evidence quality §0.8 | pass - config tests: prod refuses, dev accepts | modules/platform/config.test.ts |

### Reasoning

The spec does not forbid an extra dev path, and the safety rail (boot refusal outside dev) follows the same pattern §13.5 uses for Paystack keys. It must never become the CI integration tier: real-Postgres tests remain the bar (IDEA-WP-01-1). The single-process constraint is inherent to PGlite and the in-memory queue and is acceptable for dev.

### Outcome actions

- [x] ADR drafted: `docs/adr/0003-dockerless-dev-mode.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
