---
id: IDEA-WP-03-3
title: "Flow CTA Fill delivery details is 21 chars and the Flow CTA limit is not in §5.1"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: gap
spec_refs: "§8.5 l.2720, §8.6 l.2355, §8.8 l.2913, §5.1 F11/F15"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-31-week1-copy-and-template-corrections.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: founder
approved: "2026-12-17 by founder; applied in KATALOG.md 1.1"
---

# IDEA-WP-03-3 - Flow CTA Fill delivery details is 21 chars and the Flow CTA limit is not in §5.1

## Problem

§8.5 line 2720 (`c.checkout_flow`): CTA "Fill delivery details"; also §8.6 l.2355 and §8.8 l.2913 quote it. That string is 21 characters. Meta caps the Flow message `flow_cta` at 20 characters (same as reply-button titles, F9), and a 21-char CTA is rejected by the Graph API. §5.1 lists limits for reply buttons (F9), lists (F10) and CTA URL (F11) but has no row for the Flow CTA limit, so the copy tests (§13.6 rule 12) had no spec number to enforce.

## Proposal

(a) Add the Flow CTA limit to §5.1 F15 ("`flow_cta` up to 20 characters"). (b) Change the CTA in §8.5 l.2720, §8.6 l.2355 and §8.8 l.2913 to a ≤ 20-char phrase. Suggested: "Add delivery details" (20) - it matches the body "Almost done! Add your delivery details." Alternatives: "Enter delivery info" (19), "Delivery details" (16). The product-conversation-designer should pick.

## Impact on spec

- Sections/lines that would change: §5.1 F15, §8.5 l.2720, §8.6 l.2355, §8.8 l.2913
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): 1

## Evidence

Meta WhatsApp Flows docs, "Sending a Flow" - `flow_cta` "Text on the CTA button... Maximum length: 20 characters" (to be re-checked with a dated link by whoever verifies IDEA-WP-03-1; no network access from this build). Character count: "Fill delivery details" = 21 (F-i-l-l=4, space, d-e-l-i-v-e-r-y=8, space, d-e-t-a-i-l-s=7).

## What I did meanwhile

`copy/en-NG.ts` `'c.checkout_flow.cta'` = "Add delivery details" (`// GATE: IDEA-WP-03-3`). `COPY_LIMITS.flowCta = 20` in `copy/index.ts` and `payloadProblems` in `modules/notify/validate.ts` refuse a Flow CTA over 20; `validate.test.ts` proves "Fill delivery details" fails, and `copy/en-NG.test.ts` proves a 21-char button fails.

## Recommendation

AMENDMENT (copy + §5.1 row); product-conversation-designer confirms the wording.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** founder · **Outcome:** governance/amendments/D-31-week1-copy-and-template-corrections.md · **Reviewer:** spec-keeper (G1)

### Summary

The checkout Flow CTA "Fill delivery details" is 21 characters; Meta is believed to cap `flow_cta` at 20, and §5.1 has no Flow CTA row, so the copy tests had no number to enforce. The build uses "Add delivery details" (20). Verdict: **AMENDMENT** - change the copy in all three places (founder approves copy via the product-conversation-designer; meaning unchanged), and add the Flow CTA limit to F15 **as a ⚠️ Verify** until a dated Meta source is recorded.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §8.5 | 2720 | `c.checkout_flow` CTA "Fill delivery details" |
| §7.4 | 2355 | "Tap *Fill delivery details* to finish" |
| §8.9 | 2913 | "[Fill delivery details]" re-send |
| F9 / F15 | 1295, 1301 | Button titles ≤ 20; Flows row has no CTA limit |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §8.5 owns the copy; §5.1 owns limits and has no Flow CTA row; the same string appears in §7.4 l.2355 and §8.9 l.2913 (the idea cites them as §8.6 / §8.8) | §0.6 l.105; §8.5 l.2720; F15 l.1301 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | relies on an unverified Meta limit (`flow_cta` ≤ 20) - quoted from memory, no dated source | F15 l.1301 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | partial - character count is exact (21); the Meta limit itself needs a dated source (bundle with IDEA-WP-03-1) | §0.8 l.123 |

### Reasoning

A shorter label is safe whatever Meta's real limit turns out to be, so the copy change can be approved now. The limit itself cannot enter §5.1 as a fact without a first-party dated source; it enters as a ⚠️ marker and the copy test keeps enforcing 20. The proposer's suggested text matches the body line ("Add your delivery details"), which keeps the message coherent.

### Outcome actions

- [x] Item C1 in `governance/amendments/D-31-week1-copy-and-template-corrections.md` (awaiting founder).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
