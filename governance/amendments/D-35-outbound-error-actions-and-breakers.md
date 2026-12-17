---
id: AMD-D-35
decision_id: D-35
from_idea: IDEA-WP-03-2, IDEA-WP-03-10
title: "One error-action table; breaker state in Redis with an audited reset"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-35. One error-action table; breaker state in Redis with an audited reset

**Context.** §6.6 l.1550: spam or policy errors (131048, 368) circuit-break that shop and page ops. §13.6 r14 (l.5401-5410) maps each code to one of four actions, maps 368/131031 to `pause_number`, and has no 131048 row. Neither says where breaker or cooldown state lives or how it is reset. The build keeps it in process memory, but the worker runs 2+ instances (§13.2 l.5121), so each process must hit the error itself and a restart forgets a paused number. Codes are still ⚠️ (IDEA-WP-03-1).

**Decision.**
1. Rule 14's table is the single source for the classifier. Each row = one of the four actions, plus optional `breaker: shop | number` and `page: true|false`.
2. 131048 (spam rate limit) → `drop_and_alert`, shop breaker, page. 368 / 131031 (policy / account restricted) → `pause_number`, page.
3. Breaker and cooldown state lives in Redis next to the token buckets: `cb:shop:<shop_id>` and `cb:number:<phone_number_id>`, each with TTL and reason. Open breakers make later sends for that shop or number wait (deferred), not fail.
4. Reset is an admin-console action (WP-17) that writes `audit_log`, with a runbook entry (§12) for on-call.

**Consequences.**
- `pause_number` on the shared Katalog number pauses every shop (Model A, F24 l.1310); paging is mandatory and the runbook covers the standby-number failover (§12).
- Code: Redis-backed `CircuitBreakers` behind the existing `NotifierDeps.breakers` port; in-memory stays for tests.
- Must land before any deploy with more than one worker process.
- Codes remain subject to IDEA-WP-03-1.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-35 \| One error-action table; Redis breakers; audited reset \| Accepted \|` |
| §6.6 | 1550 | "Spam or policy errors (`131048`, `368`): **circuit-break** that shop's outbound and page ops." | "Spam errors (`131048`): circuit-break that shop and page ops. Policy / restriction errors (`368`, `131031`): pause the number and page ops. Rule 14 (§13.6) is the single table; breaker state lives in Redis (`cb:shop:*`, `cb:number:*`) and is reset from the admin console (D-35)." |
| §13.6 r14 | 5401-5410 | table | add row `131048 \| Spam rate limit \| drop_and_alert + shop breaker, page`; add "breaker / page" note under the table |
| §12 runbooks | - | - | add "Reset a shop breaker / unpause a number" |

## Approval

- Approver: lead engineer (founder informed: pausing the shared number affects every seller)
- Recommended answer: approve.
- Decision:
- Date:
- Notes:
