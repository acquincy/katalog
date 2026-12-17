# ADR 0003 - Docker-less single-process dev mode

- Status: proposed (awaiting lead engineer)
- Date: 2026-12-17
- Gate: IDEA-WP-01-9 (verdict ALIGNED)
- Spec: §13.4 l.5193-5200, §13.5 l.5263-5269

## Context

§13.4 assumes Docker for Postgres and Redis. Some developer machines (including the build environment) have no running Docker daemon.

## Decision

Two dev-only URL forms: `DATABASE_URL=pglite://<dir>` and `REDIS_URL=memory://`. In this mode `pnpm dev` runs web, worker and scheduler in one process and applies migrations on start. The config schema refuses both forms when `APP_ENV` is `staging` or `prod`. Docker (Postgres 16, Redis 7 `noeviction`) stays the documented default; CI integration tests always use real Postgres and Redis.

## Consequences

Onboarding works without Docker. The single-process mode cannot reproduce multi-process behaviour (breakers, locks across workers, BullMQ semantics); those are covered only by real-Redis/real-Postgres tests. Link this ADR from §13.4 step 1 in the next spec PR.
