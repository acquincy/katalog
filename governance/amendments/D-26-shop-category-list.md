---
id: AMD-D-26
decision_id: D-26
from_idea: IDEA-WP-01-7
title: "Canonical shop category list and its policy tiers"
status: approved
approver: founder
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on: 2026-12-17
applied_in_version: "1.1"
---

# D-26. Canonical shop category list and its policy tiers

**Context.** §7.2 l.1809 says `shops.category` is "from fixed list; drives policy gating (F25)", and §10.11 l.3814 says "Seller picks category from a fixed list". The list itself appears only as journey intent in J1 (§3.3 l.594-602: Clothes & fashion, Shoes & bags, Food & drinks (cooked), Beauty & skincare, Hair care & accessories, Phones & gadgets, Home & kitchen, Kids & baby, Something else). Nothing maps those labels to stored values or to `shops.policy_tier` (`standard` / `restricted` / `blocked`, §7.2 l.1810), and "Hair care & accessories" straddles a Meta-prohibited item (human-hair wigs and extensions, F25 l.1311, §10.11 l.3788). WP-06 (week 2) cannot build the category gate without this.

**Decision.** The fixed list is the nine J1 categories, stored as these codes, each with a starting `policy_tier`. Product-level screening (§10.11 pipeline) still runs on every product in every category.

| Code | Label (copy key `s.category.<code>`) | Starting `policy_tier` | Notes |
|---|---|---|---|
| `fashion` | Clothes & fashion | standard | |
| `shoes_bags` | Shoes & bags | standard | |
| `food_cooked` | Food & drinks (cooked) | standard | Alcohol is blocked per product (F25) |
| `beauty` | Beauty & skincare | standard | Products with medical/drug claims go to review per product (§10.11 l.3804) |
| `hair` | Hair care & accessories | **restricted** | Every product reviewed; human-hair wigs/extensions hard-blocked per product on Model A |
| `gadgets` | Phones & gadgets | standard | |
| `home` | Home & kitchen | standard | |
| `kids` | Kids & baby | standard | |
| `other` | Something else | **restricted** | Every product reviewed until staff reclassify the shop |

A shop whose description names a prohibited category (§10.11 l.3803) is refused at the category step with a clear reason, as J1 l.631 already says; there is no `blocked` category in the picker.

**Consequences.**
- Code: `modules/catalog` exports the list; WP-06 sets `policy_tier` from it; a forward-only migration adds `CHECK (category IN (...))`. Seed data uses `fashion` and `food_cooked` (the seed's `food` changes).
- Copy: nine `s.category.*` keys in `/copy` (row title ≤ 24 chars - all fit).
- Trust: the `hair` and `other` review load lands on the human review queue (SLA 24 h, §10.11 l.3815). R14 (§15.1 l.5882) is partly mitigated: hair sellers can trade non-human-hair products.
- Cost (§5.3): none. Scale (§11): none.
- Open: ⚠️ §10.11 l.3796 (synthetic hair restricted or only human hair) still decides how strict `hair` review is.

**Status.** Accepted (founder, 2026-12-17). Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-26 \| Canonical shop category list and policy tiers \| Accepted \|` |
| §2 | after D-25 (l.518) | - | This entry (Context / Decision / Consequences / Status) |
| §7.2 | 1809 | `-- from fixed list; drives policy gating (F25)` | `-- one of §10.11 "Category list" codes; drives policy_tier (D-26)` |
| §10.11 | after l.3805 | - | New sub-table "Category list (D-26)" = the table above |
| §3.3 J1 | 594-602 | labels | unchanged (labels match the copy keys) |

## Approval

- Approver: founder
- Decision for the founder: (1) approve the list; (2) confirm `hair` is offered as `restricted` rather than removed from the picker; (3) confirm `other` = `restricted`.
- Recommended answer: approve all three as drafted.
- Decision: APPROVED by the founder as drafted (recommended answer accepted).
- Date: 2026-12-17
- Notes:
