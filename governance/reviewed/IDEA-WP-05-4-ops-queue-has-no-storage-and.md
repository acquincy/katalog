---
id: IDEA-WP-05-4
title: "Ops queue has no storage and unknown-reference credits cannot be recorded"
origin_role: payments-engineer
work_package: WP-05
type: gap
spec_refs: "§7.2 payments (2041),§9.6 (3140),§9.7 X1 (3212),§9.8 (3230)"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-28-ops-cases-table.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder+lead-engineer
approved: "2026-12-17 by founder; lead-engineer countersign pending"
---

# IDEA-WP-05-4 - Ops queue has no storage and unknown-reference credits cannot be recorded

## Problem

1. "Ops queue" is used as a destination throughout §9 (line 3140 "the case goes to the ops queue", line 3200 "a
   human in the ops queue with a 24-hour SLA", line 3230) but §7.2 defines no table or mechanism for it.
2. §7.2 `payments.shop_id uuid NOT NULL` (line 2041) while `order_id` is "NULL until matched (unmatched transfers go to
   ops queue)" (line 2042). A signed `charge.success` (or a reconcile-transactions hit, line 3230) for a reference we
   never issued has no shop, so it cannot be stored in `payments` at all - X1 (line 3212) "payments.order_id stays
   NULL → ops queue" is only possible when the shop is known.
3. Refunds due under O1/U2/L2/D1/C1 (§9.10) need an executor; until the refund job exists they must be visible.

## Proposal

Add a small `ops_cases` table (Stage 1) - `id, shop_id NULL, kind ('payment_mismatch','unknown_credit','refund_due',
'reversal'), provider, provider_reference, payment_id NULL, details jsonb, status ('open','resolved'), sla_due_at,
created_at, resolved_by, resolved_at` - owned by modules/admin, written via an `ops.open()` API; and either allow
`payments.shop_id` NULL for unknown credits or store those only in `ops_cases`.

## Impact on spec

- Sections/lines that would change: §7.2 (new table, or nullable payments.shop_id), §9.6-§9.8 wording, §12 alerts.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? YES if a table is added (founder + lead engineer)
- Money, message budget (§5.3) or security (§10) touched? money ops visibility; no messages
- Stage (§4 / §14.3): Stage 1 (WP-14/WP-15)

## Evidence

Spec lines quoted above.

## What I did meanwhile

`recordOpsReview()` in modules/payments/store.ts writes an append-only `audit_log` row (action `payment.ops_review`,
target the payment id or `paystack:<reference>`, shop_id NULL when unknown) plus an error log `payments.ops_review`.
Unknown references are acknowledged with 200, not inserted into `payments`, and still enqueued so the worker records
the case. Refunds due are recorded the same way (reason `refund_due`). `// GATE: IDEA-WP-05-4`.

## Recommendation

AMENDMENT (founder + lead engineer for the table name). Until then the audit_log approach is queryable and safe.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder+lead-engineer · **Outcome:** governance/amendments/D-28-ops-cases-table.md · **Reviewer:** spec-keeper (G1)

### Summary

"Ops queue" is a destination throughout §9 (mismatches, unknown credits, refunds due) but has no storage; and a signed credit for a reference we never issued cannot be stored in `payments` because `shop_id` is NOT NULL. Meanwhile the build writes append-only `audit_log` rows (`payment.ops_review`). Verdict: **AMENDMENT** - add an `ops_cases` table (naming-contract change: founder and lead engineer). Unknown credits live only in `ops_cases`; `payments.shop_id` stays NOT NULL to keep the tenant model and RLS intact.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.2 | 2041-2042 | `payments.shop_id NOT NULL`; unmatched transfers go to ops queue |
| §9.6 | 3140 | Verify mismatch → ops queue, no messages |
| §9.7 | 3200, 3212 | 24-hour SLA; X1 unmatched credit |
| §9.8 | 3230 | Unknown references → ops queue |
| §9.10 | 3292 | Automatic refunds for O1, U2, L2, D1, C1 |
| §14.3 | 5639 | Week 5 admin "resolve late payment" |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | adds a table name (naming contract) | §0.9 l.137 |
| 4 | Owning section §0.6 | §9 owns money rules and uses "ops queue" as a destination; §7.2 has no storage for it | §9.6 l.3140; §9.7 l.3200, l.3212; §9.8 l.3230; §7.2 l.2041-2042 |
| 5 | Money as kobo / LLM never decides money | pass - rule zero "money is never silently lost and never silently kept" needs a durable, queryable case | §9.7 l.3200 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | needed by WP-14/WP-15 and the week-5 admin "resolve late payment" | §14.3 l.5639 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | audit trail and dispute evidence; staff actions write `audit_log` | §6.4 l.1494 |
| 13 | Reliability invariants §12.3 | needs an alert on open cases past their 24-hour SLA | §9.7 l.3200 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec lines | - |

### Reasoning

A queue that exists only as a phrase cannot have an SLA, an alert or a resolve button, and the week-5 admin console needs one. Making `payments.shop_id` nullable would weaken tenant isolation for the most sensitive table; storing unknown credits in a platform-level `ops_cases` row avoids that. The audit_log interim is acceptable (append-only, queryable) and the migration copies those rows into `ops_cases`. The founder approves because it is a new table name and an ops-policy surface (SLA, who resolves money cases).

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-28-ops-cases-table.md` (awaiting founder + lead engineer).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
