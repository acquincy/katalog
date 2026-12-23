---
id: IDEA-WP-22-10
title: "Bouncy 3D shop roof"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-5, IDEA-WP-22-8"
status: submitted
verdict:
outcome:
date: 2026-12-22
reviewed_by:
---

# IDEA-WP-22-10 - Bouncy 3D shop roof

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

On 2026-12-22 the founder asked for the violet striped shop roof to feel 3D and be bouncy. It was a flat drawing tilted back.

## Proposal

1. The roof is redrawn as puffed canvas on a pole: each stripe has a lit and a shaded side, the front edge rolls over and
   the scalloped hem has thickness. Same roof on shop cards, previews, the closed-shop page and the landing page.
2. It dips where it is pressed and springs back, bounces once when it first comes into view, and shivers lightly under a
   passing mouse. At rest nothing runs; under "reduce motion" it stays still.
3. The roof of the landing page's 3D stall bounces when tapped. No new library.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only.
- Founder decision (§0.2) touched? no.
- Naming contract, money, message budget, security touched? no.
- Stage (§4 / §14.3): web app (WP-22).

## Evidence

Founder instruction of 2026-12-22.

## What I did meanwhile

Built as described, marked `GATE: IDEA-WP-22-10` (`lib/roof.ts`, `components/roof.tsx`). ⚠️ Verify: feel on a real low-cost Android phone.

## Recommendation

AMENDMENT (web app look), founder approval. Fold into the pending rewrite with IDEA-WP-22-1 to 22-9.
