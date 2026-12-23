---
id: IDEA-WP-22-15
title: "Seller home is three big buttons"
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

# IDEA-WP-22-15 - Seller home is three big buttons

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The seller's home held everything at once: the sign, two small tabs (Products, Share) and whichever panel was open.

## Proposal

The home is the shop's sign and three buttons, each with its icon. View shop is the bigger one, on the
left; Products and Share stand one on the other to its right (founder, same day: "buttons were too big, make the view shop
a little bigger and on the left"):

- **View shop** opens the customer's page in a new tab.
- **Products** opens `/products`: the product cards, with Add at the top.
- **Share** opens `/share`: the QR card with the six apps.

The tabs are gone. Both pages have a back button to the home, and the phone's own back button works too. View shop
leaves the sign, so it is not there twice; Edit and Copy link stay, under its More button. Adding, saving or deleting a product returns to
`/products`. Old links to `/?tab=share` go to `/share`.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only. Replaces point 5 (seller home tabs) of IDEA-WP-22-5.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app

## Evidence

Founder, 2026-12-23: "change the vendor dashboard to have three huge buttons, with icons representing accordingly, View
shop, Products, share. Remove the known product and share tabs".

## What I did meanwhile

Built it: `components/seller/home-buttons.tsx`, `app/(seller)/page.tsx`, `app/(seller)/products/page.tsx` and
`app/(seller)/share/page.tsx`, marked `GATE: IDEA-WP-22-15`.

## Recommendation

ALIGNED (look and navigation only).
