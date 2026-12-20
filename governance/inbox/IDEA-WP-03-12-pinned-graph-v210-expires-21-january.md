---
id: IDEA-WP-03-12
title: "Pinned Graph v21.0 expires 21 January 2027"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: risk
spec_refs: "§13.5, §13.6 rule 14"
status: submitted
verdict:
outcome:
date: 2026-12-17
reviewed_by:
---

# IDEA-WP-03-12 - Pinned Graph v21.0 expires 21 January 2027

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

`WA_GRAPH_VERSION` is pinned to v21.0. Meta's version table lists v21.0 as expiring on 21 January 2027, about five weeks after this was filed and inside the six-week plan.

## Proposal

Bump the pin in `.env.example` and the test placeholders to a version that will outlive Stage 1, by PR with contract tests (§13.5). Choose the version when doing the bump.

## Impact on spec

- Sections/lines that would change: none; §13.5 already says the pin is "bumped by PR with contract tests"
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): 1

## Evidence

- https://developers.facebook.com/docs/graph-api/changelog/versions/ read 2026-12-17: v21.0 released 2 Oct 2024, expires 21 Jan 2027. The newest version listed was v26.0 (29 Jul 2026).
- Read calls from app "Katalog Test" on 2026-12-17 using `/v21.0/` and `/v25.0/` both succeeded, and both answered with the header `facebook-api-version: v27.0`. So the requested version may already not be the one that serves us. The reason is not confirmed.

## What I did meanwhile

Kept v21.0. One real send through it was accepted.

## Recommendation

ALIGNED: the spec already allows the bump. Needs a small work item before 21 January 2027.
