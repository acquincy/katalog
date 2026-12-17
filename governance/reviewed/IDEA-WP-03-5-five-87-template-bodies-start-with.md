---
id: IDEA-WP-03-5
title: "Four §8.7 template bodies start with a variable against §8.7's own rule"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: conflict
spec_refs: "§8.7 l.2871, §8.7 table l.2874-2888"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-31-week1-copy-and-template-corrections.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder
approved: "2026-12-17 by founder; applied in KATALOG.md 1.1"
---

# IDEA-WP-03-5 - Four §8.7 template bodies start with a variable against §8.7's own rule

## Problem

§8.7 l.2871: "Variables never start or end the body." (Meta also rejects template bodies that begin or end with a parameter.) Four bodies in the §8.7 table (l.2874-2888) start with `{{1}}`: `customer_order_confirmed`, `customer_order_declined`, `customer_order_delivered`, `customer_back_in_stock`. Submitted as written they would be rejected at Meta review.

## Proposal

Prefix each with fixed words, e.g. "Your order from {{1}} ..." / "Update from {{1}}: ..." / "Good news from {{1}}: ...". The product-conversation-designer writes the final wording; the spec table is updated before templates are submitted (Week 0 template submission).

## Impact on spec

- Sections/lines that would change: §8.7 table rows for the four templates
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no (but a rejected template means critical messages defer)
- Stage (§4 / §14.3): 1 (and 2 for back_in_stock)

## Evidence

Spec rule at l.2871 is itself the evidence of the conflict. Meta template guidelines state that parameters cannot be at the start or end of the body (re-check with a dated link alongside IDEA-WP-03-1).

## What I did meanwhile

`templates/*.yaml` copy the §8.7 bodies verbatim (KATALOG.md is the source of truth). `templateRuleProblems()` in `modules/notify/templates.ts` flags them; `modules/notify/templates.test.ts` has an allowlist `KNOWN_RULE_EXCEPTIONS` with exactly these four (`// GATE: IDEA-WP-03-5`, "this list must not grow"), so any new violation fails the test.

## Recommendation

AMENDMENT: rewrite the four bodies; then empty the allowlist.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder · **Outcome:** governance/amendments/D-31-week1-copy-and-template-corrections.md · **Reviewer:** spec-keeper (G1)

### Summary

§8.7 says "variables never start or end the body", yet four bodies start with `{{1}}`: `customer_order_confirmed`, `customer_order_declined`, `customer_order_delivered`, `customer_back_in_stock` (the file name says "five"; the count is four). Templates are kept verbatim and the test allowlists exactly these four. Verdict: **AMENDMENT** - rewrite the four openings with fixed, non-promotional words before templates are submitted (founder approves wording via product-conversation-designer).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §8.7 | 2869-2872 | Rules: no promotional words in UTILITY; variables never start or end the body |
| §8.7 | 2874-2888 | Template table (rows l.2876-2888) |
| F8 | 1294 | Promotional content turns a utility template into marketing |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §8.7 owns templates and contradicts itself (rule l.2871 vs table rows) | §8.7 l.2871-2888 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | template category risk - rewording must stay strictly transactional (no promotional words) | F8 l.1294; §8.7 l.2870 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | relies on Meta's template rule (believed: no variable at start or end); two more bodies end with `{{4}}.` | §8.7 l.2871 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | partial - the conflict is internal; Meta's rule needs a dated source (bundle with IDEA-WP-03-1) | §0.8 l.123 |

### Reasoning

The spec's own rule is the evidence. The reviewer found two more bodies to check: `seller_order_paid` and `customer_payment_received` end with `{{4}}.` - whether a trailing full stop satisfies Meta's "not at the end" rule is unverified, so the amendment adds fallback wording for them. Wording must avoid "Good news!"-style promotional tone in UTILITY templates (F8); the draft uses "Order update:". Templates are submitted in week 4 (WP-16), so this must be approved before then.

### Outcome actions

- [x] Item C2 in `governance/amendments/D-31-week1-copy-and-template-corrections.md` (awaiting founder).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
