---
id: IDEA-WP-01-8
title: "pnpm hoisted node_modules to avoid Windows MAX_PATH failures"
origin_role: sre-scale-engineer
work_package: WP-01
type: improvement
spec_refs: "§13.1; §13.4 step 1"
status: reviewed
verdict: ALIGNED
outcome: docs/adr/0002-pnpm-hoisted-node-linker.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-01-8 - pnpm hoisted node_modules to avoid Windows MAX_PATH failures

## Problem

On Windows, pnpm's default isolated layout (`node_modules/.pnpm/<pkg>@<ver>/node_modules/<pkg>/...`) put
`esbuild.exe` past the 260-character MAX_PATH limit when the repo lives in a deep folder (this workspace path is
~180 chars). `tsx` and esbuild then failed with `spawn ... esbuild.exe ENOENT`, so `pnpm dev`/`db:migrate` could not
run. §13.4 targets "a new developer chats with the bot on the simulator within 30 minutes".

## Proposal

Commit `.npmrc` with `node-linker=hoisted` (flat npm-style node_modules) and `engine-strict=true`. Trade-off: loses
pnpm's strict isolation (phantom dependencies possible); dependency-cruiser `not-to-unresolvable` and the single
root package.json keep that risk small. Record as an ADR in `docs/adr/`.

## Impact on spec

- Sections/lines that would change: none (tooling); ADR only
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): Stage 1

## Evidence

Reproduced locally: `npx tsx` failed with ENOENT on the nested esbuild.exe; after `node-linker=hoisted` +
reinstall, tsx runs and esbuild's postinstall succeeds.

## What I did meanwhile

`.npmrc` committed with the setting (`GATE: IDEA-WP-01-8`).

## Recommendation

ALIGNED (engineering-only; lead-engineer ADR).

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** docs/adr/0002-pnpm-hoisted-node-linker.md · **Reviewer:** spec-keeper (G1)

### Summary

On Windows, pnpm's nested layout pushes `esbuild.exe` past MAX_PATH in this deep workspace, so nothing runs. `.npmrc` sets `node-linker=hoisted`. Verdict: **ALIGNED** - engineering-only tooling choice; recorded as an ADR for the lead engineer.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §13.4 | 5191 | New developer on the simulator within 30 minutes |
| §13.6 r15 | 5414 | Lockfile deny-list (unaffected) |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - tooling, §13 | §13.4 l.5191 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | risk noted - hoisting allows phantom dependencies; mitigated by depcheck + dependency-cruiser `not-to-unresolvable` | §13.3 l.5181 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - required for `tsx`/esbuild to run on Windows at all | - |
| 16 | Evidence quality §0.8 | pass - reproduced locally (ENOENT on nested esbuild.exe, fixed by hoisting) | .npmrc |

### Reasoning

No spec text covers the node linker; §0.7.2 sends such choices to an ADR. The trade-off (losing strict isolation) is real but bounded by the existing depcheck and boundary lint. The lockfile deny-list for banned WhatsApp packages (rule 15) still works with a hoisted layout.

### Outcome actions

- [x] ADR drafted: `docs/adr/0002-pnpm-hoisted-node-linker.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
