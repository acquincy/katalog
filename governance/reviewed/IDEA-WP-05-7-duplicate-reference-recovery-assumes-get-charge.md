---
id: IDEA-WP-05-7
title: "Duplicate-reference recovery assumes GET charge reference returns the account"
origin_role: payments-engineer
work_package: WP-05
type: verify-answer
spec_refs: "§9.5 (3099),§9.14 (3419)"
status: parked
verdict: NEEDS-VERIFY
outcome: parked - owner payments-engineer; answered by the spike run (IDEA-WP-05-1); blocks WP-14 sign-off
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-05-7 - Duplicate-reference recovery assumes GET charge reference returns the account

## Problem

§9.5 line 3099: a retried create "returns Paystack's 'duplicate reference' error instead of a second account. The
adapter treats that error as 'fetch the existing one'." §9.14 line 3419: issueTransferAccount "MUST be idempotent".
The spec does not say which endpoint returns the existing PwT account details (account number, bank, expiry).

## Proposal

Assume `GET /charge/:reference` ("check pending charge") returns the same `pending_bank_transfer` data
(account_number, bank, account_name, account_expires_at). Confirm in the spike (it calls both the duplicate
POST and GET /charge/:reference and prints the answers). If it does not: we only learn the account number from the
first response, so the fallback is - on duplicate reference, read `virtual_accounts` by (provider, provider_ref)
(saved right after the first response) and, if absent (crash between response and insert), issue attempt n+1.

## Impact on spec

- Sections/lines that would change: §9.5 line 3099 (name the endpoint), possibly §9.14 comment.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? money idempotency
- Stage (§4 / §14.3): Stage 1

## Evidence

Pending the spike run (IDEA-WP-05-1).

## What I did meanwhile

`PaystackProvider.issueTransferAccount` catches `duplicate_reference` and calls `GET /charge/:reference`; contract test
with fixtures. `// GATE: IDEA-WP-05-7`.

## Recommendation

NEEDS-VERIFY -> VERIFY-ANSWER (lead engineer).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** NEEDS-VERIFY · **Status:** parked · **Approver needed:** none · **Outcome:** parked - owner payments-engineer; answered by the spike run (IDEA-WP-05-1); blocks WP-14 sign-off · **Reviewer:** spec-keeper (G1)

### Summary

On a retried create, Paystack returns "duplicate reference" and §9.5 says the adapter fetches the existing account, but not from which endpoint. The adapter assumes `GET /charge/:reference` returns the account details; the fallback reads our own `virtual_accounts` row and otherwise issues attempt n+1. Verdict: **NEEDS-VERIFY** - answered by the same spike run as IDEA-WP-05-1.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §9.5 | 3099 | Duplicate reference → fetch the existing one |
| §9.14 | 3419-3420 | `issueTransferAccount` MUST be idempotent |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §9.5 owns the deterministic reference rule | §9.5 l.3099 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - fallback keeps idempotency: read `virtual_accounts` by (provider, provider_ref); if absent, issue attempt n+1 (only the new account is ever shown) | §7.2 va_one_active_per_order; §9.14 l.3419 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | FAIL - no Paystack response observed yet | §0.8 l.123 |

### Reasoning

The fallback design is sound: if attempt 1's details never reached our DB, they never reached the customer either, so an orphaned attempt-1 account cannot receive money in practice and expires. Still, the primary path depends on an unobserved API behaviour, so it stays parked until the spike shows it.

### Outcome actions

- [x] Parked in `governance/reviewed/` with status `parked`.
- [x] Register rebuilt.
