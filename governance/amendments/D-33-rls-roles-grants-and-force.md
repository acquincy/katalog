---
id: AMD-D-33
decision_id: D-33
from_idea: IDEA-WP-01-3
title: "Make row-level security real: roles, grants, FORCE RLS and per-role connections"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-33. Make row-level security real: roles, grants, FORCE RLS and per-role connections

**Context.** §7.2 l.2217-2229 enables RLS on 14 tenant tables, has request handlers run as `katalog_app` and cross-tenant jobs as `katalog_system` (BYPASSRLS); l.2210 revokes UPDATE/DELETE on `audit_log` from `katalog_app`. §13.6 r8 l.5389 says RLS is the second fence and "ships in the first migration". The spec never says who creates the roles, what `katalog_app` is granted, or how `shops` (no `shop_id` column) is scoped. Migration 0001 now creates the roles and scopes `shops` on `id`, but the app still connects as the table owner, and owners bypass RLS unless `FORCE ROW LEVEL SECURITY` is set. The second fence is therefore not in force. §13.5 l.5268 has one `DATABASE_URL`.

**Decision.**
1. Roles: migrations run as the owner role; `katalog_app` (LOGIN, no BYPASSRLS) for request handlers and per-shop workers; `katalog_system` (LOGIN, BYPASSRLS) only for sweepers, the outbox relay, payment matching and the admin console.
2. A new forward-only migration grants `katalog_app` SELECT, INSERT, UPDATE on every table it uses (DELETE only on `carts`, `cart_items`, `inventory_reservations`), INSERT and SELECT only on `audit_log`, and USAGE on sequences; grants `katalog_system` the same plus what sweepers need.
3. `ALTER TABLE <t> FORCE ROW LEVEL SECURITY` on all 14 tenant tables.
4. `shops` policy: `USING (id = current_setting('app.shop_id', true)::uuid)`.
5. Config: `DATABASE_URL` connects as `katalog_app`; new `DATABASE_SYSTEM_URL` as `katalog_system`; `DATABASE_MIGRATE_URL` as owner (CI and deploy only).
6. Boot check: the app refuses to start if its `DATABASE_URL` role owns tenant tables or has BYPASSRLS.
7. ⚠️ Verify with the chosen PaaS that a BYPASSRLS role can be created. If not: cross-tenant jobs call `SECURITY DEFINER` functions owned by a privileged role, each reviewed like §7.2 l.2228 asks.

**Consequences.**
- Must land before WP-06 writes real seller data (week 2); spec-auditor lists the current gap as a finding on WP-01.
- Tests: PGlite tests connect as `katalog_app` (SET ROLE) and prove a cross-shop SELECT returns nothing and a cross-shop INSERT fails; `audit_log` UPDATE fails.
- Security (§10): tenant isolation becomes enforceable, which D-25 (global customers, sellers see only their own) depends on.
- Scale (§11): per-role pools; transaction-mode pooler already assumed (l.2229).

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-33 \| RLS roles, grants, FORCE RLS, per-role connections \| Accepted \|` |
| §7.2 | 2217-2229 | RLS paragraph and bullets | add points 1-4 and 6-7 above as bullets; add the `shops` policy text |
| §13.5 | 5268 | `DATABASE_URL` row | "connects as `katalog_app`"; add rows `DATABASE_SYSTEM_URL` (secret, `katalog_system`) and `DATABASE_MIGRATE_URL` (secret, owner; CI/deploy only) |

## Approval

- Approver: lead engineer, with trust-security-engineer sign-off
- Recommended answer: approve.
- Decision:
- Date:
- Notes:
