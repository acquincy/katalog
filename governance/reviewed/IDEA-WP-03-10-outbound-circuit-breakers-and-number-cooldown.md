---
id: IDEA-WP-03-10
title: "Outbound circuit breakers and number cooldown are in-process memory"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: risk
spec_refs: "§6.6 l.1550, §13.6 rule 14, §12"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-35-outbound-error-actions-and-breakers.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-03-10 - Outbound circuit breakers and number cooldown are in-process memory

## Problem

§6.6 l.1550 asks to circuit-break a shop's outbound on spam errors; §13.6 rule 14 asks to "lower the bucket rate" after 130429 and to `pause_number` after 368/131031. The spec does not say where breaker/cooldown state lives. The WP-03 implementation keeps them in process memory, so with several worker processes each must hit the error itself before it stops, and a restart forgets a paused number.

## Proposal

Persist breakers in Redis (`cb:shop:<id>`, `cb:number:<pnid>` with TTL and reason) next to the token buckets, plus an ops command / admin action to list and reset them, and page on trip (§12). Until then a single worker process is the expected Stage 1 deployment.

## Impact on spec

- Sections/lines that would change: §6.6, §12 (runbook: how to reset a breaker)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? adds Redis key names
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): 1 (when >1 worker process)

## Evidence

Code reasoning.

## What I did meanwhile

`CircuitBreakers` class (injectable via `NotifierDeps.breakers`, so a Redis-backed one can replace it without touching the notifier); trips log `notify.breaker_tripped` and `logger.fatal` for `pause_number`. Marked `// GATE: IDEA-WP-03-10`.

## Recommendation

AMENDMENT (state location + runbook) for the SRE WP.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-35-outbound-error-actions-and-breakers.md · **Reviewer:** spec-keeper (G1)

### Summary

Circuit breakers (shop) and the number pause/cooldown live in process memory. The spec runs the worker as 2+ instances, so each process must hit the error itself before stopping, and a restart forgets a paused number. Verdict: **AMENDMENT** (lead engineer), merged with IDEA-WP-03-2 into one decision: breaker state lives in Redis with TTL and reason, ops can list and reset it, and trips page on-call.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.6 | 1550 | Circuit-break that shop's outbound and page ops |
| §13.6 r14 | 5406, 5410 | Lower the bucket rate; `pause_number`, page on-call |
| §13.2 | 5121 | worker: scale 2+ instances |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | adds Redis key names `cb:shop:<shop_id>`, `cb:number:<phone_number_id>` (not contract names) | §0.9 |
| 4 | Owning section §0.6 | §6.6 and §13.6 r14 own the behaviour; neither says where breaker state lives | §6.6 l.1550; §13.6 r14 l.5406, l.5410 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | FAIL today - worker runs 2+ instances, so per-process breakers do not stop the fleet and a restart forgets a paused number; needs a runbook to reset | §13.2 l.5121; §12 |
| 14 | Scale path §11 | pass once in Redis next to per-number buckets (§11 per-number bucket path) | §6.6 l.1547-1548 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - code reasoning; the deployment fact is in the spec | §13.2 l.5121 |

### Reasoning

The proposer suggests "a single worker process is the expected Stage 1 deployment", but §13.2 says 2+ worker instances, so that assumption is wrong and the gap is real before the first staging deploy with more than one worker. The injectable `CircuitBreakers` makes the fix local. A paused shared number is a company-level event under Model A (F24), so the reset path must be an audited admin action, not a code call.

### Outcome actions

- [x] Amendment drafted (with IDEA-WP-03-2): `governance/amendments/D-35-outbound-error-actions-and-breakers.md`.
- [x] BACKLOG: gate follow-up GF-06 (Redis-backed breakers before >1 worker; admin reset in WP-17; runbook in WP-19).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
