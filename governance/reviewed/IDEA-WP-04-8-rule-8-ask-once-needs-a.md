---
id: IDEA-WP-04-8
title: "Rule 8 ask-once needs a remembered choice that active_persona cannot hold"
origin_role: catalog-orders-engineer
work_package: WP-04
type: gap
spec_refs: "§8.2 rule 8 line 2648, §7.3 conversations"
status: reviewed
verdict: ALIGNED
outcome: docs/adr/0006-persona-chosen-flag.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-04-8 - Rule 8 ask-once needs a remembered choice that active_persona cannot hold

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§8.2 rule 8 (line 2648) says a seller sending something ambiguous is asked once ([Manage my shop] / [Shop as customer]), "then remember it in `active_persona`".

`conversations.active_persona` defaults to `'customer'`, so a fresh row cannot tell "never asked" apart from "chose customer". Without a separate flag, either:
- the seller is asked on every "hi"; or
- the seller is never asked.

## Proposal

Pick one of these two options:
1. Store `persona_chosen: true` in `conversations.seller_ctx` (no migration). This is what I did.
2. Make `active_persona` nullable with NULL meaning "not asked yet" (a migration, owned by WP-01).

## Impact on spec

- Sections/lines that would change: §8.2 rule 8 wording; §7.3 `seller_ctx` documented keys
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

`modules/conversation/router.test.ts` ("personas") and `engine.test.ts` (Amaka is asked once, then gets the seller menu).

## What I did meanwhile

`SellerCtx.persona_chosen` in `modules/conversation/types.ts` (`GATE: IDEA-WP-04-8`) is set by `sel:mode:*`. A seller command, an image or a deep link routes by rules 6 and 7 without asking.

## Recommendation

AMENDMENT: document option 1 (no schema change).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** docs/adr/0006-persona-chosen-flag.md · **Reviewer:** spec-keeper (G1)

### Summary

Rule 8 says a seller sending something ambiguous is asked once and the answer is remembered in `active_persona`, but `active_persona` defaults to `customer`, so "never asked" and "chose customer" look the same. The build keeps the answer in `active_persona` and records `persona_chosen: true` in `seller_ctx`. Verdict: **ALIGNED** - an implementation detail that makes rule 8 work without a migration; ADR documents the key.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §8.2 r8 | 2648 | Ask once, remember in `active_persona` |
| §7.2 | 2084, 2088 | `active_persona persona NOT NULL DEFAULT 'customer'`; `seller_ctx jsonb` |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no column change; a documented key in existing `seller_ctx jsonb` | §7.2 l.2088 |
| 4 | Owning section §0.6 | pass - §8.2 rule 8 says ask once and remember in `active_persona`; the flag records only "asked" | §8.2 l.2648 |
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
| 16 | Evidence quality §0.8 | pass - router and engine tests (Amaka asked once) | modules/conversation/router.test.ts |

### Reasoning

The spec's intent is fully met and the chosen value still lives in `active_persona` as written. Making the column nullable would touch the §7.2 DDL (naming contract approval) for no benefit. The `seller_ctx` comment in §7.2 lists example keys only, so adding one documented key is within the column's design.

### Outcome actions

- [x] ADR drafted: `docs/adr/0006-persona-chosen-flag.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
