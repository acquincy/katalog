---
id: IDEA-WP-22-8
title: "The landing page's 3D shop feel on every screen, and posting to TikTok"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-5, IDEA-WP-22-7"
status: submitted
verdict:
outcome:
date: 2026-12-22
reviewed_by:
---

# IDEA-WP-22-8 - The landing page's 3D shop feel on every screen, and posting to TikTok

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

On 2026-12-22 the founder approved of the landing page's direction and asked for it on every screen, from sign-up to
the seller's pages to the customer's shop; for a TikTok share that works; and for the landing page's answer that said
TikTok had no button to be changed.

## Proposal

1. **One shop, everywhere.** The shop card is a front with a roof that juts out; products stand on shelves and turn to
   face you as they are swiped, or lean towards the mouse; big buttons and app icons are thick keys and coins that press
   in; menus and pop-ups open on a hinge; loading is a shutter, and a missing shop is a shutter with a "Closed" sign.
2. **Sign-in and sign-up:** the 3D stall stands beside the forms on wide screens and moves on a stage with each form.
   Phones get the coins only, so no 3D is downloaded there. **Setup:** each answer rolls the shop's shutter higher.
3. **Seller:** the QR card hangs as a sign; the product form shows the live card beside it on wide screens.
4. **Customer:** price as a full-size sticker, photos that tilt, the cart total as a till receipt. No new data, no new steps.
5. **TikTok:** a web page cannot start a TikTok post from a link, so Katalog draws the post (1080 x 1920: photo, price,
   shop name, "Link in my bio") and copies the caption. Phones hand the picture to the TikTok app through the phone's
   own share sheet; computers save a six-second video and open TikTok's upload page. Nothing is sent to a server.

Motion follows the phone's "reduce motion" setting. No new library.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only. Extends IDEA-WP-22-5 and 22-7.
- Founder decision (§0.2) touched? no - still catalogue and sharing only (IDEA-WP-22-2).
- Naming contract, money, message budget, security touched? no.
- Stage (§4 / §14.3): web app (WP-22).

## Evidence

Founder instruction of 2026-12-22. TikTok's Share Kit guide for Android says apps may share images and video to TikTok
with the standard send intent, which is what a phone browser's share sheet uses; for web apps it points to the Content
Posting API, which needs an approved developer app and is not used here.

## What I did meanwhile

Built as described, marked `GATE: IDEA-WP-22-8`. ⚠️ Verify: the hand-over to the TikTok app on a real Android phone and
a real iPhone, and who TikTok lets put a link in their bio (the post says "Link in my bio").

## Recommendation

AMENDMENT (web app scope), founder approval. Fold into the pending rewrite with IDEA-WP-22-1 to 22-7.
