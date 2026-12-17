---
id: IDEA-WP-04-6
title: "ORDER_CODE_DIGITS is read from process.env but is not in the 13.5 config"
origin_role: catalog-orders-engineer
work_package: WP-04
type: improvement
spec_refs: "§7.7 line 2490, §13.5"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-04-6 - ORDER_CODE_DIGITS is read from process.env but is not in the 13.5 config

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§7.7 line 2490: `let width = Number(process.env.ORDER_CODE_DIGITS ?? 4);`. §13.5 (the zod config, the only place env vars are read) has no `ORDER_CODE_DIGITS`. CLAUDE.md and §13.6 forbid reading `process.env` outside the config module.

## Proposal

Add `ORDER_CODE_DIGITS` (an int, 4-9, default 4) to the §13.5 config schema and `.env.example`. The worker passes it to `configureOrderCodes({ digits })` at start-up.

## Impact on spec

- Sections/lines that would change: §7.7 line 2490 (read from config), §13.5 config table
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no (still `KT-` plus 4-9 digits)
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

The spec text only.

## What I did meanwhile

`modules/orders/code.ts` (`GATE: IDEA-WP-04-6`) takes the width from `configureOrderCodes({ digits })`, defaulting to 4, and never reads `process.env`. Everything else follows the §7.7 sketch:
- six attempts;
- widening after the third failure, up to 9 digits;
- a collision-rate statistic for the > 1% alert.

I did not edit `modules/platform/config.ts` (WP-01's file).

## Recommendation

AMENDMENT: add the config key. WP-01 or WP-10 wires it.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

§7.7's sketch reads `process.env.ORDER_CODE_DIGITS`, but §13.5 says all configuration comes through the zod schema, which has no such key. The build injects the width through `configureOrderCodes({ digits })`. Verdict: **AMENDMENT** (technical errata): add `ORDER_CODE_DIGITS` (int 4-9, default 4) to §13.5 and `.env.example`, and make the §7.7 sketch read it from config.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.7 | 2490, 2503 | Width from env; ops raises it at ~1,000 and ~50,000 orders |
| §13.5 | 5263-5285 | zod config; variables table |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §13.5 owns config ("the only place env vars are read"); §7.7's sketch reads `process.env` directly | §13.5 l.5263; §7.7 l.2490 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec text | - |

### Reasoning

A sketch in a non-owning section contradicts the config rule. Note for ops: `newOrderCode` widens automatically after the third collision, so the config value is a floor, and changing it needs a restart of every worker; the errata says so.

### Outcome actions

- [x] Errata item E9 in `governance/amendments/D-39-week1-technical-errata.md`; WP-01 or WP-10 wires the config key.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
