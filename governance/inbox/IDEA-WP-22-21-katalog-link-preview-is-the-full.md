---
id: IDEA-WP-22-21
title: "Katalog link preview is the full K logo"
origin_role: founder
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-4"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-21 - Katalog link preview is the full K logo

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The preview shown under a shared mykatalog.store link was flat violet with a very faint K and small
text. In a chat it looked like a blank card. The founder asked on 2026-12-23 for the full K logo instead.

## Proposal

- Katalog's own preview (`/preview.png`) is the K sign with the name Katalog under it: solid white on
  violet, large and centred, so apps that crop to a square still show all of it. (First built as the K
  alone; the founder asked for the sign and the name later the same day.)
- The same card stands in when a shop or product link no longer exists.
- The picture's address carries a version (`?v=3`), because chat apps remember pictures by address.
- Previews of real shops and products are unchanged: name, photo, price and @username.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md. Changes the preview part of IDEA-WP-22-4 (pending).
- Founder decision (§0.2) touched? no (web app is under the IDEA-WP-22-1 directive)
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app (WP-22)

## Evidence

Founder request in chat, 2026-12-23.

## What I did meanwhile

Built it: `logoCard()` in `lib/server/share-card.tsx` (carries `// GATE: IDEA-WP-22-21`), `LOGO_NAME` and
`LOGO_PREVIEW` in `lib/logo.ts`, used by `app/layout.tsx`, `app/about/page.tsx` and the three `preview.png` routes.

## Recommendation

ALIGNED with the founder's direction; fold into the IDEA-WP-22-4 amendment when it is drafted.
