---
id: IDEA-WP-04-3
title: "Shop code P12 collides with the Model B product-only token"
origin_role: catalog-orders-engineer
work_package: WP-04
type: conflict
spec_refs: "§8.1 lines 2596-2597 and 2621, §0.9"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-27-reserve-product-shaped-shop-codes.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder+lead-engineer
approved: "2026-12-17 by founder; lead-engineer countersign pending"
---

# IDEA-WP-04-3 - Shop code P12 collides with the Model B product-only token

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§8.1 lines 2596-2597: the token regex `\[([A-Z][A-Z0-9]{1,5})(?:-(P\d{1,6}))?(?:\.([A-Z0-9]{2,4}))?\]` accepts a shop code such as `P12`. §8.1 line 2621 says Model B tokens drop the shop (`[P12.7Q]`).

So for a Model B number, `[P12]` is ambiguous: it could be shop P12's front page or product P12 of the implied shop. Short codes are generated from the shop name (§0.9), so a shop called "P12 Fashion" could get `P12`.

## Proposal

Reserve the pattern `P\d+` from shop short codes, the way §8.1 already reserves SELL, HELP, KT, MENU and STOP. The short-code generator and validator (WP-06) should reject it.

## Impact on spec

- Sections/lines that would change: §8.1 reserved-code list; §0.9 short-code rule
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? yes: adds a reserved shape for shop codes
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1 (Model B is later, but codes are minted from Stage 1)

## Evidence

Spec text only (§8.1 lines 2596-2597, 2621).

## What I did meanwhile

`parseDeepLink(text, { shopImplied })` in `modules/conversation/deeplink.ts` (`// GATE: IDEA-WP-04-3`):
- With `shopImplied` (Model B), `[P12]` is read as a product.
- Otherwise it is read as a shop code, which matches the §8.1 regex verbatim.

The engine sets `shopImplied` only when the phone_number_id belongs to a shop's own number.

## Recommendation

AMENDMENT: reserve `P\d+` and note it in §0.9.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder+lead-engineer · **Outcome:** governance/amendments/D-27-reserve-product-shaped-shop-codes.md · **Reviewer:** spec-keeper (G1)

### Summary

The token regex accepts a shop code like `P12`, and Model B tokens drop the shop (`[P12.7Q]`), so on a seller's own number `[P12]` is ambiguous. The idea reserves the shape `P` + digits from shop short codes, as `SELL`, `HELP`, `KT`, `MENU` and `STOP` already are. Verdict: **AMENDMENT** - naming-contract change, so founder **and** lead engineer approve.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §8.1 | 2572-2583 | Token grammar; reserved codes |
| §8.1 | 2596 | `TOKEN` regex |
| §8.1 | 2621 | Model B token has no shop part |
| §7.2 | 1803 | `short_code CHECK (short_code ~ '^[A-Z][A-Z0-9]{1,5}$')` |
| §0.9 | 138 | Codes summary |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | touches the naming contract (codes): adds a reserved shape for shop short codes | §0.9 l.138; §7.2 l.1803 |
| 4 | Owning section §0.6 | §8.1 owns the token grammar and the reserved list; §0.9 summarises codes | §8.1 l.2572-2583, l.2621 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | Model B is Stage 2, but codes minted from Stage 1 are permanent, so decide now | §14.3 l.5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec text only (regex admits `P12` as a shop code) | §8.1 l.2596 |

### Reasoning

A real ambiguity with a cheap fix, and it must be fixed before any shop gets a P-number code, because a minted short code appears on printed status images. The build's meanwhile parser (`shopImplied` only for a shop's own number) is correct. The amendment also adds a DB CHECK through a forward-only migration so the rule cannot be bypassed by an admin edit.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-27-reserve-product-shaped-shop-codes.md` (awaiting founder + lead engineer).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
