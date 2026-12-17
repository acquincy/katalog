---
id: IDEA-WP-05-12
title: "L3 refund copy omits the shop name and has no sub-N200 offer variant"
origin_role: payments-engineer
work_package: WP-05
type: gap
spec_refs: "§9.7 L3; §8.3; D-30"
status: submitted
verdict:
outcome:
date: 2026-12-17
reviewed_by:
---

# IDEA-WP-05-12 - L3 refund copy omits the shop name and has no sub-N200 offer variant

## Problem

The approved D-30 customer text for rule L3 ("Order KT-4821 had expired and ₦34,000 isn't the full amount, so we're refunding ₦34,000 to your bank.") (1) does not name the shop, which §8.3's rule that customer messages name the shop requires, and (2) says "we're refunding", which only fits the automatic path (≥ ₦200). Below ₦200 §9.7 says the refund is offered by chat ("Reply REFUND ..."), and there is no L3 copy for that path.

## Proposal

The product-conversation-designer drafts (a) the L3 customer text with the shop name, e.g. "Order KT-4821 from *{shop}* had expired and ₦34,000 isn't the full amount, so we're refunding ₦34,000 to your bank.", and (b) a sub-₦200 variant that offers the refund. Founder approves the wording (copy a customer sees).

## Impact on spec

- Sections/lines that would change: §9.7 L3 row; §8.5 copy rows
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no (same one message per party)
- Stage (§4 / §14.3): Stage 1, before WP-14/WP-15 ship refunds

## Evidence

Internal: `copy/en-NG.ts` keys `c.late_partial_refund`, `s.late_partial_refund` hold the approved D-30 wording verbatim.

## What I did meanwhile

Kept the approved wording exactly; the shop-name test does not include the L3 key. Filed by the orchestrator on behalf of the payments-engineer.

## Recommendation

AMENDMENT (founder, copy) — small D-30 follow-up.
