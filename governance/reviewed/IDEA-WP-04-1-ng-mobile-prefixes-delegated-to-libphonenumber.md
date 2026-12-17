---
id: IDEA-WP-04-1
title: "NG mobile prefixes delegated to libphonenumber-js metadata"
origin_role: catalog-orders-engineer
work_package: WP-04
type: verify-answer
spec_refs: "§7.8 lines 2505-2558, §13.6 rule 2"
status: reviewed
verdict: VERIFY-ANSWER
outcome: governance/amendments/D-40-verify-answer-ng-mobile-prefixes.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-04-1 - NG mobile prefixes delegated to libphonenumber-js metadata

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§7.8 line 2551: "⚠️ Verify: the NG mobile prefix ranges against the current NCC numbering plan. Newer ranges such as 0702x, 0704x and 0912x exist". The same line already decides that from Stage 1 the implementation hands validation to `libphonenumber-js`. That decision leaves two things open:
1. The hand-written regex in §7.8 admits only `70x/71x/80x/81x/90x/91x`. The metadata is the authority now.
2. The §7.8 acceptance list expects `+233 24 123 4567 -> 233241234567`, so foreign numbers must pass. But "803 123 4567" (no trunk 0) must still be read as Nigerian.

## Proposal

Answer to the ⚠️:
- Validate with `libphonenumber-js/max`, default region NG, and accept only type MOBILE or FIXED_LINE_OR_MOBILE. Landlines and toll-free 0800 are rejected.
- Probes run on 2026-12-17 with libphonenumber-js 1.13.19 (metadata bundled with that release):
  - Accepted as valid NG MOBILE: 0702x, 0704x, 0713x, 0701x, 0901x, 0912x, 0916x, 080x and 081x.
  - Rejected: `+234 201 234 567` (invalid) and `0800 123 4567` (TOLL_FREE).
- Foreign numbers are accepted only when written in international form (`+` or `00`), so a bare 12-digit `233...` is rejected rather than guessed.
- An `allowInternational: false` option exists for checkout phones if NG-only is wanted (§13.6 rule 2 does not say).
- Keep the metadata current by bumping the library with renovate/dependabot, as §11.8 says.

## Impact on spec

- Sections/lines that would change: §7.8 line 2551: mark the ⚠️ as answered and record the international-form rule.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no. Output is still E.164 without plus.
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

- Probes from the repo against `libphonenumber-js/max` 1.13.19 on 2026-12-17: `parsePhoneNumberFromString(x,'NG').getType()`. +2348031234567 gives MOBILE, +2347021234567 gives MOBILE, +2349121234567 gives MOBILE, +234201234567 is invalid, +2348001234567 gives TOLL_FREE, and +233241234567 gives MOBILE (GH).
- Upstream source of the data is Google libphonenumber metadata (PhoneNumberMetadata.xml, NG territory). This answer is based on the library's bundled data; the NCC plan itself was not consulted.

## What I did meanwhile

`modules/identity/phone.ts` (`// GATE: IDEA-WP-04-1`) implements the rule above. `modules/identity/phone.test.ts` has 55 table and property tests, including all eight §7.8 acceptance cases.

## Recommendation

VERIFY-ANSWER: record "libphonenumber metadata is the prefix authority; international form needed for non-NG" in §7.8.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** VERIFY-ANSWER · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-40-verify-answer-ng-mobile-prefixes.md · **Reviewer:** spec-keeper (G1)

### Summary

Answers the §7.8 ⚠️ on Nigerian mobile prefixes: validation uses libphonenumber-js metadata (`/max`, region NG, MOBILE or FIXED_LINE_OR_MOBILE only). Probes on 2026-12-17 with 1.13.19 accept 0701x, 0702x, 0704x, 0713x, 080x, 081x, 0901x, 0912x and 0916x, and reject a landline and 0800 toll-free. Non-NG numbers are accepted only in `+` or `00` form. Verdict: **VERIFY-ANSWER** (lead engineer) with a narrowed residual marker: a cross-check against the NCC numbering plan before Stage 2.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.8 | 2505-2549 | Required behaviour and eight acceptance cases |
| §7.8 | 2551 | ⚠️ NG prefixes vs NCC plan; decision to delegate to libphonenumber-js |
| §13.6 r2 | 5324 | One normaliser in `modules/identity`, libphonenumber-js, NG default |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §7.8 owns phone normalisation and already decides to delegate to libphonenumber-js | §7.8 l.2551; §13.6 r2 l.5324 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | pass - output stays E.164 without plus; only `modules/identity` imports libphonenumber-js (guard test) | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - libphonenumber is the stated pan-African path | §7.8 l.2512; §11.8 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | partial - dated probes against libphonenumber-js 1.13.19 metadata (Google libphonenumber), 2026-12-17; the NCC plan itself was not consulted | §0.8 l.123 |

### Reasoning

The ⚠️ asked for the NCC plan, and the evidence is the library metadata instead, so this is not a full answer to the question as written. It is, however, a full answer to the decision §7.8 already took (delegate to the library and keep its metadata current), with dated, reproducible probes. The reviewer accepts it as VERIFY-ANSWER for the delegated design and keeps a smaller ⚠️ for the NCC cross-check. The `+`/`00` rule for foreign numbers matches the code comment at l.2512. The `allowInternational: false` option for checkout phones is a product choice not taken here; default stays as built.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-40-verify-answer-ng-mobile-prefixes.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
