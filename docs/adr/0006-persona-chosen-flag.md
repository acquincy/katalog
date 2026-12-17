# ADR 0006 - `persona_chosen` flag in `conversations.seller_ctx`

- Status: proposed (awaiting lead engineer)
- Date: 2026-12-17
- Gate: IDEA-WP-04-8 (verdict ALIGNED)
- Spec: §8.2 rule 8 l.2648; §7.2 l.2084, l.2088

## Context

Rule 8 asks an active seller once, on ambiguous input, whether they want to manage their shop or shop as a customer, and remembers the answer in `active_persona`. That column defaults to `customer`, so "never asked" and "chose customer" are indistinguishable.

## Decision

The answer stays in `active_persona`; `seller_ctx.persona_chosen = true` records that the question was asked. Set by `sel:mode:*`. Seller commands, images and deep links route by rules 6-7 without asking.

## Consequences

No migration. `seller_ctx` documented keys: `draft`, `editing_product_id`, `persona_chosen` (CONTRACTS.md).
