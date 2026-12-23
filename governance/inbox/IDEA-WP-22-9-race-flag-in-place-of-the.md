---
id: IDEA-WP-22-9
title: "Race flag in place of the purple check"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-5, IDEA-WP-22-7, IDEA-WP-22-8"
status: submitted
verdict:
outcome:
date: 2026-12-22
reviewed_by:
---

# IDEA-WP-22-9 - Race flag in place of the purple check

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

On 2026-12-22 the founder asked for the violet tone-on-tone check to become a black and white race flag check that
moves like a flag or a wave wherever it appears, saw three concepts on the design canvas, and asked for the design to
be built.

## Proposal

1. **Katalog's own pages** (landing page, sign-in, sign-up, verify email) and the **TikTok post**: the whole check
   becomes the flag. Words sit on violet and white stickers so they stay readable. The phone sign-in band no longer
   carries the app coins behind the words; on wide screens the 3D stall still has them.
2. **Shop cards** (customer's shop page, seller's home, settings and setup previews): a wall of solid, still black and
   white checks under the roof, with a violet signboard for the name and details. (Changed the same day at the founder's
   request; first built as plain violet with a finish line rolling across the bottom.)
3. **The 3D stall:** counter and floor are black and white. In front of the flag it has a violet cut-out edge.
4. The folds, shaded in lavender, drift by slowly like a river, mostly sideways. The flag can be grabbed and pulled like
   cloth: it stretches after the finger and springs back. On a phone a sideways drag pulls it and an up or down one still
   scrolls. It stops when off screen or covered, and hangs still under "reduce motion". (Settled the same day: the founder
   found the first waving too noticeable, did not want it stopped entirely, and asked for cloth that can be dragged.)
   No new library.
5. Same request: the "Add sample products" switch came off shop setup, so a new shop opens empty, and the "New account ·
   1 of 2 / 2 of 2" labels came off sign-up.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only. Replaces the check described in IDEA-WP-22-5.
- Founder decision (§0.2) touched? no.
- Naming contract, money, message budget, security touched? no.
- Stage (§4 / §14.3): web app (WP-22).

## Evidence

Founder instructions of 2026-12-22 and the "Race flag" page of the design canvas. "Implement the design made" did not
name a concept; the mix recommended with the concepts (full flag on Katalog's pages, finish line on shop cards) was built.

## What I did meanwhile

Built as described, marked `GATE: IDEA-WP-22-9` (`lib/flag.ts`, `components/flag.tsx`). ⚠️ Verify: smoothness of
the drift and the pull, and battery use, on a real low-cost Android phone.

## Recommendation

AMENDMENT (web app look), founder approval. Fold into the pending rewrite with IDEA-WP-22-1 to 22-8.
