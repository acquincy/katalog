---
id: IDEA-WP-22-4
title: "Web app redesign: purple identity, PWA, product categories and was-price"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-1"
status: submitted
verdict:
outcome:
date: 2026-12-20
reviewed_by:
---

# IDEA-WP-22-4 - Web app redesign: purple identity, PWA, product categories and was-price

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The founder (2026-12-20) asked for a launch-grade UI aimed at social-media vendors: "standard" and easy,
in purple, in the style of catlog.shop, and installable on customers' home screens. The web app's
printed-catalogue look (cream paper, indigo, marigold swing tags, serif) and its product shape (no
category, no former price) do not match that ask.

## Proposal

1. Restyle the web app: white surfaces, a violet primary, a clean sans (Plus Jakarta Sans), standard
   storefront patterns (header cart, category chips, search, 2-4 column grid, quick add, gallery).
2. Make it a Progressive Web App: a Katalog manifest for sellers, and a per-shop manifest under
   `/s/<slug>/` so a customer can add one shop to their home screen. A small service worker caches the
   app shell and photos and shows an offline page. No push notifications.
3. Two optional product fields in the web store: `category` (free text, for grouping on the shop page)
   and `compare_at_kobo` (the "was" price, shown struck through with the % off). Integer kobo.
4. A live "how customers see it" preview while adding a product, and one-tap option presets (sizes,
   shoe sizes, colours).
5. One scrolling seller home (no tab bar): shop header, then Products / Share buttons. Products has an
   ordered list of **shop sections** (`shops.sections`, free text, seller-ordered) shown as a sliding
   chip bar and one sideways-scrolling row per section, on both the seller home and the customer shop.
   Share centres the QR code with WhatsApp and other share buttons below it.
6. Identity: a new mark (a K drawn from three crescent moons, white on purple or on black, `lib/logo.ts`);
   the seller never sees a raw link, only the shop's **@username** (the slug), which they can change: links
   follow it and old usernames forward (`shops.former_slugs`, reserved from other shops); every shared link carries a branded 1200x630
   preview card (`/s/<slug>/preview.png`, `/s/<slug>/p/<code>/preview.png`) with the mark as background.
7. Drawn sample photos (`/sample-photo/sample-<key>.png`, rendered locally, no downloads) for the sample
   products and photo-less demo products.
8. Look and voice: black (ink), purple and silver; navigation and repeat controls in black, the main action in
   purple, quiet buttons in brushed silver. Every notification is one short black popup in the middle of the
   screen (`components/notice.tsx`), confirm dialogs match it. Fonts: Bricolage Grotesque for everything - text,
   titles and the Katalog name (carries ₦). Founder asked on 2026-12-21 to drop Inter and use it everywhere.
   Shops also carry an optional `location` (free text, 60 chars max, e.g. "Lekki, Lagos"), asked in setup and
   editable in settings; the seller's name card shows it by a pin (founder, 2026-12-21).

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only (README, `lib/types.ts`).
- Founder decision (§0.2) touched? no - still catalogue-only (IDEA-WP-22-2): no checkout, orders or
  customer details. The cart stays in the customer's browser and the hand-off stays WhatsApp.
- Naming contract (§0.9 / §7.2) touched? yes, additively: `products.category` and
  `products.compare_at_kobo`, `shops.sections` and `shops.former_slugs` exist only in the web app's file store; the bot's DDL is not changed.
- Money, message budget (§5.3) or security (§10) touched? money display only (kobo integers).
- Stage (§4 / §14.3): pre-launch web app (WP-22).

## Evidence

Founder message in session, 2026-12-20. catlog.shop and a Catlog store viewed the same day for patterns.

## What I did meanwhile

Built it behind no flag (pre-launch, single deployment). Fields are optional so old shop files load.
`// GATE: IDEA-WP-22-4` marks `lib/types.ts`, `app/actions.ts`, `app/manifest.ts` and `public/sw.js`.

## Recommendation

ALIGNED with IDEA-WP-22-1/22-2 (design and additive fields inside the founder's web-app directive).
