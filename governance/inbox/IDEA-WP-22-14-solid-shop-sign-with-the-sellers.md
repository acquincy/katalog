---
id: IDEA-WP-22-14
title: "Solid shop sign with the seller's picture, sized to the screen"
origin_role: founder
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-12"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-14 - Solid shop sign with the seller's picture, sized to the screen

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

A shop's profile picture was saved but never shown on its sign: customers saw it only 36px wide in the bar at the top
(founder, 2026-12-23). The hanging sign of IDEA-WP-22-12 had no place for it. Of the mockups drawn, the founder found that
separate hanging parts did not look like "one solid representation of a storefront sign", chose the sign built into the shop
front (5B), and asked for it to be in proportion to the screen, so the products are not out of sight.

## Proposal

- Every shop's own front has one solid sign from wall to wall under the roof, with the seller's picture (or initials) in its
  arch and Katalog's K seal on the picture's corner.
- Chat and Share (for the seller: View shop, Edit, copy link) sit in the board beside the picture. Nothing hangs or sways.
- On the customer's page (founder, 2026-12-23): no Chat, Share or Download on the sign. Chat is in the bar at the top, the
  only chat button; the sign has one More button holding Share and Download (add to home screen). The bar is a slightly
  lighter violet than the roof's pole, with the black logo, and says Katalog instead of the shop's name. The product page names the shop beside its picture instead.
- The seller's description (up to 120 characters) shows in full; the sign grows with it.
- Roof and sign are sized to the height of the screen, so products show on the first screen.
- The hanging board with the K stays for Katalog itself: the landing page and a closed shop.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md beyond the web-app amendment already pending (IDEA-WP-22-1).
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app, WP-22

## Evidence

Founder's choice on 2026-12-23: "let's go with 5b but make it proportional to the screen appropriately".

Same day: each sign has one More button, plain dots in the colour of the location and phone with no white circle. The
customer's holds Share and Download; the seller's holds Edit and Copy link.

Open, for the founder: every shop gets the K seal and Katalog checks nobody, so the page never says "verified". What would
earn a shop that word is not decided.

## What I did meanwhile

Built it: `ShopFront` in `components/signboard.tsx`, `crestPath` in `lib/sign.ts` and "shop sign" in `app/globals.css`, marked
`GATE: IDEA-WP-22-14`. It replaces the part of IDEA-WP-22-12 about what hangs beneath a shop's sign.

## Recommendation

ALIGNED (look only).
