---
id: IDEA-WP-05-5
title: "Paystack v2 webhook signature headers encoding and key-id mapping"
origin_role: payments-engineer
work_package: WP-05
type: gap
spec_refs: "§9.6 (3171-3189),§13.5 PAYSTACK_WEBHOOK_SECRET"
status: parked
verdict: NEEDS-VERIFY
outcome: parked - owner payments-engineer with the founder's Paystack test account (spike step 6); blocks WP-14 sign-off
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-05-5 - Paystack v2 webhook signature headers encoding and key-id mapping

## Problem

§9.6 lines 3171-3189 and the ⚠️ Verify at 3189 leave open: the v2 header names (`V2_TIMESTAMP_HEADER` /
`V2_SIGNATURE_HEADER` "config constants filled in once confirmed"), hex vs base64, and how key ids map to secrets.
§13.5 has a single `PAYSTACK_WEBHOOK_SECRET` (`whsec_...`) while the §9.6 code expects `signingSecrets:
Record<keyid, secret>` for rotation.

## Proposal

Until confirmed by the spike / a real test webhook:
- timestamp from `x-paystack-timestamp` OR a `t=<ts>` part of the signature header;
- entries from `x-paystack-signature-v2` OR `x-paystack-signature` (as §9.6 falls back to);
- accept hex (case-insensitive) or base64 digests;
- `PAYSTACK_WEBHOOK_SECRET` = one bare `whsec_...` (any key id) or `k1=whsec_a,k2=whsec_b` (rotation).
After confirmation, pin the real names/encoding and drop the alternatives.

## Impact on spec

- Sections/lines that would change: §9.6 line 3172-3186 (constants), §13.5 PAYSTACK_WEBHOOK_SECRET format.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? security (webhook authenticity) - yes
- Stage (§4 / §14.3): Stage 1

## Evidence

None yet - needs a real test-mode webhook (tools/PAYSTACK-SPIKE.md step 6).

## What I did meanwhile

`modules/payments/paystack/webhook.ts` implements the above, always timing-safe, ±300 s replay window, legacy path
unchanged. Unit tests cover both formats, rotation, skew, tampering. `// GATE: IDEA-WP-05-5`.

## Recommendation

NEEDS-VERIFY (owner: payments-engineer with the founder's test account), then VERIFY-ANSWER (lead engineer).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** NEEDS-VERIFY · **Status:** parked · **Approver needed:** none · **Outcome:** parked - owner payments-engineer with the founder's Paystack test account (spike step 6); blocks WP-14 sign-off · **Reviewer:** spec-keeper (G1)

### Summary

The v2 Paystack signature header names, digest encoding and key-id mapping are unconfirmed (§9.6 ⚠️), and §13.5 has a single `PAYSTACK_WEBHOOK_SECRET` while the §9.6 code expects a key-id map for rotation. The build accepts the plausible variants (still timing-safe and replay-guarded) and a `k1=whsec_a,k2=whsec_b` secret format. Verdict: **NEEDS-VERIFY** - pin the real names and encoding from a real test-mode webhook, then drop the alternatives; the §13.5 secret format then goes into the errata.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §9.6 | 3156-3189 | Legacy + v2 verification sketch; header constants "filled in once confirmed"; ⚠️ |
| §13.5 | 5278 | `PAYSTACK_WEBHOOK_SECRET` `whsec_...` |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §9.6 owns webhook verification and carries the ⚠️ | §9.6 l.3172, l.3189 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | security - webhook authenticity; the interim accepts several header names and hex or base64 digests, but always requires a valid HMAC with a configured secret, timing-safe, ±300 s | §9.6 l.3138, l.3175 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | FAIL - no real v2 webhook observed yet | §0.8 l.123 |

### Reasoning

Accepting several encodings of the same HMAC does not weaken authenticity, because forging any of them still needs the secret. It does widen the parser surface, so the alternatives must be removed once confirmed (tracked here). Answered by the same spike run as IDEA-WP-05-1.

### Outcome actions

- [x] Parked in `governance/reviewed/` with status `parked`.
- [x] Register rebuilt.
