---
id: IDEA-WP-05-3
title: "VA reference and idempotency key named differently in 7.6 and 9.5"
origin_role: payments-engineer
work_package: WP-05
type: conflict
spec_refs: "§7.6 (2476),§9.5 (3099),§9.6 (3195)"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-05-3 - VA reference and idempotency key named differently in 7.6 and 9.5

## Problem

- §7.6 line 2476: "Virtual account creation | `va:<order_id>:<attempt>`, sent to the provider as its reference".
- §9.5 line 3099: "Provider reference = `<order code>-<attempt>` (`KT-4821-1`, `KT-4821-2` ...). It is deterministic, so
  a retried create returns Paystack's 'duplicate reference' error".
- §9.6 line 3195: "account issue = `pay:issue:<order_id>:<attempt>`"; §9.14 line 3368-3369 carries both
  `idempotencyKey: pay:issue:<order_id>:<attempt>` and `reference: KT-4821-1`.

Three names for one key; §7.6 says the `va:` key is what the provider receives, §9.5 says `KT-4821-1` is.

## Proposal

Follow §9 (owning section for money/provider, §0.6): provider reference `KT-4821-<attempt>` (stored as
`virtual_accounts.provider_ref`, UNIQUE (provider, provider_ref)); operation idempotency key
`pay:issue:<order_id>:<attempt>` (sent in charge metadata). Update §7.6 line 2476 to match.

## Impact on spec

- Sections/lines that would change: §7.6 line 2476 only.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? money idempotency wording only
- Stage (§4 / §14.3): Stage 1

## Evidence

Internal spec conflict.

## What I did meanwhile

`modules/payments/references.ts`: `transferReference('KT-4821', 1) = 'KT-4821-1'`, `issueIdempotencyKey(orderId, n)`
= `pay:issue:<id>:<n>`; the charge metadata carries `idempotency_key`. `// GATE: IDEA-WP-05-3`.

## Recommendation

AMENDMENT (lead engineer; wording fix in §7.6).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

§7.6 says the virtual-account key is `va:<order_id>:<attempt>` and is sent to the provider as its reference; §9.5, §9.6, §9.14 and §13.6 rule 3 say the operation key is `pay:issue:<order_id>:<attempt>` and the provider reference is `KT-4821-<attempt>`. The build follows §9. Verdict: **AMENDMENT** (technical errata in §7.6 only, lead engineer).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.6 | 2476 | `va:<order_id>:<attempt>`, sent as provider reference |
| §9.5 | 3099 | Provider reference `KT-4821-1` (deterministic) |
| §9.6 | 3195 | Account issue key `pay:issue:<order_id>:<attempt>` |
| §9.14 | 3368-3369 | Both fields |
| §13.6 r3 | 5334 | Same as §9 |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §9 owns money/provider keys and §13.6 r3 already matches §9; §7.6 l.2476 is the outlier | §0.6 l.106; §9.5 l.3099; §9.6 l.3195; §13.6 r3 l.5334 |
| 5 | Money as kobo / LLM never decides money | pass | - |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - operation key `pay:issue:<order_id>:<attempt>`, provider reference `KT-4821-<attempt>`, UNIQUE (provider, provider_ref) | §9.6 l.3195; §9.14 l.3368-3369 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec text | - |

### Reasoning

Four sections, including the money owner, agree; one table row does not. The code is correct. The errata aligns §7.6.

### Outcome actions

- [x] Errata item E10 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
