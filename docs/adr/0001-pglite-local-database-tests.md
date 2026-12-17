# ADR 0001 - PGlite for local database tests; real Postgres remains the bar for money and stock

- Status: proposed (awaiting lead engineer countersign; drafted by spec-keeper, who also filed the idea)
- Date: 2026-12-17
- Gate: IDEA-WP-01-1 (verdict ALIGNED)
- Spec: §13.7 l.5426, §13.8 l.5553, §13.9 l.5582

## Context

The build environment has no running Docker daemon and no local Postgres or Redis. §13.9 requires every money or stock path to have an integration test against real Postgres, including the concurrent case. PGlite runs Postgres in-process with one connection, so it cannot show lock contention or the last-unit oversell race.

## Decision

- Unit, contract and most database tests run on `@electric-sql/pglite` with the real migrations; queue, rate-limit buckets and locks use in-memory implementations behind interfaces.
- Tests that need true concurrency are tagged `requires-real-pg` and skip with a clear reason when `DATABASE_URL` is unreachable.
- The spec-auditor treats a skipped `requires-real-pg` test as missing evidence: WP-10, WP-14 and WP-15 cannot be marked done until that suite has passed at least once on Postgres 16 (CI service container or docker compose), with output attached to the audit report.
- CI runs the integration stage with Postgres 16 and Redis 7 service containers by week 3.

## Consequences

Fast local runs without Docker; no weakening of the §13.9 bar. A CI runner with containers is a week-3 prerequisite.
