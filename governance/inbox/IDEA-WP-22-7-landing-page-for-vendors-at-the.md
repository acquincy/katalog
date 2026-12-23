---
id: IDEA-WP-22-7
title: "Landing page for vendors at the site root, with a 3D shop scene"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-5"
status: submitted
verdict:
outcome:
date: 2026-12-22
reviewed_by:
---

# IDEA-WP-22-7 - Landing page for vendors at the site root, with a 3D shop scene

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

A vendor who opens the site's address signed out is sent straight to the sign-in form. Nothing tells them what
Katalog is, what they get, or what stays in their hands. On 2026-12-22 the founder asked for a landing page that
tells vendors everything to expect, with a bold concept, 3D animation, the social apps' icons, and the app's own
design principles.

## Proposal

1. **Concept: "Your phone is now a shop."** A phone stands up as a market stall in 3D: awning, shelves, product
   photos with price stickers, a K sign. As the page scrolls the stall folds away and the photos scatter (pictures
   lost in the gallery), they fly back on to the shelves with prices, one string (the shop link) threads through
   the social apps' coins, and a WhatsApp message lands with the list and the total.
2. **Sections after the story:** name your shop and watch its card change; what you get, as goods on a shelf; two
   hanging signs, "We do" and "We don't"; four questions; a shop shutter that rolls up on the final button.
3. **Look:** the Sticker design (IDEA-WP-22-5) unchanged: violet, ink, lavender, no green, pill buttons, coins for
   the app icons. TikTok joins the drawn app marks.
4. **Address:** signed-out visitors to `/` see it, with the address unchanged (a rewrite to `/about`, decided by the
   session cookie being absent). Signed-in sellers still get their shop at `/`. `/about` opens it for anyone.
5. **Library:** `three` 0.188 (MIT), loaded only on this page, after the page has painted. Phones asking for less
   motion or less data, or without WebGL, get a still picture instead.

6. **Words (founder, 2026-12-23):** design kept, copy cut hard and led by what vendors hear all day ("how much
   for this one?", "Is this available?"); the scattered-photos words stay as first written.
   "Change a price once" and its turning price tiles are gone: the founder does not see it as a selling point.
7. **The link (founder, 2026-12-23):** no longer a solid string that ties the apps together. A white streak runs through
   them, lights each app as it passes, fades out, rests and goes again. "We do / We don't" became one part, "It stays between
   you and your customer", with one sale as a chat: cart, answer, payment made, on its way. No username card, no TikTok-post claim; the footer links around
   the page and to `/terms`. The terms are a first draft of what the app does today, not read by a lawyer. **For the
   founder to settle:** a contact address, a minimum age, which goods are banned, which law applies, and how a seller closes
   a shop and has their data removed (the app has no way to yet).

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only.
- Founder decision (§0.2) touched? no - the page describes the catalogue-and-sharing scope of IDEA-WP-22-2 and says
  plainly that Katalog takes no payments and never holds money (PR-8).
- Naming contract (§0.9 / §7.2) touched? no.
- Money, message budget (§5.3) or security (§10) touched? no. The cookie check only picks a page; it is not access
  control (IDEA-WP-22-3).
- Stage (§4 / §14.3): web app (WP-22).

## Evidence

Founder instruction of 2026-12-22. Every claim on the page was checked against the web app's code.

## What I did meanwhile

Built as described, marked `// GATE: IDEA-WP-22-7`. The page says nothing about price: **the founder has not set one
for the web app**, and vendors will ask. The sign-up it leads to is still the walk-through of IDEA-WP-22-3, so the
page should not be promoted publicly until real sign-in is built.

## Recommendation

AMENDMENT (web app scope), founder approval. Fold into the pending rewrite with IDEA-WP-22-1 to 22-6.
