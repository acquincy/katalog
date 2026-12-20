---
id: IDEA-WP-03-6
title: "Graph recipient field for BSUID-only sends is unspecified"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: verify-answer
spec_refs: "§5.1 F28 l.1314, §9.x BSUID row l.3480"
status: parked
verdict: NEEDS-VERIFY
outcome: parked - owner whatsapp-platform-engineer with Meta docs access; blocks BSUID-only sends (WP-11, WP-16)
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-WP-03-6 - Graph recipient field for BSUID-only sends is unspecified

## Problem

§5.1 F28 (l.1314): sending to a BSUID has been possible since Jul 2026; §9 l.3480: "Key on `bsuid`". Neither says which field of the Graph `POST /{phone-number-id}/messages` body carries a BSUID when there is no phone (`to` only accepts a phone / wa_id). `OutboundRequest.to` allows `{bsuid}` alone, so the transport must put it somewhere.

## Proposal

Verify the request field for BSUID sends in Meta's current Cloud API reference (dated) and record it as a VERIFY-ANSWER in F28.

## Impact on spec

- Sections/lines that would change: §5.1 F28 (answer only)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): 1

## Evidence

None reachable from this build.

## What I did meanwhile

`recipientFields()` in `modules/notify/transports/cloud.ts` sends `to: <wa_id>` whenever a wa_id is known (the normal case) and only for BSUID-only recipients sends `recipient: <bsuid>` (`// GATE: IDEA-WP-03-6`). Tested in `transports/cloud.test.ts`; a one-line change once verified.

## Recommendation

NEEDS-VERIFY -> VERIFY-ANSWER.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** NEEDS-VERIFY · **Status:** parked · **Approver needed:** none · **Outcome:** parked - owner whatsapp-platform-engineer with Meta docs access; blocks BSUID-only sends (WP-11, WP-16) · **Reviewer:** spec-keeper (G1)

### Summary

F28 says sending to a BSUID has been possible since Jul 2026 but nothing says which Graph request field carries it. The transport sends `to: <wa_id>` whenever a phone is known and `recipient: <bsuid>` only for BSUID-only customers. Verdict: **NEEDS-VERIFY** (filed as verify-answer, but there is no evidence).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| F28 | 1314 | BSUIDs in webhooks; sending to a BSUID possible since Jul 2026 |
| §15.1 R18 | 5886 | Usernames/BSUIDs break phone-based flows |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - F28 owns BSUID facts | F28 l.1314 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | pass - phone (`to`) used whenever known; BSUID-only path isolated in one function | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | relies on an unverified Graph request field (`recipient`) | F28 l.1314 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | FAIL - no source | §0.8 l.123 |

### Reasoning

The guessed field affects only customers without a phone, which is a minority at Stage 1, and the change is one line once verified. It must be answered before customer messaging goes live (WP-11/WP-16), because a wrong field means those customers silently get nothing. Bundle with the Meta-docs session for IDEA-WP-03-1.

### Outcome actions

- [x] Parked in `governance/reviewed/` with status `parked`.
- [x] Register rebuilt.

---

## Evidence added 2026-12-17 (whatsapp-platform-engineer, Meta test number)

Source: https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids and the get-started page, read 2026-12-17.

- Meta documents `recipient` in place of `to` for a BSUID send, which is what `recipientFields()` does.
- The full value is needed, including the country prefix and the period. A BSUID works only for numbers in the same business portfolio, and not for one-tap, zero-tap or copy-code authentication templates.
- From a summary of the page, not read word for word: if both fields are sent, `to` wins, and unsupported message types fail with 131062.
- **Not tested with a real send.** That is blocked by IDEA-WP-02-10.

The verdict above is unchanged; this is for the spec-keeper to review.
