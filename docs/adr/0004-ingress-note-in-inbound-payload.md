# ADR 0004 - `_katalog` ingress note inside `inbound_messages.payload`

- Status: proposed (awaiting lead engineer)
- Date: 2026-12-17
- Gate: IDEA-WP-02-2 (verdict ALIGNED)
- Spec: §7.2 l.2110, l.1910; F28 l.1314; §13.6 rule 13 l.5399

## Context

Ingress stores the message object, but the profile name, the contact `wa_id`/`user_id` (the only BSUID source for username users) and the trace id sit outside it. The inbound worker runs later from the stored row.

## Decision

Ingress adds a reserved key `_katalog` to `payload` with exactly these optional fields: `profile_name`, `contact_wa_id`, `contact_user_id`, `trace_id`. `normalizeStoredInbound(row)` strips it and rebuilds the same `NormalizedInboundMessage`. No other keys may be added without a new gate idea. Never secrets, never PIN material.

## Consequences

No migration and no naming-contract change. The `requeue-unprocessed` sweeper reuses the stored trace id. If Meta ever adds a top-level `_katalog` field (unlikely), the parser must be revisited.
