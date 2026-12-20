---
id: IDEA-WP-02-5
title: "Meta fixtures are synthesised, BSUID field names unverified"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: gap
spec_refs: "§13.7.2,§5.1 F28"
status: parked
verdict: NEEDS-VERIFY
outcome: parked - owner whatsapp-platform-engineer once the dev number exists (FT-02, FT-03); blocks WP-02 done (DoD recorded fixtures)
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-02-5 - Meta fixtures are synthesised, BSUID field names unverified

## Problem

- §13.7.2 (line 5469) requires "at least one **real recorded** fixture ... captured from the dev test number (scrubbed)".
- No dev number exists yet (the Stage 0 founder tasks are open). The WP-02 fixtures in `test/fixtures/meta/` were written by hand from Meta's published webhook shapes.
- The least certain fields are the BSUID ones (F28 line 1314: "BSUIDs (`user_id`, ≤128 chars) have appeared in all webhooks"). The fixtures assume:
  - `messages[].from_user_id`
  - `statuses[].recipient_user_id`
  - `contacts[].user_id`
  - `contacts[].profile.username`
- Also unconfirmed:
  - whether `order.product_items[].quantity` is a number or a string
  - the exact `pricing` object after the Oct 2026 change (§5.3 `⚠️ Verify`, line 1361)

## Proposal

When the dev number is live (WP for staging smoke):

1. Record one real webhook per fixture file.
2. Scrub phones to the §0.5 personas.
3. Replace the files, keeping the names.
4. Keep the contract tests green.

Answer the F28 field-name question and the §5.3 pricing `⚠️ Verify` from those recordings.

## Impact on spec

- Sections/lines that would change: none until the recordings exist. Then possibly F28 and the §5.3 Verify.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? cost data (pricing object)
- Stage (§4 / §14.3): Stage 0/1, needs the dev number

## Evidence

None yet. This is the point of the idea.

## What I did meanwhile

The parser accepts BSUID from either `from_user_id` or the matching `contacts[].user_id`. It accepts quantity as a number or a digit string, and every pricing field is optional. Any shape it rejects is parked, not crashed. `test/fixtures/meta/README.md` states the provenance. The comment `// GATE: IDEA-WP-02-5` is in `modules/wa/parse.ts`.

## Recommendation

NEEDS-VERIFY. Owner: whatsapp-platform-engineer, once the dev number exists. It blocks nothing in week 1.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** NEEDS-VERIFY · **Status:** parked · **Approver needed:** none · **Outcome:** parked - owner whatsapp-platform-engineer once the dev number exists (FT-02, FT-03); blocks WP-02 done (DoD recorded fixtures) · **Reviewer:** spec-keeper (G1)

### Summary

The Meta fixtures were written by hand from published webhook shapes, not recorded from a dev number, so BSUID field names, `order` quantity type and the post-Oct-2026 `pricing` object are unconfirmed. Verdict: **NEEDS-VERIFY** - parked until the dev test number exists; then record one real webhook per fixture, scrub to §0.5 personas, keep names, and answer the F28 and §5.3 ⚠️ items.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.7.2 | 5469 | At least one real recorded fixture per payload type |
| §13.9 | 5581 | New inbound payload type needs a recorded fixture |
| F28 | 1314 | BSUID `user_id` in all webhooks |
| §5.3 | 1361 | ⚠️ pricing object after Oct 2026 |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - F28 (§5.1) owns BSUID facts; §13.7.2 owns fixture rules | F28 l.1314; §13.7.2 l.5469 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | pass - parser accepts BSUID from `from_user_id` or `contacts[].user_id`; nothing assumes a phone | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | relies on unverified field names (BSUID) and the §5.3 pricing-object ⚠️ | F28 l.1314; §5.3 l.1361 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - contract tests run on synthesised fixtures meanwhile | test/contract/wa-webhook.contract.test.ts |
| 16 | Evidence quality §0.8 | FAIL - no recorded payloads yet; fixtures written from published shapes | §13.7.2 l.5469 |

### Reasoning

The tolerant parser (park, never crash) is the right meanwhile choice. But §13.9 l.5581 asks for *recorded* fixtures, so WP-02 can be at most CONFORMS-WITH-NOTES until the recordings exist; it cannot be marked done on synthesised fixtures. Owner: whatsapp-platform-engineer. Dependency: founder tasks FT-02/FT-03 (verified portfolio, dedicated SIM / Meta test number).

### Outcome actions

- [x] Parked in `governance/reviewed/` with status `parked`; owner and blocked WP named.
- [x] Register rebuilt.

---

## Evidence added 2026-12-17 (whatsapp-platform-engineer, Meta test number)

Two real webhooks were recorded and scrubbed: `recorded-text-hi.json` and `recorded-status-failed-account-locked.json`.

- **Confirmed on real traffic:** `messages[].from_user_id` and `contacts[].user_id`. The value is `NG.` followed by digits, not hex as in our synthesised fixtures.
- **Not seen:** `statuses[].recipient_user_id` was absent from the real failed status, although Meta's BSUID page lists it. Keep it optional.
- **Still open:** `contacts[].profile.username`, `order` quantity type, the `pricing` object (absent on the failed status), and recordings for buttons, lists, images, Flows and delivered/read. These need a working reply, which is blocked by IDEA-WP-02-10.

The verdict above is unchanged; this is for the spec-keeper to review.
