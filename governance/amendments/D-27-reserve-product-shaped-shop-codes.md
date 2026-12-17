---
id: AMD-D-27
decision_id: D-27
from_idea: IDEA-WP-04-3
title: "Reserve product-shaped codes (P + digits) from shop short codes"
status: awaiting-lead-engineer
approver: founder+lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-27. Reserve product-shaped codes (`P` + digits) from shop short codes

**Context.** The deep-link grammar (§8.1 l.2572-2576) and regex (l.2596) accept any shop code matching `[A-Z][A-Z0-9]{1,5}`, so `P12` is a valid shop code (§7.2 l.1803 CHECK agrees). Model B tokens drop the shop part (`[P12.7Q]`, §8.1 l.2621). On a seller's own number `[P12]` is therefore ambiguous: shop P12, or product P12 of the implied shop. §8.1 l.2583 already reserves `SELL`, `HELP`, `KT`, `MENU` and `STOP`.

**Decision.** Shop short codes never match `^P[0-9]+$`. The generator skips such codes and the validator rejects them. The parser keeps the build's rule: on a number that belongs to one shop (Model B), a bare `P\d+` token is a product; elsewhere it is a shop code (which can no longer exist).

**Consequences.**
- Naming contract: one more reserved shape for shop codes (§0.9 l.138, §8.1 l.2583).
- Data: forward-only migration adds `CHECK (short_code !~ '^P[0-9]+$')` to `shops`. No existing shop is affected (no real shops yet).
- Code: WP-06 short-code generator and validator; `modules/conversation/deeplink.ts` keeps `GATE: IDEA-WP-04-3` until approved, then the comment is removed.
- Cost, security, scale: none.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-27 \| Shop codes never look like product codes (P + digits) \| Accepted \|` |
| §8.1 | 2583 | "Codes `SELL`, `HELP`, `KT`, `MENU` and `STOP` are reserved and never given to shops." | "... are reserved and never given to shops, and no shop code matches `P` followed only by digits (D-27), so Model B's shop-less `[P12]` is never ambiguous." |
| §0.9 | 138 | Codes row | append "; shop codes never match `P[0-9]+` (D-27)" |
| §7.2 | 1803 | `short_code ... CHECK (short_code ~ '^[A-Z][A-Z0-9]{1,5}$')` | add `AND short_code !~ '^P[0-9]+$'` (applied by a new migration, not by editing 0001) |

## Approval

- Approver: founder and lead engineer (naming contract)
- Recommended answer: approve.
- Decision: founder APPROVED 2026-12-17; lead-engineer countersign pending (naming contract change needs both, governance/README.md §1.3). KATALOG.md not yet edited.
- Date: 2026-12-17 (founder)
- Notes:
