---
id: AMD-D-37
decision_id: D-37
from_idea: IDEA-WP-03-9
title: "Time source: DB time for state-changing expiry, injectable Clock for send-time decisions"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-37. Time source: DB time for state-changing expiry, an injectable Clock for send-time decisions

**Context.** §13.6 r10 (l.5393): "Expiry and TTL logic uses database time (`now()`) inside the transaction, not the worker's clock." §13.7.3 (l.5495) requires "+24h" time travel through `modules/platform/clock.ts` that closes windows and expires reservations and orders. `notify.decide()` compares the 24h window with the app Clock (IDEA-WP-03-9). The two rules cannot both hold literally.

**Decision.**
1. State-changing expiry (reservations, orders, virtual accounts, sweepers) stays on DB time in production. Sweeper and expiry SQL takes `now` as a parameter that defaults to the transaction's `now()`; tests and the simulator pass the fake Clock's time.
2. Read-only, send-time decisions (the 24h window in `decide()`, §6.6 l.1533) may use the injected Clock. Its error is bounded by the 10-minute safety margin (l.1534).
3. Production Clock = system clock on NTP-synced hosts; a boot-time check logs a warning if app and DB clocks differ by more than 5 seconds.

**Consequences.** Simulator time travel works for every expiry path; production keeps one authority (the DB) for anything that changes stock, orders or money.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-37 \| DB time for expiry; injectable Clock for send-time decisions \| Accepted \|` |
| §13.6 r10 | 5393 | "Expiry and TTL logic uses database time (`now()`) inside the transaction, not the worker's clock." | "State-changing expiry and TTL logic uses database time inside the transaction; its SQL takes `now` as a parameter that defaults to `now()`, so tests and the simulator can pass the fake Clock's time. Read-only send-time decisions (the 24h window, §6.6) may use the injected Clock; the 10-minute margin absorbs skew (D-37)." |

## Approval

- Approver: lead engineer
- Recommended answer: approve.
- Decision:
- Date:
- Notes:
