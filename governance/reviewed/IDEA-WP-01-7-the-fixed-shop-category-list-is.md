---
id: IDEA-WP-01-7
title: "The fixed shop category list is referenced but never defined"
origin_role: sre-scale-engineer
work_package: WP-01
type: gap
spec_refs: "§7.2 line 1809; §10.11; §3.3 J1"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-26-shop-category-list.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder
approved: "2026-12-17 by founder; applied in KATALOG.md 1.1"
---

# IDEA-WP-01-7 - The fixed shop category list is referenced but never defined

## Problem

§7.2 line 1809: `category text NOT NULL, -- from fixed list; drives policy gating (F25)`. The fixed list is not
defined anywhere (§10.11 describes gating by terms such as "human hair", and J1 onboarding asks for a category, but
no enumerated list or values appear). Seed data, the onboarding Flow (WP-06) and the policy screen (WP-07) all need it.

## Proposal

Product/trust (G2 + G6) define the list with its policy tier per category (standard / restricted / blocked), e.g.
`fashion`, `beauty`, `food`, `gadgets`, `home`, `hair` (restricted on Model A, D-22), ... Store it in code
(`modules/catalog`) and optionally a CHECK constraint in a later migration.

## Impact on spec

- Sections/lines that would change: §7.2 line 1809 comment; §10.11; §3.3 J1 (category question)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no (values only)
- Money, message budget (§5.3) or security (§10) touched? yes - policy gating (§10.11)
- Stage (§4 / §14.3): Stage 1, needed by WP-06 (week 2)

## Evidence

Search of KATALOG.md for "fixed list" returns only line 1809 and a §10.11 diagram line.

## What I did meanwhile

Seed uses `fashion` (Amaka Styles) and `food` (Mama Tobi's Kitchen) - `GATE: IDEA-WP-01-7` in `db/seed/data.ts`.

## Recommendation

AMENDMENT (product/policy - founder approval), needed before WP-06.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder · **Outcome:** governance/amendments/D-26-shop-category-list.md · **Reviewer:** spec-keeper (G1)

### Summary

`shops.category` is "from fixed list" but the list's machine values and their policy tier are defined nowhere. The reviewer found the intended labels in J1 (nine options, l.594-602) and the tier rules in §10.11, but not the mapping between them, and "Hair care & accessories" straddles a hard-blocked item (human hair). Verdict: **AMENDMENT** for the **founder** (policy gating is a founder call, D-22).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.2 | 1809-1810 | `category ... from fixed list; drives policy gating (F25)`; `policy_tier` standard/restricted/blocked |
| §3.3 J1 | 592-602, 631 | Category picker with nine labels; refusals at the category step |
| §10.11 | 3798-3807, 3814 | Allowed / prohibited / borderline table; "Seller picks category from a fixed list" |
| §5.1 F25 | 1311 | Human hair banned; default not allowed on the shared number |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - supports D-22 category gating; does not change it | §0.2; §2 D-22 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - values only; column `category text` unchanged | §7.2 l.1809 |
| 4 | Owning section §0.6 | §10.11 owns policy gating; J1 (§3) shows the list as intent only; §8 has no copy keys for it yet | §10.11 l.3798-3805; §3.3 l.592-602 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - needed by WP-06 (week 2 category gate) | §14.3 l.5636 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | policy - category tiers decide what is blocked on the shared number (Commerce Policy, R2/R14) | §10.11 l.3798-3807; F25 l.1311 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - internal spec search; J1 list found by the reviewer at l.594-602 | KATALOG.md |

### Reasoning

The proposer is right that WP-06 cannot build the category gate without values and tiers, but wrong that nothing exists: J1 already lists the categories. The amendment proposes codes for the J1 labels and a tier for each, taken from the §10.11 table. Two choices are genuinely the founder's: whether "Hair care & accessories" is offered at all on the shared number (recommended: yes, as `restricted`, with human-hair products hard-blocked per product), and how "Something else" is treated (recommended: `restricted`, every product reviewed). Until approved, the seed's `fashion` / `food` values stand, marked `GATE: IDEA-WP-01-7`.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-26-shop-category-list.md` (awaiting founder).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
