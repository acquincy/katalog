---
id: IDEA-WP-03-7
title: "Simulator v0 is a CLI with a shared file store, not the :3100 web UI over WebSocket"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: scope
spec_refs: "§13.7.3 l.5488-5496"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-03-7 - Simulator v0 is a CLI with a shared file store, not the :3100 web UI over WebSocket

## Problem

§13.7.3 (l.5488-5496) describes the simulator as a web UI on :3100 with phone frames, `SimTransport` posting outbound messages "to the simulator over a WebSocket", a per-message side panel (pricing category, window, cost counter), "+24h" time travel, Flow screen rendering and fault-injection toggles. WP-03 asks for "apps/sim v0: CLI". The spec also places `WhatsAppTransport` in `modules/wa`, while the WP-01 skeleton placed the transport contract in `modules/notify/contract.ts`.

## Proposal

Accept v0 as a staged step: (1) CLI (`pnpm sim`, `chat`/`tap`/`inbox`, interactive REPL) that signs Meta-shaped webhooks and POSTs them to the real ingress; (2) `SimTransport` writes to a shared JSONL store (`.data/sim/outbound.jsonl`) that the CLI reads - no WebSocket needed while web and sim are separate processes on one machine. Schedule the web UI (phone frames, cost panel, +24h, Flow renderer, fault toggles) as a separate WP in weeks 4-6, reusing `apps/sim/webhook.ts`, `render.ts`, `session.ts` and `SimTransport.failNext()`. Record in §13.7.3 that the transport contract lives in `modules/notify` (the only module allowed to send, §13.3 rule 3).

## Impact on spec

- Sections/lines that would change: §13.7.3 (staging note), §13.3 (transport location)
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no (sim refuses APP_ENV=prod in both the CLI and SimTransport)
- Stage (§4 / §14.3): 1 (dev tooling)

## Evidence

WP-03 task text ("apps/sim v0: CLI").

## What I did meanwhile

Built the CLI and file store as above (`apps/sim/*`, `modules/notify/transports/sim.ts` with `// GATE: IDEA-WP-03-7`). Fault injection exists programmatically (`SimTransport.failNext`) for tests. `pnpm sim run <scenario>` prints "not supported in v0".

## Recommendation

ALIGNED (as a staged scope) + small AMENDMENT noting the transport location.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

Simulator v0 is a CLI that signs real-shaped webhooks against the real ingress, with SimTransport writing to a shared JSONL store instead of a WebSocket; the web UI (phone frames, cost panel, +24h, Flow renderer, fault toggles) is deferred. Verdict: **AMENDMENT** - the staging itself already matches §14.3 ("simulator v0"), so only a staging note and the transport location need correcting in §13.7.3 (lead engineer). The v1 simulator becomes backlog WP-21.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.7.3 | 5481-5500 | Web UI :3100, SimTransport over WebSocket, side panel, time travel, fault toggles, CLI mode |
| §14.3 | 5635 | Week 1: simulator v0 (text + buttons) |
| §13.3 r3 | 5185 | Only notify imports the Graph messages client |
| §13.7 | 5427 | Scenario E2E via `*.sim.yaml` runner on every PR |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §13.7.3 (tooling) describes v1; §14.3 week 1 asks only for "simulator v0 (text + buttons)"; §13.7.3 also puts `WhatsAppTransport` in `modules/wa`, while §13.3 r3 lets only notify import the Graph client | §13.7.3 l.5491-5496; §14.3 l.5635; §13.3 l.5185 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - CloudApiTransport lives in notify and a lint test fails any import outside notify | §13.6 r5 l.5371 |
| 9 | Stage fit §4 / §14.3 | pass for v0; the web UI and `pnpm sim run` scenario runner are needed before the J1-J13 suite (WP-20) and ideally by week 3 | §13.7 l.5427; §14.3 l.5640 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | pass - CLI and SimTransport refuse `APP_ENV=prod` | §13.5 l.5267 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | see reasoning | §0.8 l.123 |

### Reasoning

The scope part is ALIGNED in substance: week 1 asked for v0. The location part is a genuine text mismatch: §13.7.3 says `modules/wa` holds the transport, the build put it in notify, which better serves rule 3. A dated plan is needed for the rest: §13.7 runs scenario tests on every PR and the DoD needs the affected journey's scenario to pass, so `pnpm sim run` cannot wait until week 6. WP-21 is scheduled for weeks 2-3.

### Outcome actions

- [x] Errata item E8 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] BACKLOG: new WP-21 "Simulator v1: scenario runner, web UI, time travel, fault toggles" (G3 + G8).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
