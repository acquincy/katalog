---
id: IDEA-WP-22-13
title: "Split sign-in screens with a 3D shop key"
origin_role: founder
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-5, IDEA-WP-22-8, IDEA-WP-22-12"
status: submitted
verdict:
outcome:
date: 2026-12-22
reviewed_by:
---

# IDEA-WP-22-13 - Split sign-in screens with a 3D shop key

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

On 2026-12-22 the founder asked for the sign-up screen to go back to its first shape, cut in half, with a 3D design about
signing in to the shop, "like a key or something". It was a plain form, with the landing page's stall beside it on wide screens only.

## Proposal

1. Sign in, sign up and verify email are cut in half: a violet half with the picture, a white half with the form. On a phone
   the violet half is on top and the form rises over it.
2. The picture is the shop as a lock and a big K key. The key goes into the keyhole and turns, the sign on the
   roof flips from Closed to Open, then it locks up again: a loop of under nine seconds (founder, 2026-12-22, second message).
   While a form is being sent the shop stays open.
3. A still picture stands in with "reduce motion", with data saving on, or without WebGL. No new library.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no. The picture hears only that a form is being sent, never what is typed.
- Stage (§4 / §14.3): web app, WP-22

## Evidence

Founder instruction of 2026-12-22.

## What I did meanwhile

Built it, marked `GATE: IDEA-WP-22-13` (`app/(auth)/layout.tsx`, `components/auth/auth-key.tsx`, `components/auth/key-scene.ts`,
`lib/shop-key.ts`). The drawing code shared with the landing page's stall moved to `lib/toon.ts`. `lib/key-scene.test.ts` checks
that the key cuts through nothing. `components/auth/auth-stall.tsx` is no longer used.
⚠️ Verify: feel on a real low-cost Android phone.

## Recommendation

ALIGNED (look only). Replaces the sign-in part of IDEA-WP-22-8 and the plain sign-in screens of IDEA-WP-22-12.
