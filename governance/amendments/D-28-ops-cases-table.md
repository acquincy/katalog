---
id: AMD-D-28
decision_id: D-28
from_idea: IDEA-WP-05-4
title: "Give the ops queue a home: the ops_cases table"
status: awaiting-lead-engineer
approver: founder+lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-28. Give the ops queue a home: the `ops_cases` table

**Context.** §9 sends money problems to "the ops queue": verify mismatches (§9.6 l.3140), unmatched credits X1 (§9.7 l.3212), "a human in the ops queue with a 24-hour SLA" (§9.7 l.3200), unknown references from reconciliation (§9.8 l.3230). §7.2 defines no storage for it. `payments.shop_id` is `NOT NULL` (l.2041), so a signed credit for a reference we never issued cannot be stored at all. Refunds owed under O1/U2/L2/D1/C1 (§9.10 l.3292) need tracking until the refund job exists. The week-5 admin console must "resolve late payment" (§14.3 l.5639). WP-05 records cases as `audit_log` rows with action `payment.ops_review` meanwhile.

**Decision.** Add one platform-level table, owned by `modules/admin` and written only through its public API `ops.open(tx, case)` / `ops.resolve(...)`:

```sql
CREATE TABLE ops_cases (
  id                  uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id             uuid,                         -- NULL when the shop is unknown (unknown credit)
  kind                text NOT NULL CHECK (kind IN ('payment_mismatch','unknown_credit','refund_due','reversal','other')),
  provider            text,
  provider_reference  text,
  payment_id          uuid REFERENCES payments(id),
  order_id            uuid,
  details             jsonb NOT NULL DEFAULT '{}',  -- no PII beyond what payments.raw already holds
  status              text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  sla_due_at          timestamptz NOT NULL,         -- created_at + 24 h (§9.7)
  created_at          timestamptz NOT NULL DEFAULT now(),
  resolved_by         text,
  resolved_at         timestamptz,
  resolution          text
);
CREATE UNIQUE INDEX ops_cases_dedupe ON ops_cases (kind, provider, provider_reference) WHERE provider_reference IS NOT NULL;
CREATE INDEX ops_cases_open_idx ON ops_cases (sla_due_at) WHERE status = 'open';
```

Unknown credits live only here; `payments.shop_id` stays `NOT NULL`, so RLS on `payments` is untouched. Every open and resolve also writes `audit_log`. The migration copies existing `payment.ops_review` audit rows into `ops_cases`.

**Consequences.**
- Naming contract (§0.9 l.137) gains `ops_cases`.
- Code: WP-14/WP-15 call `ops.open`; WP-17 admin console lists and resolves cases; alert on any open case past `sla_due_at` (§12).
- Security: platform table accessed by `katalog_system` and staff (SSO + 2FA, §6.4 l.1494); no seller access.
- Idempotency: the dedupe index makes repeated webhooks/reconciliation runs open one case.
- Scale (§11): small table; per-cell at Stage 3 like other platform tables.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-28 \| ops_cases table is the ops queue \| Accepted \|` |
| §0.9 | 137 | Tables list | add `ops_cases` (platform-level) |
| §7.2 | after `audit_log` (l.2211) | - | the DDL above |
| §7.2 | 2042 | "(unmatched transfers go to ops queue)" | "(unmatched transfers go to `ops_cases`, D-28)" |
| §9.6 / §9.7 / §9.8 | 3140, 3200, 3212, 3230 | "ops queue" | "ops queue (`ops_cases`, D-28)" on first use in each section |
| §13.3 r2 | 5184 | owner list | add "`admin` writes `ops_cases`" |

## Approval

- Approver: founder and lead engineer
- Recommended answer: approve.
- Decision: founder APPROVED 2026-12-17; lead-engineer countersign pending (naming contract change needs both, governance/README.md §1.3). KATALOG.md not yet edited.
- Date: 2026-12-17 (founder)
- Notes:
