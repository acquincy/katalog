---
id: AMD-D-29
decision_id: D-29
from_idea: IDEA-WP-05-6
title: "Paystack's required email is a pseudonym, not the customer's phone"
status: approved
approver: founder
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on: 2026-12-17
applied_in_version: "1.1"
---

# D-29. Paystack's required email is a pseudonym, not the customer's phone

**Context.** Paystack's Charge API requires an `email`. §9.9 l.3282 sends a synthetic, non-routable address "derived from the customer's phone" (example l.3268: `2348031234567@customers.katalog.ng`). That (a) fails for customers known only by a BSUID with no phone (F28 l.1314; §13.6 r2 l.5324), and (b) sends every customer's phone number to Paystack on every charge, more personal data than the payment needs (NDPA data minimisation, §10.10).

**Decision.** For every customer, the email local part is a keyed pseudonym of the internal customer id: `c` + the first 20 hex characters of `HMAC-SHA256(ID_HASH_KEY, "paystack-email:" + customer_id)`, at a null-MX domain we control (configurable, default `customers.katalog.ng`). We still never ask anyone for an email (PR-3, D-08). The phone number is not sent to Paystack in any other field either.

**Consequences.**
- Code: `syntheticCustomerEmail()` in `modules/payments/paystack/provider.ts` changes for all customers (phone and BSUID); config adds `PAYSTACK_EMAIL_DOMAIN` (default above).
- Privacy: Paystack receives no customer identifier it can link to a person; the §10.10 data map records "Paystack: pseudonymous customer email, amount, order code".
- Operations: rotating `ID_HASH_KEY` changes future addresses, so a customer's Paystack records split; nothing in Katalog relies on them.
- Still open: §9.9 ⚠️ l.3284 (does Paystack accept a synthetic email; disable receipts) - answered by the spike (IDEA-WP-05-1).

**Status.** Accepted (founder, 2026-12-17). Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-29 \| Pseudonymous Paystack email \| Accepted \|` |
| §9.9 | 3268 | `"email": "2348031234567@customers.katalog.ng"` | `"email": "c3f9a1d0b7e2c4a19d5e7@customers.katalog.ng"` |
| §9.9 | 3282 | "derived from the customer's phone on a domain we control" | "derived from a keyed pseudonym of the internal customer id (D-29), so no phone number is shared with Paystack and BSUID-only customers work, on a domain we control" |
| §10.10 | data map | - | add "Paystack receives a pseudonymous email, never the customer's phone (D-29)" |

## Approval

- Approver: founder
- Recommended answer: approve.
- Decision: APPROVED by the founder as drafted (recommended answer accepted).
- Date: 2026-12-17
- Notes:
