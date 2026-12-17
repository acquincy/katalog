---
id: IDEA-WP-02-2
title: "Contact profile name and trace id are not storable on inbound_messages"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: gap
spec_refs: "§7.2,§13.6 r13,§12.4,F28"
status: reviewed
verdict: ALIGNED
outcome: docs/adr/0004-ingress-note-in-inbound-payload.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-02-2 - Contact profile name and trace id are not storable on inbound_messages

## Problem

- §7.2 `inbound_messages.payload` is "the message object" (line 2110). But the WhatsApp **profile name** lives in the webhook's `contacts[]`, outside the message object.
- §7.2 `customers.profile_name` (line 1910) says it comes "from webhook contacts[].profile.name", and the inbound worker (WP-04) runs later from the stored row. So the name would be lost.
- For username users (F28, line 1314) `contacts[].user_id` can be the only BSUID source.
- §13.6 rule 13 (line 5399) and §12.4 (lines 4663-4666) say each inbound message "gets a trace_id carried through jobs". But `inbound_messages` has no `trace_id` column (only `outbound_messages` does). The `requeue-unprocessed` sweeper would mint a new one.

## Proposal

Store a small ingress note inside the payload under a reserved key `_katalog`: `{ profile_name, contact_wa_id, contact_user_id, trace_id }`.

`normalizeStoredInbound(row)` strips the note and rebuilds the same `NormalizedInboundMessage`, so WP-04 sees exactly what ingress saw.

Alternative: add `profile_name text` and `trace_id text` columns to `inbound_messages`.

## Impact on spec

- Sections/lines that would change: §7.2 line 2110 comment ("the message object + `_katalog` ingress note"), or two new columns.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? only with the column option
- Money, message budget (§5.3) or security (§10) touched? no (profile name is already untrusted display data; the PIN is still redacted)
- Stage (§4 / §14.3): Stage 1

## Evidence

Internal spec lines only.

## What I did meanwhile

I built the `_katalog` note: `modules/wa/ingress.ts` (`inboundRow`) and `modules/wa/parse.ts` (`normalizeStoredInbound`, `INGRESS_NOTE_KEY`, `// GATE: IDEA-WP-02-2`). The sweeper reuses the stored trace id, which is tested.

## Recommendation

ALIGNED as an implementation detail, or a lead-engineer ADR if columns are preferred. The payload option needs no migration.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** docs/adr/0004-ingress-note-in-inbound-payload.md · **Reviewer:** spec-keeper (G1)

### Summary

The profile name and the BSUID for username users live in `contacts[]`, outside the stored message object, and `inbound_messages` has no `trace_id`. The build stores a small `_katalog` note (`profile_name`, `contact_wa_id`, `contact_user_id`, `trace_id`) inside `payload`, stripped by `normalizeStoredInbound`. Verdict: **ALIGNED** - an implementation detail inside an existing jsonb column; ADR so the reserved key is documented.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §7.2 | 2110 | `payload jsonb NOT NULL -- the message object, PIN fields redacted at ingress` |
| §7.2 | 1910 | `customers.profile_name` comes from webhook `contacts[].profile.name` |
| F28 | 1314 | BSUIDs in all webhooks; phone may be absent |
| §13.6 r13 | 5399 | `trace_id` carried through jobs into the outbound row |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no column added; a reserved key inside the existing `payload jsonb` | §7.2 l.2110 |
| 4 | Owning section §0.6 | pass - §7.2 owns the column; its comment describes content, not a schema | §7.2 l.2110 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | pass - BSUID captured from `contacts[].user_id` for username users | F28 l.1314; §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - Stage 1, within the six-week plan | §14.3 l.5635-5644 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | n/a - relies on no §5.1 fact or ⚠️ | §5.1 l.1283-1319 |
| 12 | Security / compliance §10 | pass - profile name already stored as `customers.profile_name`; PIN still redacted | §7.2 l.1910; §10.3 l.3503 |
| 13 | Reliability invariants §12.3 | pass - the sweeper reuses the stored trace id (tested), satisfying rule 13 end to end | §13.6 r13 l.5399; §12.4 l.4666 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - internal spec lines; tests for normalizeStoredInbound | modules/wa/parse.ts |

### Reasoning

Without this the worker would lose data the spec says it must have (profile name, BSUID) and would break trace continuity. The payload option needs no migration and no naming-contract change; the column option would. The note must stay small and must never carry secrets; the ADR fixes the allowed keys. If Stage 2 partitions and archives `inbound_messages` (§7.2 l.2118), the note travels with the row, which is desirable.

### Outcome actions

- [x] ADR drafted: `docs/adr/0004-ingress-note-in-inbound-payload.md` (allowed keys listed; CONTRACTS.md already documents `INGRESS_NOTE_KEY`).
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
