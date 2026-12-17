---
id: IDEA-WP-03-9
title: "24h window check uses the app clock, not DB now()"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: conflict
spec_refs: "§13.6 rule 10 l.5393, §13.7.3 time travel l.5495, §6.6"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-37-time-source-for-expiry-and-window-logic.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-03-9 - 24h window check uses the app clock, not DB now()

## Problem

§13.6 rule 10 (l.5393): "Expiry and TTL logic uses database time (`now()`) inside the transaction, not the worker's clock." The 24h customer-service window check in `notify.send()` is expiry logic. But §13.7.3 (l.5495) requires simulator time travel ("+24h ... window closes ... using the test clock hook in `modules/platform/clock.ts`"), and the tests use `FakeClock`; DB `now()` cannot be time-travelled in PGlite or Postgres without faking the DB clock.

## Proposal

State in rule 10 that expiry logic uses the injected `Clock` from `modules/platform/clock.ts`; in production that clock is the system clock (NTP-synced, same host class as the DB), and the 10-minute safety margin in the window check (§6.6) absorbs clock skew. Alternatively, inject a DB-side clock (`SET LOCAL katalog.now = ...`) for tests - more work for every query.

## Impact on spec

- Sections/lines that would change: §13.6 rule 10
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? message budget (window decisions decide session vs paid template)
- Stage (§4 / §14.3): 1

## Evidence

Spec text only.

## What I did meanwhile

`decide()` and `windowFromConversation()` use `clock.now()` (the 10-minute margin stays); marked `// GATE: IDEA-WP-03-9` in `modules/notify/notifier.ts`.

## Recommendation

AMENDMENT to rule 10 (clock source = platform Clock), or REJECTED with guidance on how tests should fake DB time.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-37-time-source-for-expiry-and-window-logic.md · **Reviewer:** spec-keeper (G1)

### Summary

`notify.decide()` checks the 24h window against the injected app `Clock`, while rule 10 says expiry and TTL logic uses DB `now()` inside the transaction. But §13.7.3 itself requires time travel through `clock.ts` that also closes windows and expires reservations and orders. Verdict: **AMENDMENT** (lead engineer) with a narrower answer than the proposer's: keep DB time for state-changing expiry in SQL (reservations, orders, sweepers), allow the app Clock for read-only send-time decisions like the window check, and let sweepers take `now` as a parameter from the Clock so the simulator can time-travel.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.6 r10 | 5393 | Expiry and TTL logic uses database time inside the transaction |
| §13.7.3 | 5495 | "+24h" time travel through `modules/platform/clock.ts` |
| §6.6 | 1533-1535 | `decide(intent, conv, now)` with a 10-minute safety margin |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | conflict inside §13: rule 10 (DB `now()` for expiry/TTL) vs §13.7.3 time travel via `modules/platform/clock.ts` (window closes, reservations expire, orders expire) | §13.6 r10 l.5393; §13.7.3 l.5495 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | the window check picks session vs paid template; skew is absorbed by the 10-minute margin | §6.6 l.1534-1535 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | the whole point - DB `now()` cannot be time-travelled in PGlite or Postgres | §13.7.3 l.5495 |
| 16 | Evidence quality §0.8 | pass - spec text | - |

### Reasoning

The proposer's version ("expiry logic uses the injected Clock") would weaken rule 10 everywhere, including reservation and order expiry where worker clock skew can release or keep stock wrongly; that part is not accepted. The window decision is different: it changes no state, its error is bounded by the 10-minute margin, and `decide()` already takes `now` as an argument per §6.6. Sweepers can keep their SQL on DB time in production and accept an explicit `now` from the Clock in tests and the simulator.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-37-time-source-for-expiry-and-window-logic.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
