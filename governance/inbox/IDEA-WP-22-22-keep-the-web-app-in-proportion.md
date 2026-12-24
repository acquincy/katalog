---
id: IDEA-WP-22-22
title: "Keep the web app in proportion inside other apps' browsers"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "§5.1"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-22 - Keep the web app in proportion inside other apps' browsers

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Opened from a post in the X app, the site was out of proportion (founder, 2026-12-23). Three causes, the first two
reproduced on a computer:

- The app can change the page's height while it is open. The landing page's lengths came from that height, so mid-scroll the 3D
  stall vanished and the page jumped to another section.
- Android in-app browsers enlarge letters to the phone's text size but not the boxes around them: the Katalog name ran
  under the Chat button and headlines took four lines.
- X keeps the post folded over the bottom of the page, where our main buttons are pinned.

## Proposal

- `lib/screen-fit.ts` runs before the first paint. It reads the screen's height once and keeps it while the page is scrolled.
- Titles and the logo keep their size when an app enlarges text; everything meant for reading still grows.
- In X only, the bottom button bar (`.thumb-bar`) scrolls with the page once it reaches its place, so it can be moved clear.
- Pop-ups are never taller than the screen; they scroll inside instead.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md.
- Founder decision (§0.2) touched? no (web app is under the IDEA-WP-22-1 directive)
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): web app (WP-22)

## Evidence

Founder report in chat, 2026-12-23. Not yet seen on a real phone inside X.

## What I did meanwhile

Built it, marked `// GATE: IDEA-WP-22-22`; tests in `lib/screen-fit.test.ts`.

## Recommendation

ALIGNED: a fix to how the approved design displays, with no change to what it does.
