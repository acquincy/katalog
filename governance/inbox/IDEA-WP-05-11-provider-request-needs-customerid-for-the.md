---
id: IDEA-WP-05-11
title: "Provider request needs customer.id for the D-29 pseudonymous email"
origin_role: payments-engineer
work_package: WP-05
type: gap
spec_refs: "§9.14; §9.9; D-29"
status: submitted
verdict:
outcome:
date: 2026-12-17
reviewed_by:
---

# IDEA-WP-05-11 - Provider request needs customer.id for the D-29 pseudonymous email

## Problem

D-29 (KATALOG 1.1, §2 and §9.9) derives the Paystack email from `customers.id`. The §9.14 provider interface's transfer-account request carries no customer id, so the adapter cannot compute it. While applying D-29 the code added `id` to `TransferAccountRequest.customer` in `modules/payments/provider.ts`, which goes beyond §9.14's text.

## Proposal

Add `id` (customers.id, UUIDv7) to the customer object of the §9.14 transfer-account request. No other field changes.

## Impact on spec

- Sections/lines that would change: §9.14 provider interface (request type)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no (supports D-29's privacy goal)
- Stage (§4 / §14.3): Stage 1, WP-05/WP-14

## Evidence

Internal: `modules/payments/paystack/provider.ts` (D-29 email rule), `test/contract/paystack-provider.contract.test.ts`.

## What I did meanwhile

The field is added in code (founder-approved D-29 needs it); nothing calls account issuance yet. Filed by the orchestrator on behalf of the payments-engineer who made the change.

## Recommendation

ALIGNED as a consequence of D-29, or a technical erratum folded into D-39 for the lead engineer.
