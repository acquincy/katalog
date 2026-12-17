---
id: IDEA-WP-02-1
title: "Parked webhook payloads have no home in the DDL"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: gap
spec_refs: "§6.4,§7.2,§13.6 r4,§13.7.2"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-02-1 - Parked webhook payloads have no home in the DDL

## Problem

The ingress must keep payloads it cannot parse and still answer 200, but §7.2 gives them nowhere clean to go.

- §13.6 rule 4 example (lines 5347-5350) inserts `unparsedRow(req.rawBody!)` into `inbound_messages`.
- §13.7.2 line 5472 says a parse failure is "parked in `inbound_messages` with `parse_error`".
- §7.2 `inbound_messages` (lines 2103-2118) has no `parse_error` column. It has `error text`.
- `wa_message_id` is `NOT NULL UNIQUE` and `phone_number_id` is `NOT NULL`. A non-JSON body, an unknown envelope or a non-message field (`template_category_update`, `account_update`, `message_template_status_update` from §6.4 line 1484) has neither.
- §6.4 says ingress "splits" these other fields out but never says where they go or who handles them. F8 (line 1294) needs `template_category_update` to alert ops.

## Proposal

1. Make it explicit that parked rows live in `inbound_messages` with `status = 'ignored'` and `error = 'parse_error: <reason>'` (or `'unhandled_field'` for a known non-message field).
2. They use a synthetic, content-hashed `wa_message_id`, so Meta's redeliveries stay deduplicated:
   - `field:<field>:<sha256>` for non-message fields
   - `unparsed:envelope:<sha256(raw body)>` for unknown envelopes
   - `unparsed:status:<sha256>` for unparseable statuses
3. A message that fails its schema keeps its real wamid.
4. `phone_number_id = 'unknown'` when the payload has none.
5. Option for the lead engineer: add `parse_error text` to `inbound_messages` (expand-only migration) so §13.7.2's wording is literal. Or amend §13.7.2 to say "`error` starting `parse_error:`".
6. Assign `template_category_update` / `message_template_status_update` handling (an alert consumer) to WP-16.

## Impact on spec

- Sections/lines that would change: §13.7.2 line 5472 wording, or §7.2 `inbound_messages` (+1 column); §6.4 line 1484 (where the other fields go).
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? only if the column is added (founder + lead engineer per README §1.3)
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1, week 1

## Evidence

Internal spec lines only.

## What I did meanwhile

I built points 1-4 with no DDL change, in `modules/wa/ingress.ts` (`parkedRow`, `// GATE: IDEA-WP-02-1`) and `modules/wa/contract.ts` (`UnparsedItem`). Tests are in `test/contract/wa-webhook.contract.test.ts` (unknown envelope, non-JSON, `template_category_update`, malformed interactive).

## Recommendation

ALIGNED for points 1-4 (an implementation detail inside §6.4 and §13.6). Make an ADR-level choice on the `parse_error` column. Add a backlog item: a template-category alert consumer (WP-16).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

Unparseable payloads and non-message fields have no clean home: §13.7.2 says "parked with `parse_error`", but `inbound_messages` has `error`, and `wa_message_id`/`phone_number_id` are NOT NULL. The build parks them with status `ignored`, `error = 'parse_error: ...'` or `'unhandled_field'`, a content-hashed synthetic `wa_message_id`, and `phone_number_id = 'unknown'` when absent. Verdict: **AMENDMENT** (wording errata so §13.7.2 and §6.4 match the DDL; lead engineer). The column-add option is declined. A `template_category_update` alert consumer goes to WP-16.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.4 | 1484 | Ingress splits messages, statuses and other fields |
| §7.2 | 2103-2118 | `inbound_messages` columns; `error text`; statuses incl. `ignored` |
| §13.6 r4 | 5347-5350 | Unparsed body inserted, 200 returned |
| §13.7.2 | 5472 | "parked in `inbound_messages` with `parse_error`" |
| F8 | 1294 | Subscribe to `template_category_update` and alert ops |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no column added; the optional `parse_error` column is declined | §7.2 l.2103-2118 |
| 4 | Owning section §0.6 | §7.2 DDL (names, owner) beats §13.7.2's wording `parse_error`; §6.4 owns ingress behaviour | §0.6 l.103; §13.7.2 l.5472 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | pass - content-hashed synthetic `wa_message_id` keeps redeliveries deduplicated | §6.9 l.1712 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | F8 requires subscribing to `template_category_update` and alerting ops; today it is only parked | F8 l.1294 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | needs an alert consumer for `template_category_update` (R3) | §15.1 R3 l.5871 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - contract tests for non-JSON, unknown envelope, template_category_update | test/contract/wa-webhook.contract.test.ts |

### Reasoning

Points 1-4 are an implementation inside §6.4 and rule 4 that uses only existing columns and statuses, so they need no naming change. The one place the spec is wrong is §13.7.2's literal `parse_error` column, which the owning DDL does not have; the errata rewords it. Adding a column would touch the naming contract (founder + lead engineer) for no gain. The parked `phone_number_id = 'unknown'` rows never reach the router (status `ignored`), so §8.2 rule 1 is not bypassed. The F8 alert is a real gap and is now backlog work.

### Outcome actions

- [x] Errata item E4 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] BACKLOG: gate follow-up GF-03 (template_category_update / message_template_status_update alert consumer, WP-16).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
