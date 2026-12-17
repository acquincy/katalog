---
id: IDEA-WP-01-5
title: "Two incompatible Kobo types and kobo() helpers in §9.14 and §13.6"
origin_role: sre-scale-engineer
work_package: WP-01
type: conflict
spec_refs: "§9.14 lines 3364, 3439-3443; §13.6 rule 1 lines 5299-5320"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-01-5 - Two incompatible Kobo types and kobo() helpers in §9.14 and §13.6

## Problem

Two definitions of money conflict:

- §13.6 rule 1 (lines 5299-5320, `modules/platform/money.ts`): `type Kobo = number & { __brand: 'Kobo' }` and
  `kobo(n)` that BRANDS an integer kobo value (`kobo(3_500_000)` = ₦35,000); `naira(n)` converts naira to kobo.
- §9.14 (lines 3364, 3439-3443, `modules/payments/provider.ts`): `type Kobo = number & { __brand: "kobo" }`
  (different brand string, so the two types are not assignable to each other) and `kobo(naira)` that CONVERTS
  naira to kobo (`kobo(35000)` = 3,500,000) and rejects negatives.

The same function name with a x100 difference in meaning is a classic money bug at the payments boundary.

## Proposal

One money module: `modules/payments/provider.ts` re-exports `Kobo` from `@katalog/platform` and does not define its
own `kobo()`; callers use platform `naira()` for naira->kobo. Amend §9.14 to import `Kobo` from
`modules/platform/money.ts` and drop its `kobo` helper.

## Impact on spec

- Sections/lines that would change: §9.14 lines 3364 and 3439-3443
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? yes - money types (no behaviour change; removes ambiguity)
- Stage (§4 / §14.3): Stage 1, week 1 (WP-05 builds the adapter now)

## Evidence

`modules/payments/provider.ts` typechecks with the platform `Kobo`; all §9.14 member signatures otherwise copied verbatim.

## What I did meanwhile

Implemented as proposed (`GATE: IDEA-WP-01-5` in `modules/payments/provider.ts`). WP-05 should keep it.

## Recommendation

AMENDMENT (money-related text in §9.14; technical-only, but payments-engineer should co-sign).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

§13.6 rule 1 and §9.14 define two `Kobo` brands and two `kobo()` functions that differ by a factor of 100 (`kobo(3_500_000)` brands kobo; `kobo(35000)` converts naira). The idea keeps one `Kobo` in `modules/platform/money.ts` and drops the §9.14 helper; callers convert naira with `naira()`. Verdict: **AMENDMENT** (technical errata touching money text; lead engineer, payments-engineer co-signs).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.6 r1 | 5299-5320 | `Kobo` brand `'Kobo'`; `kobo(n)` brands an integer; `naira(n)` converts |
| §9.14 | 3364 | `Kobo` brand `"kobo"` |
| §9.14 | 3439-3443 | `kobo(naira)` converts naira to kobo |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §9 owns money rules; the money type itself is tooling (§13.6 r1); the fix makes §9.14 use the §13.6 type | §9.14 l.3364, l.3439-3443; §13.6 r1 l.5299-5320 |
| 5 | Money as kobo / LLM never decides money | pass - removes a x100 ambiguity (`kobo()` brands in one place, converts naira in the other); integer kobo kept | §13.6 r1 l.5305-5309 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - one money module in `modules/platform`, re-exported | §6.5 l.1504 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - typecheck evidence; spec text is the conflict | modules/payments/provider.ts |

### Reasoning

Two functions with the same name and a x100 difference is exactly the class of money bug §13.6 rule 1 exists to prevent. The change alters no amount, fee or flow; it removes the ambiguity. Because the edited text sits in §9 (money's owning section), the payments engineer co-signs, but it is still technical-only, so no founder approval is needed.

### Outcome actions

- [x] Errata item E3 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
