---
id: IDEA-WP-22-16
title: "Several ways to view the products"
origin_role: founder
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-5"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-16 - Several ways to view the products

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Products could only be looked at one way: a row of large cards that swipes sideways. With many products that is slow to
get through, for the customer and for the seller.

## Proposal

A **View** button beside Sort, in the customer's shop and on the seller's Products page, with four views:

- **Swipe**: the row as before. On a wide screen it is a grid, so it is not offered.
- **Grid**: two across on a phone, three or four on a computer.
- **List**: one row each, small photo. The seller starts with this one (founder, same day).
- **Large photos**: one across on a phone, two on a computer. Customers start with this one (founder, same day).

The choice is remembered in that browser only (`katalog:view:shop`, `katalog:view:seller`); nothing is sent to the server.
Everything on a product works in each view: add to cart and options for the customer; hide, price, share, edit and
delete for the seller. The seller also gets Sort. The customer's search field is smaller and opens up while it is used.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only. Adds to points 3 and 5 of IDEA-WP-22-5.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app

## Evidence

Founder, 2026-12-23: "reduce the size of the search button and introduce a view or sort button for the user to be able to
see the products with multiple views ... also on the product part of the vendor dashboard".

## What I did meanwhile

Built it: `lib/product-view.ts` (with tests), `lib/use-product-view.ts` and `components/product-list.tsx`, used by
`components/store/shop-browser.tsx`, `components/store/product-card.tsx` and `components/seller/product-board.tsx`,
marked `GATE: IDEA-WP-22-16`.

## Recommendation

ALIGNED (look only).
