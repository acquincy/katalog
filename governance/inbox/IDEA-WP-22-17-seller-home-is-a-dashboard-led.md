---
id: IDEA-WP-22-17
title: "Seller home is a dashboard led by the profile"
origin_role: founder
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-15, IDEA-WP-22-14, IDEA-WP-22-5"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-17 - Seller home is a dashboard led by the profile

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The seller's home had the same roof and sign customers see, so it read as a shop front, not a place to run the shop. The
three buttons did not say how things stand, nothing told a new seller what to do next, and the profile picture showed
twice: on the sign and in the bar at the top.

## Proposal

1. **Profile first, as an ID card** (founder, 2026-12-23). Horizontal and short, so the four buttons show on a phone's first
   screen, and drawn with a heavier line than the cards round it. "Seller ID" stands alone on a violet band. Under it, on the
   same silver grey as the Share button: the shop's picture in a circle on the left with the camera at its bottom to change
   it, and beside it the name, @username, what the shop sells (no label, two lines at most), WhatsApp and Location. At the
   foot, the Katalog logo and Edit profile. No Copy link here: that is what Share is for. On a wide screen the card fills the
   left half, with the buttons (or the setup guide) on its right. The roof and sign stay on the customer's shop only, and
   Shop settings no longer shows a preview of it. Saving, deleting or leaving a product ends on this dashboard, and a
   new product's share sheet opens over it (founder, same day).
2. **Set up your shop.** Five steps read from the shop itself: photo, location, product, what you sell, share. The next one is
   open with a violet button. A step returns if it stops being true (every product hidden). A step that opens
   Shop settings lands on its field, and Save comes back to the dashboard. Copy link counts as sharing.
3. **Needs fixing.** Once set up, the same place lists products that are sold out or have no photo. Nothing to fix, no card.
4. **Four buttons**, an icon and a name each, no second line (founder, 2026-12-23): Add product, Products (with how many are live), Share, View shop. Add
   product and View shop are the same violet, Products is white, Share is silver grey (founder, same day, after trying a gradient and black). The icons are large and stand on
   the button itself, with no circle round them.
5. **Top bar:** a menu button (Shop settings, View shop, Log out) in place of the profile picture, on every seller screen.

No views, orders or sales are shown, because the web app does not record them (IDEA-WP-22-2).

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only. Replaces the home in IDEA-WP-22-15 and, for the
  seller's own screen only, the sign in IDEA-WP-22-14.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app

## Evidence

Founder, 2026-12-23: "make the dashboard feel more like a dashboard less like a shop front, set the profile as the primary
section for the dashboard with the profile picture occupying the left part of this primary section, then make the buttons
follow the dashboard idea, make the vendor know what do from the first look and know how to get their shop set up and
working properly, also i feel like the profile picture on the navbar is repetitive".

## What I did meanwhile

Built it: `lib/setup.ts` (with tests), `components/seller/setup-guide.tsx`, `components/seller/shop-identity.tsx`,
`components/seller/home-buttons.tsx`, `components/seller/top-bar.tsx`, `app/(seller)/page.tsx` and the `edit` field in
Shop settings, marked `GATE: IDEA-WP-22-17`.

## Recommendation

ALIGNED (look and navigation only).
