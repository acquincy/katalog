---
id: AMD-D-39
decision_id: D-39
from_idea: IDEA-WP-01-2, IDEA-WP-01-4, IDEA-WP-01-5, IDEA-WP-02-1, IDEA-WP-02-7, IDEA-WP-02-8, IDEA-WP-03-4, IDEA-WP-03-7, IDEA-WP-04-6, IDEA-WP-05-3
title: "Week-1 technical errata (no behaviour, name or money change)"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-39. Week-1 technical errata

**Context.** Ten week-1 ideas found places where KATALOG.md contradicts itself, a library, or its own owning section, without any change to product behaviour, names in the contract, or money. Each item below is technical-only (§0.7.2-0.7.3, lead engineer). They are batched so one spec PR applies them; each item can be approved or declined on its own.

**Decision.** Apply items E1-E10.

| # | From | Section, lines | Current text (short) | New text |
|---|---|---|---|---|
| E1 | IDEA-WP-01-2 | §7.1 l.1766 | "Use `uuidv7()` on PostgreSQL 18+; on 16/17 the app generates it" | add: "Migration 0001 defines a SQL `uuidv7()` so the §7.2 column defaults work on 16/17; PostgreSQL 18's built-in takes precedence." |
| E2 | IDEA-WP-01-4 | §6.2 l.1401; §6.8 l.1603; §6.9 l.1745 | `outbound:<phone_number_id>` / `outbound:*` | `outbound-<phone_number_id>` / `outbound-*`; add under §6.9: "BullMQ forbids `:` in queue names and custom job ids; the queue adapter encodes `:` in job ids reversibly. Domain keys keep their §7.6 form in the DB and logs." |
| E3 | IDEA-WP-01-5 | §9.14 l.3364, l.3439-3443 | own `Kobo` brand `"kobo"` and `kobo(naira)` | `import type { Kobo } from 'modules/platform/money'` (§13.6 r1); delete the local `kobo` helper; convert naira with `naira()`. Payments-engineer co-signs. |
| E4 | IDEA-WP-02-1 | §13.7.2 l.5472; §6.4 l.1484 | "parked in `inbound_messages` with `parse_error`" | "parked in `inbound_messages` with `status = 'ignored'` and `error` starting `parse_error:`". §6.4 adds: "Non-message fields are parked the same way (`error = 'unhandled_field'`) under a content-hashed synthetic `wa_message_id` (`field:<field>:<sha256>`); `template_category_update` also alerts ops (F8)." |
| E5 | IDEA-WP-02-7 | §6.4 l.1484; §6.2 l.1396; F30 l.1316 | "200 within 100 ms (p99 target)"; "200 <100ms"; "under 100 ms" | "p99 < 150 ms (the §13.7.5 load-test gate), p50 < 100 ms" in all three places |
| E6 | IDEA-WP-02-8 | §6.9 l.1724-1732 | fills only `delivered_at` on delivered and `read_at` on read | `sent_at = COALESCE(sent_at, CASE WHEN $2 IN ('sent','delivered','read','played') THEN to_timestamp($5) END)`, `delivered_at = COALESCE(delivered_at, CASE WHEN $2 IN ('delivered','read','played') THEN to_timestamp($5) END)`, `read_at = COALESCE(read_at, CASE WHEN $2 IN ('read','played') THEN to_timestamp($5) END)`, `failed_at = COALESCE(failed_at, CASE WHEN $2 = 'failed' THEN to_timestamp($5) END)`; WHERE clause unchanged |
| E7 | IDEA-WP-03-4 | §8.10 l.2927 | "All strings in `modules/conversation/i18n/{en,pcm}.json` (ICU MessageFormat)" | "All strings in `/copy/en-NG.ts` and `/copy/pcm-NG.ts` (typed; a test keeps the key sets equal; §13.6 r12)" |
| E8 | IDEA-WP-03-7 | §13.7.3 l.5491 | "`modules/wa` has a `WhatsAppTransport` interface ... `SimTransport` (posts ... over a WebSocket)" | "`modules/notify` holds the `WhatsAppTransport` interface and both implementations (only notify may send, §13.3 r3); `modules/wa` keeps schemas, signatures and error codes. Simulator v0 (week 1) is a CLI with a shared outbound store; v1 (WP-21) adds the web UI over WebSocket, time travel and fault toggles." |
| E9 | IDEA-WP-04-6 | §7.7 l.2490; §13.5 table | `Number(process.env.ORDER_CODE_DIGITS ?? 4)` | `config.ORDER_CODE_DIGITS` passed to `configureOrderCodes()`; §13.5 adds `ORDER_CODE_DIGITS \| 4-9, default 4 \| no \| starting order-code width; the generator still widens itself; restart to apply` |
| E10 | IDEA-WP-05-3 | §7.6 l.2476 | "`va:<order_id>:<attempt>`, sent to the provider as its reference" | "operation key `pay:issue:<order_id>:<attempt>` (§9.6); provider reference `<order code>-<attempt>`, e.g. `KT-4821-1` (§9.5)" |

**Consequences.** Spec text matches the code and the owning sections. No data, cost, security or scale change. `GATE:` comments for these ideas are removed once the PR lands.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-39 \| Week-1 technical errata (E1-E10) \| Accepted \|` |
| as listed | as listed | see E1-E10 | see E1-E10 |

## Approval

- Approver: lead engineer (E3 also payments-engineer)
- Recommended answer: approve E1-E10.
- Decision:
- Date:
- Notes:
