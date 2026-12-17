---
id: IDEA-WP-05-6
title: "Synthetic Paystack email for BSUID-only customers and phone exposure"
origin_role: payments-engineer
work_package: WP-05
type: gap
spec_refs: "§9.9 (3268;3282-3284),§7.8,§10"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-29-pseudonymous-paystack-email.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder
approved: "2026-12-17 by founder; applied in KATALOG.md 1.1"
---

# IDEA-WP-05-6 - Synthetic Paystack email for BSUID-only customers and phone exposure

## Problem

§9.9 line 3282: "Paystack's Charge API requires an `email`. We send a synthetic, non-routable address derived from the
customer's phone"; example line 3268 `2348031234567@customers.katalog.ng`. Two gaps:
1. Customers with a BSUID and no phone (§5 F28, §13.6 rule 2 "Handle a customer with a BSUID and no phone") have no
   phone to derive from.
2. Putting the full phone in the email local part sends the customer's phone to Paystack on every charge and into
   Paystack's customer records/receipts - more personal data shared than needed (NDPA data minimisation, §10).

## Proposal

Derive the local part from a keyed pseudonym for everyone: `c<HMAC(ID_HASH_KEY, customer_id)[0:20]>@customers.katalog.ng`
(stable per customer, reversible only by us). Keep the null-MX domain. Make the domain configurable.

## Impact on spec

- Sections/lines that would change: §9.9 lines 3268, 3282.
- Founder decision (§0.2) touched? no (still no email asked of anyone)
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? privacy - yes
- Stage (§4 / §14.3): Stage 1

## Evidence

Spec lines; Paystack requiring `email` on /charge is the spec's own statement (⚠️ line 3284).

## What I did meanwhile

Followed §9.9: `syntheticCustomerEmail()` uses `<waId>@customers.katalog.ng`; a BSUID-only customer gets
`b<sha256(bsuid)[0:24]>@customers.katalog.ng`. `// GATE: IDEA-WP-05-6` in modules/payments/paystack/provider.ts.

## Recommendation

AMENDMENT (founder - privacy/policy, minor).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder · **Outcome:** governance/amendments/D-29-pseudonymous-paystack-email.md · **Reviewer:** spec-keeper (G1)

### Summary

§9.9 derives Paystack's required `email` from the customer's phone (`2348031234567@customers.katalog.ng`). That breaks for BSUID-only customers and shares every customer's phone with Paystack on every charge. The proposal: a keyed pseudonym for everyone, `c<HMAC(key, customer_id)[0:20]>@customers.katalog.ng`, null-MX domain, configurable. Verdict: **AMENDMENT** for the **founder** (what personal data goes to a third party is a policy decision).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §9.9 | 3268 | Example email from the phone |
| §9.9 | 3282-3284 | Synthetic non-routable address; ⚠️ acceptance and receipts |
| §10.10 | 3718-3724 | Katalog is controller; data map |
| §13.5 | 5283 | `ID_HASH_KEY` for pseudonymous ids |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - still no email asked of anyone (PR-3) | §0.2 l.29; §9.9 l.3282 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass | §0.6 l.100-109 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | pass - handles BSUID-only customers (no phone) | §13.6 r2 l.5324; F28 l.1314 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | privacy - stops sending every customer's phone number to Paystack inside the email field (NDPA data minimisation) | §10.10 l.3718; §12.4 l.4675 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | partial - spec lines; whether Paystack accepts a synthetic email at all is still the §9.9 ⚠️ (spike) | §9.9 l.3284 |

### Reasoning

The current text is a data-minimisation miss with no benefit: the field exists only because Paystack requires it, and nothing downstream reads it. A pseudonym also solves the BSUID-only case uniformly (the build currently uses a different scheme for those customers, which this replaces). The reviewer adds one condition: derive it from `ID_HASH_KEY` with a fixed context label, accept that rotating that key changes future addresses (Paystack customer records are not relied on), and never put the phone in metadata instead.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-29-pseudonymous-paystack-email.md` (awaiting founder).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
