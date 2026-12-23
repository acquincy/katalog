---
id: IDEA-WP-22-6
title: "Shops use the Katalog K logo for tab and home-screen icons"
origin_role: founder
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-4"
status: submitted
verdict:
outcome:
date: 2026-12-21
reviewed_by:
---

# IDEA-WP-22-6 - Shops use the Katalog K logo for tab and home-screen icons

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

IDEA-WP-22-4 gave every shop page its own tab icon and home-screen icon: the shop's profile
photo, or its initials on violet (for example "BD" for Big Daddy Gadgets). Next to the seller app's
K logo this looked like two different products. The founder asked on 2026-12-21 for every tab and
every home-screen icon to use the new K logo.

## Proposal

- Shop pages use `/icon.svg` (the K logo) as the browser-tab icon, like every other page.
- A shop's home-screen icon (Apple touch icon and its web manifest) is Katalog's K icon from
  `/pwa/icon`, including the maskable size. The installed app keeps the shop's name as its label and
  still opens on the shop, as IDEA-WP-22-4 set out.
- The `/s/<slug>/app-icon` route and `shopIcon()` are removed. Shop photos and initials still appear
  inside the pages and on the share card.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md. Changes the icon part of IDEA-WP-22-4 (pending).
- Founder decision (§0.2) touched? no (web app is under the IDEA-WP-22-1 directive)
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app (WP-22)

## Evidence

Founder request in chat, 2026-12-21.

## What I did meanwhile

Built it: `app/s/[slug]/layout.tsx` and `app/s/[slug]/manifest.webmanifest/route.ts` (both carry
`// GATE: IDEA-WP-22-6`), `lib/server/app-icon.tsx`; removed `app/s/[slug]/app-icon/route.tsx`.

## Recommendation

ALIGNED with the founder's direction; fold into the IDEA-WP-22-4 amendment when it is drafted.
