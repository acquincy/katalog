---
id: IDEA-WP-22-12
title: "Morning to night design with an arched signboard, no checks"
origin_role: founder
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-5, IDEA-WP-22-7, IDEA-WP-22-9"
status: submitted
verdict:
outcome:
date: 2026-12-22
reviewed_by:
---

# IDEA-WP-22-12 - Morning to night design with an arched signboard, no checks

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The checked race flag (IDEA-WP-22-9) made the site stand out but did not say "online store" (founder, 2026-12-22).
Replacement patterns and a printed-catalogue look were drawn and turned down.

## Proposal

One design built from the shop itself, with no checks anywhere:

- Landing page: a full-width roof and a slowly sliding shelf of real products at the top, a page that darkens from
  morning to night, a price that flips, and a lit "Open for business?" sign over the opening shutter.
- One signboard for every shop: a black board with an arch for the K and a lavender line inside the edge, hung from the
  roof. What can be tapped (Chat, Share, View shop, Edit) hangs beneath it. The customer and the seller see the same front.
- Everything else plain: product photos with name and price beneath, straight headings, plain sign-in screens.
- The TikTok post uses the same roof, sign and plain photo.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md beyond the web-app amendment already pending (IDEA-WP-22-1).
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app, WP-22

## Evidence

Founder's yes on 2026-12-22: "implement the design for the app", after seeing the canvas page "Morning to night".

## What I did meanwhile

Built it. The look and checks of IDEA-WP-22-9 are replaced and its code (flag, cloth, swipes) removed; the scrolling rules
of IDEA-WP-22-11 are kept. `GATE: IDEA-WP-22-12` marks `components/signboard.tsx`, `lib/sign.ts`, `components/landing/`,
`components/shutter.tsx`, `components/store/product-card.tsx` and `lib/tiktok-post.ts`.

The shutter at the foot of the landing page first rolled up with the scroll; the founder found that it lagged (2026-12-22). It
now waits closed for a moment once it is on screen, then opens fully by itself (`components/landing/opening-shutter.tsx`).

## Recommendation

ALIGNED (look only). Mark IDEA-WP-22-9 as replaced by this one.
