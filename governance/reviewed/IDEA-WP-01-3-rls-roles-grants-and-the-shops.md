---
id: IDEA-WP-01-3
title: "RLS roles, grants and the shops policy are not fully specified"
origin_role: sre-scale-engineer
work_package: WP-01
type: gap
spec_refs: "§7.2 lines 2210, 2217-2229; §13.6 rule 8"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-33-rls-roles-grants-and-force.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-01-3 - RLS roles, grants and the shops policy are not fully specified

## Problem

§7.2 row-level security (lines 2217-2229) and line 2210 name roles `katalog_app` and `katalog_system`, but:

1. No section says who creates these roles. `REVOKE ... FROM katalog_app` (line 2210) fails if the role does not
   exist, so the verbatim DDL cannot apply on a fresh database.
2. No GRANTs are specified for `katalog_app` (SELECT/INSERT/UPDATE on tables, USAGE on sequences). Without them
   the app role cannot work at all; with the app connecting as the table owner instead, RLS is bypassed silently
   (owners bypass RLS unless `ALTER TABLE ... FORCE ROW LEVEL SECURITY`).
3. `shops` is listed as a tenant table, but the given policy text uses `shop_id`, and `shops` has no `shop_id`
   column (its tenant key is `id`), so the literal policy fails on `shops`.
4. `katalog_system` needs `BYPASSRLS`, which needs superuser; managed PaaS Postgres usually does not grant that
   (§13.1 hosting).

## Proposal

- 0001 creates both roles if missing (`katalog_system` with BYPASSRLS), skipping with a NOTICE on insufficient
  privilege, then applies the REVOKE only if the role exists.
- `shops` policy uses `id = current_setting('app.shop_id', true)::uuid`.
- A follow-up migration (WP-19 hardening, or earlier) adds explicit GRANTs for `katalog_app`, makes the app connect
  as `katalog_app` (not owner) and decides on `FORCE ROW LEVEL SECURITY`. Spec text to add in §7.2.
- ⚠️ Verify with the chosen PaaS whether BYPASSRLS roles can be created; if not, document an alternative
  (`SECURITY DEFINER` functions for cross-tenant jobs, or a dedicated migration-owner connection).

## Impact on spec

- Sections/lines that would change: §7.2 lines 2210, 2217-2229; §13.5 (separate DB credentials per role)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no (role names already in the spec)
- Money, message budget (§5.3) or security (§10) touched? yes - tenant isolation (second fence, §13.6 rule 8)
- Stage (§4 / §14.3): Stage 1

## Evidence

`test/db/migrations.test.ts`: RLS enabled on all 14 tenant tables, 14 `tenant_isolation` policies, both roles
exist, `katalog_app` has no UPDATE/DELETE on `audit_log`.

## What I did meanwhile

0001 adaptations A2 and A3 (`GATE: IDEA-WP-01-3`). No GRANTs added (not specified); app currently connects as owner,
so RLS is not yet effective at runtime - the first fence (explicit `shopId` in every repository call) applies.

## Recommendation

AMENDMENT (security-relevant; lead engineer + trust-security-engineer). Schedule the GRANT/FORCE migration before the
first real seller.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-33-rls-roles-grants-and-force.md · **Reviewer:** spec-keeper (G1)

### Summary

The §7.2 RLS text names two roles but never says who creates them, which GRANTs `katalog_app` gets, or how `shops` (no `shop_id` column) is scoped; and `katalog_system` needs BYPASSRLS, which managed Postgres may not allow. WP-01 created the roles and a working `shops` policy, but the app still connects as the owner, so RLS is not in force. Verdict: **AMENDMENT** (security-relevant technical change: lead engineer with trust-security-engineer sign-off). It must land before the first real seller's data is written.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.2 | 2210 | `REVOKE UPDATE, DELETE ON audit_log FROM katalog_app` |
| §7.2 | 2217-2229 | RLS policy text; app runs as `katalog_app`; cross-tenant jobs as `katalog_system` with BYPASSRLS |
| §13.6 r8 | 5389 | RLS is the second fence and "ships in the first migration" |
| §13.5 | 5268 | One `DATABASE_URL` |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - role names `katalog_app` / `katalog_system` already in §7.2 | §7.2 l.2210, l.2227 |
| 4 | Owning section §0.6 | pass - §7.2 owns the DDL and RLS text; the idea fills gaps in it | §7.2 l.2217-2229 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | FAIL today - app connects as the table owner, so RLS (the second fence) is not enforced at runtime | §13.6 r8 l.5389 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | security - tenant isolation is a §10 control; a gap here is a cross-shop data-leak risk (D-25 promises sellers see only their own customers) | §2 D-25 l.516; §13.6 r8 l.5389 |
| 13 | Reliability invariants §12.3 | needs an alert/test: a startup check that the app role is not the table owner and has no BYPASSRLS | §12.3 |
| 14 | Scale path §11 | pass - roles per connection are compatible with cells (§11) | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | partial - DDL behaviour tested on PGlite; PaaS BYPASSRLS support unverified | test/db/migrations.test.ts |

### Reasoning

Rule 8 says RLS ships in the first migration; it shipped as DDL but not as a working control, because the table owner bypasses RLS unless `FORCE ROW LEVEL SECURITY` is set and the app is not connecting as `katalog_app`. That is a conformance gap the spec-auditor must list for WP-01, not a reason to drop RLS. The idea's proposal is right; the amendment adds the missing GRANTs, FORCE RLS, separate connection roles, the `shops` policy on `id`, and a ⚠️ Verify on PaaS BYPASSRLS support with a SECURITY DEFINER fallback. Not a founder decision (no product or money change), but it protects the D-25 promise, so trust-security-engineer co-signs.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-33-rls-roles-grants-and-force.md` (awaiting lead engineer + trust-security-engineer).
- [x] BACKLOG: gate follow-up GF-02 (GRANT / FORCE migration and per-role connections before WP-06 writes real seller data).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
