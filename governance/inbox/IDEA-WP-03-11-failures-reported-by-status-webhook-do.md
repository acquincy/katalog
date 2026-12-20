---
id: IDEA-WP-03-11
title: "Failures reported by status webhook do not pause the number"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: gap
spec_refs: "§6.6, §6.9, §13.6 rule 14"
status: submitted
verdict:
outcome:
date: 2026-12-17
reviewed_by:
---

# IDEA-WP-03-11 - Failures reported by status webhook do not pause the number

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§13.6 rule 14 says 368 / 131031 -> `pause_number`, page on-call. The code applies this only when the Graph send call itself returns the error.

On the real test number (2026-12-17), Graph accepted the send with HTTP 2xx. The 131031 failure arrived about 2 s later, only in the status webhook. The worker marked the row `failed` and logged only at debug level: no alert, no pause. On a locked account the bot would keep sending messages that can never arrive.

## Proposal

When a `failed` status arrives, run the same classifier and have modules/notify carry out the action (trip the number or shop breaker). Breakers live in process memory, so this depends on IDEA-WP-03-10.

## Impact on spec

- Sections/lines that would change: §6.9 "Status callbacks" and §13.6 rule 14: say that the table also applies to asynchronous failures
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? message budget: indirectly, fewer pointless sends
- Stage (§4 / §14.3): 1

## Evidence

Recorded and scrubbed: `test/fixtures/meta/recorded-status-failed-account-locked.json` (Meta test number, 2026-12-17).

## What I did meanwhile

`apps/worker/handlers/wa-status.ts` logs `wa.status.failed` at error level with the code and the classified action. It does not pause the number. Marked `// GATE: IDEA-WP-03-11`; tested in `apps/worker/wa-status.test.ts`.

## Recommendation

AMENDMENT (technical only, lead engineer). Build together with the shared breaker from IDEA-WP-03-10.
