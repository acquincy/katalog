---
id: IDEA-WP-04-2
title: "Hello flow copy keys missing from the 8.5 table"
origin_role: catalog-orders-engineer
work_package: WP-04
type: gap
spec_refs: "§8.1 line 2618, §8.5, §8.2 rules 2 and 8"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-31-week1-copy-and-template-corrections.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder
approved: "2026-12-17 by founder; applied in KATALOG.md 1.1"
---

# IDEA-WP-04-2 - Hello flow copy keys missing from the 8.5 table

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The week-1 hello flow needs strings that the §8.5 copy table does not list:
- §8.1 line 2618 (first contact without a token) describes a welcome with buttons, and there is no key for it.
- The "token missing / which shop?" prompt.
- The §8.2 rule 2 opted-out notice and STOP confirmation.
- The §8.2 rule 8 persona question ([Manage my shop] / [Shop as customer]).
- The "coming soon" reply for features whose WP has not landed.
- The generic stale-tap answer (§8.4 "always gets an explicit answer").
- The variant-summary and stock-hint fragments that `c.product_card` takes as variables.

Two further issues:
- §8.5 `c.menu` is a LIST, but the hello demo (WP-04.md: "unknown number gets welcome + main menu buttons") needs reply buttons.
- The §8.2 line 2656 own-shop preview text is 85 characters, over the 60-character footer limit (F33).

## Proposal

Add these keys to §8.5 with the texts now in `copy/en-NG.ts`:
- `c.welcome`, `c.which_shop`, `c.shop_paused`
- `c.opted_out_notice`, `c.stop_confirm`
- `c.product_card.preview` (a body line, not a footer)
- `c.variant_summary.sizes`, `c.variant_summary.one`, `c.stock_hint.in_stock`, `c.stock_hint.low`, `c.stock_hint.sold_out`
- `s.persona_ask`, `common.coming_soon`, `common.stale_tap`
- buttons `btn.manage_shop`, `btn.shop_as_customer`, `btn.my_orders`, `btn.help`

Keep the first-contact message as buttons ([Menu] [My orders] [Help]). Use the `c.menu` LIST when the customer already has a shop context.

## Impact on spec

- Sections/lines that would change: §8.5 copy table; §8.2 line 2656 (preview placement)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1 (week 1)

## Evidence

- `copy/en-NG.test.ts` worst-case length checks pass for every new key.
- WP-04.md acceptance text names the buttons reply.

## What I did meanwhile

Keys added to `copy/en-NG.ts` (`GATE: IDEA-WP-04-2` comments), with matching WORST entries in `copy/en-NG.test.ts`. The composers are in `modules/conversation/messages.ts`.

## Recommendation

AMENDMENT: adopt the keys (the product-conversation-designer may reword them). The Pidgin translations follow in the language WP.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder · **Outcome:** governance/amendments/D-31-week1-copy-and-template-corrections.md · **Reviewer:** spec-keeper (G1)

### Summary

The week-1 hello flow needs strings that §8.5 does not list (welcome, "which shop?", opted-out notice, STOP confirmation, persona question, coming soon, stale tap, variant/stock fragments, four button titles). The own-shop preview text in §8.2 is 85 characters, too long for a footer. Verdict: **AMENDMENT** (copy → founder via product-conversation-designer): adopt the keys, keep first contact as reply buttons [Menu] [My orders] [Help], keep `c.menu` as a LIST when a shop context exists, and move the preview text into the body.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §8.1 | 2617-2618 | No token: reply with the menu and "Which shop are you buying from?" |
| §8.2 r2, r8 | 2642, 2648 | Opted-out notice; persona question |
| §8.2 | 2656 | Own-shop preview footer text |
| §8.5 | 2733 | `c.menu` LIST |
| §8.4 | 2699 | Stale taps always get an explicit answer |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §8.5 owns copy keys; §8.1 l.2618 and §8.2 describe intent only; WP-04 acceptance asked for buttons | §0.6 l.105; §8.5 l.2733 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | pass - first-contact reply stays one message (buttons instead of a list) | §5.3 R1-R2 l.1355-1356 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | F33 footer ≤ 60: the §8.2 preview text (85 chars) cannot be a footer | F9 l.1295; §8.2 l.2656 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - worst-case length tests pass for every new key | copy/en-NG.test.ts |

### Reasoning

Every string the bot sends must live in §8.5 (copy owner) and in `/copy`; strings that exist only in code are untracked copy. The behaviours are all in the spec already; only the keys and exact texts are new, so this is a copy approval, not a product change. The preview placement fix is forced by the footer limit. "Coming soon" replies should disappear as WPs land; they must not become a permanent dead end (§8.3 rule 7).

### Outcome actions

- [x] Item C3 in `governance/amendments/D-31-week1-copy-and-template-corrections.md` (awaiting founder).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
