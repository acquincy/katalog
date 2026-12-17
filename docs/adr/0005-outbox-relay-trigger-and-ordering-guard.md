# ADR 0005 - Outbox relay trigger, consumer registry and per-aggregate ordering guard

- Status: proposed (awaiting lead engineer)
- Date: 2026-12-17
- Gate: IDEA-WP-02-6 (verdict ALIGNED, with a required key fix)
- Spec: §6.9 l.1737, l.1749; §7.6 l.2479; §13.2 l.5127

## Context

§6.9 defines the relay query and consumer idempotency but not the trigger, consumer registration, or ordering between events of one aggregate when a consumer retries.

## Decision

- Trigger: the single-instance scheduler runs the relay every 1 s.
- Registry: `registerOutboxConsumer({ name, types, handle })`; the relay job fans out to each registered consumer.
- Ledger: one Redis key per (consumer, event) with `SET NX PX 7d`. The key name is the §7.6 one: `evt:<consumer>:<event_id>`. (The current code uses `outbox:<event_id>:<consumer>` and must be renamed - BACKLOG GF-05.)
- Ordering guard: consumer C runs event N only after C finished the previous event of the same (aggregate_type, aggregate_id) it subscribes to; otherwise the job is deferred with backoff. The guard expires 5 minutes after the predecessor was published and logs `outbox.order_guard.expired`.
- Lag alert at 60 s (§6.9 l.1749).

## Consequences

Per-aggregate ordering requires all events of one order to use the `order` aggregate (see D-34). Stage 2 adds an index `events (aggregate_type, aggregate_id, id)` for the guard query.
