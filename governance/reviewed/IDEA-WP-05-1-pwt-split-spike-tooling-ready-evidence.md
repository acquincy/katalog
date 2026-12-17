---
id: IDEA-WP-05-1
title: "PwT split spike tooling ready - evidence pending founder test-key run"
origin_role: payments-engineer
work_package: WP-05
type: verify-answer
spec_refs: "§0.4 (80),§9.2 (2991),§13.4 step 5 (5248)"
status: parked
verdict: NEEDS-VERIFY
outcome: parked - owner founder (test key) with payments-engineer; blocks WP-05 done, the week-1 exit demo and WP-14 sign-off
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-05-1 - PwT split spike tooling ready - evidence pending founder test-key run

## Problem

§9.2 line 2991 ⚠️ Verify (3): "That a Charge API `bank_transfer` call accepts `subaccount` / `split_code` /
`transaction_charge` / `bearer` and applies the split to the transfer. This is the load-bearing assumption of the
whole money design. Test it in Paystack test mode before writing anything else." §0.4 line 80 makes it the week-1
spike; WP-05 acceptance asks for the result as a verify-answer idea.

No Paystack test key is available to the build agents, so the spike has **not been run**. There is no evidence yet.

## Proposal

The founder (or lead engineer) runs `pnpm tools:paystack-spike` with a TEST key (`tools/PAYSTACK-SPIKE.md`, ~10 min).
The script sends exactly the body the adapter sends (`buildChargeBody`): `email` (synthetic), `amount` 3500000,
`currency` NGN, `reference` KT-9xxxxxxxx-1, `bank_transfer.account_expires_at` (+60 min), `subaccount`,
`transaction_charge` 52500, `bearer` "subaccount", `metadata`. It prints Paystack's answer, repeats the call to
observe duplicate-reference behaviour, calls `GET /charge/:reference` and `GET /transaction/verify/:reference`,
optionally polls while a test transfer is made (`--wait 20`), prints a VERDICT and writes redacted evidence to
`.data/paystack-spike/<time>-<reference>.json`. Paste that evidence into the Evidence section below.

Also capture in the same run (other ⚠️ Verify items it touches): the account name shown (§9.5 line 3119), whether
Paystack accepted the synthetic email (§9.9 line 3284), the duplicate-reference behaviour (IDEA-WP-05-7), the
webhook signature format received on the test webhook URL (IDEA-WP-05-5), and whether test mode can simulate an
inbound PwT transfer (§13.4 line 5248).

## Impact on spec

- Sections/lines that would change: §9.2 line 2991 (replace ⚠️ (3) with fact + date + source); possibly §13.4 line 5248.
- Founder decision (§0.2) touched? No if accepted. If NOT accepted, PR-8 "Katalog never holds funds" is at risk
  and this becomes a blocking `risk` for the founder (rail change to Monnify or split_code; §9.13).
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? money - yes (it is the money design)
- Stage (§4 / §14.3): Stage 1, week 1

## Evidence

PENDING - to be filled from `.data/paystack-spike/*.json` after the run (date, Paystack test-mode response, verdict).

## What I did meanwhile

Built the adapter exactly to the assumed behaviour (`modules/payments/paystack/provider.ts` `buildChargeBody`),
the spike `tools/paystack-spike.ts` (exit 0 with instructions when no key; refuses live keys) and
`tools/PAYSTACK-SPIKE.md`. Contract tests use fixtures synthesised from the docs (test/fixtures/paystack/README.md);
replace them with the spike's redacted recordings.

## Recommendation

NEEDS-VERIFY until the run; then VERIFY-ANSWER (founder approves, minor bump). Block WP-14 live-path sign-off on it.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** NEEDS-VERIFY · **Status:** parked · **Approver needed:** none · **Outcome:** parked - owner founder (test key) with payments-engineer; blocks WP-05 done, the week-1 exit demo and WP-14 sign-off · **Reviewer:** spec-keeper (G1)

### Summary

The load-bearing money assumption - a Pay with Transfer charge accepts `subaccount`, `transaction_charge` and `bearer` and applies the split - is still unproven because no Paystack test key was available. The spike script (`pnpm tools:paystack-spike`) and a 10-minute guide are ready. Verdict: **NEEDS-VERIFY** - parked until the founder (or lead engineer) runs it with an `sk_test_` key; the same run answers IDEA-WP-05-5, IDEA-WP-05-7 and the §9.9 synthetic-email ⚠️.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §0.4 | 80 | Week-1 spike before anything else |
| §9.2 | 2991 | ⚠️ (3) split on a Charge API bank_transfer is load-bearing |
| §9.9 | 3264-3284 | Request body; synthetic email ⚠️ |
| §13.4 | 5246-5248 | Test-mode transfer simulation ⚠️ |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | if the split does NOT work, "Katalog never holds funds" (PR-8, §0.2) is at risk and the rail must change (§9.13) - founder escalation | §0.2 l.35; §9.2 l.2991 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §9 owns provider choice and money flow | §0.6 l.106 |
| 5 | Money as kobo / LLM never decides money | pass - adapter sends integer kobo (`amount` 3500000, `transaction_charge` 52500) | §9.9 l.3268-3276 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | week-1 critical path: §0.4 makes this the spike "before anything else" | §0.4 l.80; §14.3 l.5635 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - Paystack, not WhatsApp | - |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | FAIL - spike not run; fixtures built from docs | §0.8 l.123 |

### Reasoning

Filed as verify-answer with an empty Evidence section, so it is parked, not answered. This is the single most important open item of week 1: §0.4 orders the spike before anything else, yet WP-05 built the webhook route, verify worker and matching on top of the unproven assumption (IDEA-WP-05-10). That code is reversible, so the ⚠️ rule is not broken, but every further money WP (WP-14 onward) is blocked until the spike passes. If it fails, this becomes a founder `risk` escalation on PR-8 and the rail choice (§9.13), not an engineering fix.

### Outcome actions

- [x] Parked in `governance/reviewed/` with status `parked`; founder action listed in the week-1 gate report.
- [x] Register rebuilt.
