---
id: IDEA-WP-03-2
title: "131048 spam error: shop circuit-breaker vs the four rule-14 actions"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: conflict
spec_refs: "§6.6 l.1550, §13.6 rule 14 l.5402-5410"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-35-outbound-error-actions-and-breakers.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-03-2 - 131048 spam error: shop circuit-breaker vs the four rule-14 actions

## Problem

§6.6 line 1550: "Spam or policy errors (`131048`, `368`): **circuit-break** that shop's outbound and page ops." §13.6 rule 14 (l.5402-5410) says the table maps each code to exactly one of four actions (`retry_with_backoff`, `switch_to_template`, `drop_and_alert`, `pause_number`), lists 368/131031 as `pause_number` (the whole number, not one shop), and has no row for 131048 at all. So for 368 the two sections disagree (shop breaker vs pausing the shared Katalog number), and for 131048 there is no rule-14 action and no "shop circuit breaker" action in the enum.

## Proposal

Make rule 14 the single table and extend it: add an optional `breaker: 'shop' | 'number'` + `page: boolean` to each row. 131048 -> `drop_and_alert` + shop breaker + page (spam is usually caused by one seller's traffic). 368 / 131031 -> `pause_number` + page (the restriction is on the number, so every shop on it is affected; pausing one shop is not enough). Update §6.6 l.1550 to say "131048: circuit-break that shop; 368/131031: pause the number (rule 14)". Also say how a breaker is reset (ops command / admin) - the spec does not.

## Impact on spec

- Sections/lines that would change: §6.6 l.1550, §13.6 rule 14 table
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no (ops / availability)
- Stage (§4 / §14.3): 1

## Evidence

Spec text only (lines quoted above).

## What I did meanwhile

Implemented the proposal: `classifyWaError` returns `{action:'drop_and_alert', breaker:'shop', page:true}` for 131048 and `{action:'pause_number', breaker:'number', page:true}` for 368/131031 (`modules/wa/errors.ts`, `// GATE: IDEA-WP-03-2`). The notifier trips `shop:<id>` / `number:<pnid>` breakers; open breakers make later sends for that shop/number wait (RetryLater) instead of failing. Reset is `notifier.breakers.reset(key)` (no ops command yet).

## Recommendation

AMENDMENT to §6.6 l.1550 and the rule-14 table as proposed.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-35-outbound-error-actions-and-breakers.md · **Reviewer:** spec-keeper (G1)

### Summary

§6.6 says spam/policy errors (131048, 368) circuit-break the shop and page ops; rule 14 maps 368/131031 to `pause_number` and has no 131048 row at all. The build made rule 14 the single table and added a breaker scope and page flag: 131048 → `drop_and_alert` + shop breaker + page; 368/131031 → `pause_number` + page. Verdict: **AMENDMENT** (lead engineer), drafted together with IDEA-WP-03-10.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.6 | 1550 | 131048, 368: circuit-break that shop and page ops |
| §13.6 r14 | 5401-5410 | Four actions; 368/131031 → `pause_number` |
| F24 | 1310 | Enforcement ladder; a ban on the shared number is an extinction event |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §6.6 and §13.6 r14 disagree on 368 (shop breaker vs pause the number) and r14 has no 131048 row; r14 is the classifier's home (`modules/wa/errors.ts`) | §6.6 l.1550; §13.6 r14 l.5401-5410 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | relies on unverified codes (IDEA-WP-03-1) | §13.6 r14 l.5412 |
| 12 | Security / compliance §10 | number quality / enforcement: one seller's spam affects every shop on Model A | F23 l.1309; F24 l.1310; §15.1 R2 l.5870 |
| 13 | Reliability invariants §12.3 | needs a runbook for breaker reset | §12 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec text is the conflict | - |

### Reasoning

The proposal resolves the conflict in the direction the facts support: a 368 restriction applies to the number, so pausing one shop does not stop the number from being used, while 131048 is usually caused by one seller's traffic, so a shop breaker is the proportionate response. Rule 14 stays the single source and the four actions stay; breaker scope and paging are row attributes, not new actions. The approver should know that `pause_number` on the shared Katalog number pauses every shop; the founder is informed through the gate report.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-35-outbound-error-actions-and-breakers.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
