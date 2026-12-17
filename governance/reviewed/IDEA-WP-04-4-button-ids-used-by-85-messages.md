---
id: IDEA-WP-04-4
title: "Button ids used by 8.5 messages are missing from the 8.4 table"
origin_role: catalog-orders-engineer
work_package: WP-04
type: gap
spec_refs: "§8.4 lines 2676-2700, §8.5"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-38-conversation-core-clarifications.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-04-4 - Button ids used by 8.5 messages are missing from the 8.4 table

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§8.4 line 2678 sets the grammar `<domain>:<action>:<ref>[:<arg>]` and the table lists every id. Two kinds of conflict follow.

**1. Ids that do not fit the grammar.** The table itself has ref-first ids such as `var:AMK-P12:V2`, `qty:AMK-P12:V2:1`, `dec:KT-4821:oos` and `rate:KT-4821:3`, plus two-segment ids such as `nav:menu`, `sel:products` and `prod:add`.

**2. Ids used elsewhere in the spec but missing from the §8.4 table:**
- `nav:orders` ("My orders" in the `c.menu` list)
- `ord:view:KT-4821` (order status from "my orders")
- `pe:menu:AMK-P12`, plus `pe:name` and `pe:sizes` (the product-edit menu in §8.5 `s.product_menu`)
- `sel:settings` (seller menu row)

The table also does not say which persona owns `ord:view`.

## Proposal

1. Restate the grammar as "domain-specific positional segments, 2-5 segments, each `[A-Za-z0-9._-]+`, ≤ 64 ASCII" and keep the table authoritative per domain.
2. Add `nav:orders`, `ord:view` (persona: both), `pe:menu|name|sizes` and `sel:settings` to the table.

## Impact on spec

- Sections/lines that would change: §8.4 lines 2678-2698
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

`modules/conversation/codec.test.ts` covers the following, and every id also passes notify's `isInteractiveId`:
- every §8.4 example, round trips through the builders, and 36 malformed ids;
- the property that `parseId` never throws on arbitrary input.

## What I did meanwhile

`modules/conversation/ids.ts` (`GATE: IDEA-WP-04-4`) parses per domain exactly as in the table and adds the missing ids above. Unknown trailing args are ignored, as §8.4 says. A malformed id gets `common.stale_tap` with [Menu].

## Recommendation

AMENDMENT to §8.4 (table rows plus grammar wording).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-38-conversation-core-clarifications.md · **Reviewer:** spec-keeper (G1)

### Summary

§8.4 states the grammar `<domain>:<action>:<ref>[:<arg>]`, but its own table uses ref-first and two-segment ids (`var:AMK-P12:V2`, `nav:menu`), and §8.5 uses ids the table lacks: `nav:orders`, `ord:view:KT-4821`, `pe:menu|name|sizes:AMK-P12`, `sel:settings`. Verdict: **AMENDMENT** (machine ids, not user-visible: lead engineer with product-conversation-designer): restate the grammar as per-domain positional segments and add the missing rows, including the persona and authorisation for `ord:view`.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §8.4 | 2678-2699 | Grammar and table |
| §8.5 | 2732, 2733, 2772, 2776, 2784 | `ord:view`, `nav:orders`, `pe:name`, `pe:sizes`, `pe:menu` |
| §8.6 | 2795 | Seller menu includes Settings |
| §8.2 r3 | 2643 | Prefix fixes the persona |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §8.4 owns button IDs; §8.5 uses ids the §8.4 table lacks; the table's own examples break the stated grammar | §8.4 l.2678-2697; §8.5 l.2732-2733, l.2772, l.2784 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | pass - ids ≤ 64 ASCII kept (F33 ⚠️ still open on the real maximum) | F33 l.1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - codec tests cover every §8.4 example, 36 malformed ids, never-throws property | modules/conversation/codec.test.ts |

### Reasoning

The spec is internally inconsistent and both copies are in the owning section, so the fix must be in KATALOG.md. `ord:view` needs care: it is used by both personas, so §8.2 rule 3 (prefix fixes the persona) must say that `ord:view` resolves the persona from who the sender is on that order (seller of the shop or the order's customer), and the handler must authorise exactly as other `ord:` actions do.

### Outcome actions

- [x] Item (a) in `governance/amendments/D-38-conversation-core-clarifications.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
