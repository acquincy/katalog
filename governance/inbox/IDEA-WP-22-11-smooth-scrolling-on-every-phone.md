---
id: IDEA-WP-22-11
title: "Smooth scrolling on every phone"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-7, IDEA-WP-22-9, IDEA-WP-22-10"
status: submitted
verdict:
outcome:
date: 2026-12-22
reviewed_by:
---

# IDEA-WP-22-11 - Smooth scrolling on every phone

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

On 2026-12-22 the founder found scrolling glitchy in places on a phone. Causes: the draggable flag swallowed any swipe that
leaned sideways; every scroll counted as pulling the cloth; the flag, the colour wipes and the 3D stall were all redrawn in the same
frames; the pinned stage was only as tall as the screen with the address bar showing, leaving a gap once the bar slid away.

## Proposal

1. A swipe always scrolls unless it is plainly sideways (`lib/swipe.ts`).
2. Nothing decorative is drawn while the page moves; the flag, the roof and the resting stall wait (`lib/scrolling.ts`).
3. Colours open as discs that are only scaled. The 3D is made ready before it shows and draws more softly on a phone that cannot keep up.
4. The stage is as tall as the screen without the address bar; its contents fit the screen with it. Older browsers get a plain fallback.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only.
- Founder decision (§0.2) touched? no.
- Naming contract, money, message budget, security touched? no.
- Stage (§4 / §14.3): web app (WP-22).

## Evidence

Founder report of 2026-12-22. Old and new production builds swiped in turn in one Chrome, processor slowed 4 times: long pauses
38-56 per run before, 1-5 after; slow frames in the story 13-20% before, 5-8% after; just below it 54-59% before, 5-20% after.

## What I did meanwhile

Built as described, marked `GATE: IDEA-WP-22-11`. ⚠️ Verify: on a real iPhone and a real low-cost Android phone.

## Recommendation

AMENDMENT (web app look), founder approval. Fold into the pending rewrite with IDEA-WP-22-1 to 22-10.
