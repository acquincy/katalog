---
id: IDEA-WP-03-4
title: "i18n strings location: modules/conversation/i18n JSON vs /copy"
origin_role: whatsapp-platform-engineer
work_package: WP-03
type: conflict
spec_refs: "§8.10 l.2927, §13.6 rule 12 l.5397, §13.3"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-39-week1-technical-errata.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-03-4 - i18n strings location: modules/conversation/i18n JSON vs /copy

## Problem

§8.10 l.2927: "All strings in `modules/conversation/i18n/{en,pcm}.json` (ICU MessageFormat)." §13.6 rule 12 (l.5397) and the review checklist (l.5587): "Every user-facing string lives in `/copy`, with limit tests"; §13.3 places `/copy` as a top-level folder used by all modules (notify, orders and payments also send copy, not just conversation). The WP-03 task text also says `copy/en-NG.ts`. The two locations and formats (JSON + ICU vs TS) conflict.

## Proposal

Keep `/copy` as the one home (it is shared by several modules, which `modules/conversation/` cannot be under §13.3 boundary rules) and keep it as typed TS (compile-time check that every key's variables are supplied, which ICU JSON cannot give). Pidgin becomes `copy/pcm-NG.ts` with the same `CopyKey` set (a test enforces parity). Amend §8.10 l.2927 to point at `/copy/{en-NG,pcm-NG}.ts`.

## Impact on spec

- Sections/lines that would change: §8.10 l.2927
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): 1

## Evidence

Spec text only.

## What I did meanwhile

Built `copy/en-NG.ts` + `copy/index.ts` (`getCopy(lang)`, `t(key, vars)`); `getCopy('pcm')` falls back to `en` until Pidgin copy exists. Marked `// GATE: IDEA-WP-03-4` in `copy/index.ts`.

## Recommendation

AMENDMENT to §8.10 as proposed.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-39-week1-technical-errata.md · **Reviewer:** spec-keeper (G1)

### Summary

§8.10 puts strings in `modules/conversation/i18n/{en,pcm}.json` (ICU), while §13.6 rule 12 and the DoD put every string in `/copy` with length tests. The build uses typed `copy/en-NG.ts` (Pidgin later as `copy/pcm-NG.ts` with a key-parity test). Verdict: **AMENDMENT** (technical errata in §8.10, lead engineer).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §8.10 | 2927 | Strings in `modules/conversation/i18n/{en,pcm}.json` (ICU MessageFormat) |
| §13.6 r12 | 5397 | Every user-facing string lives in `/copy`, with limit tests |
| §13.9 | 5587 | Copy is in `/copy` and passes the length tests |
| §8.3 r6 | 2671 | Build step fails CI if a string exceeds its slot |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | §13 owns tooling and process (file layout) and rule 12 is explicit; §8.10's path is a non-owning mention | §0.6 l.109; §13.6 r12 l.5397; §8.10 l.2927 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - `/copy` is shared by notify, orders, payments; it cannot live inside `modules/conversation` under the boundary rules | §13.3 l.5183 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | n/a - no PIN, policy, NDPA or funds aspect | §10 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - spec text | - |

### Reasoning

Two sections disagree on a file location; the tooling section owns it and the DoD repeats it. Typed TS also gives compile-time variable checks that ICU JSON lacks. The language rules in §8.10 (Pidgin only in session messages; templates in `en`) are unaffected.

### Outcome actions

- [x] Errata item E7 in `governance/amendments/D-39-week1-technical-errata.md`.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
