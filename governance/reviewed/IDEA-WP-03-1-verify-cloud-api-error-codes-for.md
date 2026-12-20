---
id: IDEA-WP-03-1
title: "Verify Cloud API error codes for the outbound classifier"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: verify-answer
spec_refs: "§6.6 l.1550-1553, §13.6 rule 14 l.5402-5412, §10.x l.4813"
status: parked
verdict: NEEDS-VERIFY
outcome: parked - owner whatsapp-platform-engineer with Meta docs access; blocks go-live (WP-19, WP-20), not development
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-03-1 - Verify Cloud API error codes for the outbound classifier

## Problem

§6.6 line 1553: "⚠️ Verify: every error code above against the current Cloud API error-code reference before coding the classifier. Codes change, and the list here comes from memory of 2025 docs." §13.6 rule 14 (line 5412) repeats the ⚠️ for 131047, 130429, 131056, 131026, 131052, 368, 131031, and §10 line 4813 adds an unverified set for restricted/locked numbers. WP-03 had to ship the classifier with no network access to Meta's developer docs in this build session, so the codes are implemented exactly as the spec lists them and are NOT verified.

## Proposal

Before go-live (and before the first real Cloud API test number is wired), someone with access to developers.facebook.com checks every code in `modules/wa/errors.ts` (`WA_ERROR_RULES`) against the Cloud API error-code page for the pinned Graph version (`WA_GRAPH_VERSION`), records the page URL and the date checked, and the spec-keeper records the answer as a VERIFY-ANSWER. Specifically confirm: 131047 (re-engagement), 130429 (throughput), 131056 (pair rate), 131026 (undeliverable), 131048 (spam rate limited), 131052 (media download), 368 and 131031 (policy / account locked), the 132xxx template family (132000 param count, 132001 template missing, 132005, 132007, 132012, 132015, 132016), and whether 131049 ("healthy ecosystem" marketing limit) and 131050 (user stopped marketing) need rows. Also confirm the HTTP status Meta returns with each (we classify on the Meta code first, then 5xx/429 -> retry).

## Impact on spec

- Sections/lines that would change: §6.6 l.1550-1553, §13.6 rule 14 table l.5402-5412 (answer only; codes may change)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? message budget yes (wrong classification can resend paid templates or drop order messages)
- Stage (§4 / §14.3): 1 (blocks go-live, not dev)

## Evidence

None gathered: no first-party source was reachable from this build. The implementation follows the spec tables verbatim. Unknown codes default to `drop_and_alert` (never retried, so an unverified code cannot cause a retry storm or duplicate paid sends); HTTP 5xx, 429 and no-response default to retry with the outbound policy (8 attempts, 2 s -> 5 min, jitter).

## What I did meanwhile

`modules/wa/errors.ts` header carries `// GATE: IDEA-WP-03-1`; the table is data (`WA_ERROR_RULES`) so the verified answer is a one-file change. `modules/wa/errors.test.ts` pins the current mapping so any change is deliberate.

## Recommendation

NEEDS-VERIFY -> park until someone checks the Meta reference; then VERIFY-ANSWER with the dated URL and any corrected codes.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** NEEDS-VERIFY · **Status:** parked · **Approver needed:** none · **Outcome:** parked - owner whatsapp-platform-engineer with Meta docs access; blocks go-live (WP-19, WP-20), not development · **Reviewer:** spec-keeper (G1)

### Summary

The outbound error classifier ships with the codes exactly as §6.6 and §13.6 rule 14 list them, but those codes are marked ⚠️ Verify ("from memory of 2025 docs") and nobody has checked them. Verdict: **NEEDS-VERIFY** - parked until someone with access to Meta's current error-code reference for the pinned `WA_GRAPH_VERSION` checks every code in `WA_ERROR_RULES`, records URL + date, and refiles as verify-answer.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.6 | 1549-1553 | Retryable / non-retryable codes; ⚠️ verify before coding the classifier |
| §13.6 r14 | 5401-5412 | Code → action table; ⚠️ verify before go-live |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §13.6 r14 table + §6.6 own the codes; both carry the ⚠️ | §6.6 l.1553; §13.6 r14 l.5412 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | risk - a misclassified code can resend paid templates or drop order messages | §5.3 l.1329 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | relies entirely on unverified codes | §6.6 l.1553; §13.6 r14 l.5412 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - unknown codes default to `drop_and_alert` (no retry storm); 5xx/429 retry with the outbound policy | §6.9 l.1745 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | FAIL - no first-party source consulted (no network access in the build) | §0.8 l.123 |

### Reasoning

Filed as `verify-answer` but it carries no evidence, so it cannot be a VERIFY-ANSWER. The meanwhile choice is safe: the table is data, unknown codes are never retried, and tests pin the mapping. The spec says "before coding the classifier"; coding it as data behind a test is reversible, so the ⚠️ rule (nothing irreversible on an unverified fact) is respected. Must be answered before go-live; ideally together with IDEA-WP-03-3, -03-5 and -03-6 in one Meta-docs session.

### Outcome actions

- [x] Parked in `governance/reviewed/` with status `parked`; owner and blocked items named.
- [x] Register rebuilt.

---

## Evidence added 2026-12-17 (whatsapp-platform-engineer, Meta test number)

Source: https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes, read 2026-12-17.

- **Meanings match our table:** 131047, 130429, 131056, 131026, 131048, 131052, 368, 131031, and 132000, 132001, 132005, 132007, 132012, 132015, 132016.
- **131031** can also mean that request data failed a check against the account, for example a wrong two-step PIN. It was seen on the real number, but as a status webhook after an accepted send (IDEA-WP-03-11).
- **Listed, but no row of their own here:** 131049 (marketing message held back; from March 2027 some cases become 131066) and 131050 (user stopped marketing; do not retry). Both fall to `drop_and_alert`.
- **131000** (unknown error): Meta says to retry. Our classifier retries it only with HTTP 5xx or 429.
- **Not answered:** the page gives no HTTP status for these codes. The Policy Enforcement page was not read.

The verdict above is unchanged; this is for the spec-keeper to review.
