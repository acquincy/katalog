---
id: IDEA-WP-02-7
title: "Ingress latency target is 100 ms in one place and p99 150 ms in another"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: conflict
spec_refs: "§6.4,§5.1 F30,§13.2,§13.7.5"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-02-7 - Ingress latency target is 100 ms in one place and p99 150 ms in another

## Problem

The spec gives two different latency targets for the same ingress:

- §6.4 line 1484: "Returns 200 within 100 ms (p99 target)."
- F30 line 1316: "returns 200 in under 100 ms."
- §13.2 line 5112: "target p99 < 150ms."
- §13.7.5 line 5538: "p99 ingress < 150 ms" as the load-test pass criterion.

## Proposal

Pick one number. Suggested: **p99 < 150 ms** as the load-test gate (§13.7.5), with 100 ms as an aspiration (p50/p95), since the target includes the DB insert.

## Impact on spec

- Sections/lines that would change: §6.4 line 1484 and F30 line 1316, or §13.2 and §13.7.5.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1 (load test before the stage gate)

## Evidence

Internal spec lines. Locally, on PGlite in-process, 60 sequential single-message webhooks have p99 well under 150 ms (the contract test asserts < 150 ms as a regression tripwire).

## What I did meanwhile

I used 150 ms (the task brief and §13.2). Ingress does one multi-row INSERT and one enqueue per new message. The comment `// GATE: IDEA-WP-02-7` is in `apps/web/routes/webhooks.whatsapp.ts`.

## Recommendation

ALIGNED (editorial fix), lead engineer.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

The ingress latency target is "200 within 100 ms (p99)" in §6.4, F30 and the §6.2 diagram, but "p99 < 150 ms" in §13.2 and the §13.7.5 load-test gate. Verdict: **AMENDMENT** (editorial errata, lead engineer): one number - p99 < 150 ms as the gate, p50 < 100 ms as the target.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §6.4 | 1484 | Returns 200 within 100 ms (p99 target) |
| §6.2 | 1396 | Diagram "200 <100ms" |
| F30 | 1316 | Returns 200 in under 100 ms |
| §13.2 | 5112 | target p99 < 150 ms |
| §13.7.5 | 5538 | Load test pass: p99 ingress < 150 ms |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §6 owns runtime targets, §13 owns tooling and test gates; the numbers disagree across both | §6.4 l.1484; §13.2 l.5112; §13.7.5 l.5538 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | F30's "under 100 ms" is a design consequence, not a Meta fact; Meta's own constraint is retries on non-200 | F30 l.1316 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - local contract test asserts < 150 ms as a tripwire | test/contract/wa-webhook.contract.test.ts |

### Reasoning

A pass/fail gate needs one number. The 150 ms figure is the one the load test enforces and includes the DB insert and enqueue; 100 ms stays as a typical-case aim. Meta's tolerance is far larger, so neither number is a platform fact. Technical only.

### Outcome actions

- [x] Errata item E5 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
