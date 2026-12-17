---
id: AMD-D-32
decision_id: D-32
from_idea: IDEA-WP-02-3
title: "PIN screens use the Flow data_exchange endpoint from Stage 1"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-32. PIN screens use the Flow data_exchange endpoint from Stage 1

**Context.** §10.3 l.3503 requires the PIN to be entered only in a Flow password field and ingress to redact PIN fields before `inbound_messages.payload` is stored. F16 l.1302 says the MVP uses static Flows and "Stage 2 adds the endpoint ... for PIN entry that never touches webhook logs"; the §6.2 diagram (l.1395) also labels the endpoint "Stage 2". With static Flows the PIN arrives in the `nfm_reply` webhook, ingress redacts it, and the worker can no longer set or verify it (IDEA-WP-02-3). Meanwhile D-18 (l.460, Accepted), §13.2 (l.5114), §13.4 (l.5239) and backlog WP-12 already build `POST /flows/data-exchange` in Stage 1 for checkout. ⚠️ l.3505 (password input support and data path) is open.

**Decision.** Build the Flow data_exchange endpoint in **week 2** as part of WP-06 (owner G3, with G4 and G6), first for the PIN screens; WP-12 reuses it for checkout in week 3. The PIN screens post to the endpoint, which hashes and checks the PIN in its small synchronous step (argon2id + pepper, §10.3 l.3508) and never stores or logs the value. On success the Flow completes with a one-time, short-lived approval token (`pin_ok:<nonce>`, stored hashed with a 5-minute expiry) instead of the PIN; the worker accepts the action only with a valid, unused token. Ingress redaction stays as defence in depth. Fallback only if the endpoint slips past week 2: envelope-encrypt the PIN at ingress (§10.8) and decrypt once in the worker. Rejected: hashing in the webhook ingress (needs a seller lookup and business logic in the request path, §13.6 r4 l.5338).

**Consequences.**
- Plan: WP-06 grows by the endpoint (RSA/AES-GCM, bit-flipped IV, `ping`, 421 - F16); WP-12 shrinks. The week-2 demo now needs `FLOW_PRIVATE_KEY_PEM` (§13.5 l.5276) in dev and staging.
- Security: the PIN never enters webhooks, Redis job payloads, `inbound_messages` or logs. Threat model (§10.4) unchanged otherwise; lockout counters (§10.3 l.3515-3522) are applied inside the endpoint.
- Tests: endpoint contract tests (ping, 421, decrypt/encrypt round trip) with the §12.9 Flows endpoint client; PIN never present in any stored row (assert on `inbound_messages` and logs).
- Cost (§5.3): none. Scale: endpoint is stateless in `apps/web`.
- Still open: ⚠️ l.3505 - must be answered before WP-06 ships (device test of the password input).

**Status.** Proposed. Supersedes: none. Founder informed (week-2 plan change; no product change).

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-32 \| Flow data_exchange endpoint in Stage 1; PIN screens use it \| Accepted \|` |
| §5.1 F16 | 1302 | "MVP uses **static Flows** ... Stage 2 adds the endpoint for live delivery-fee quotes and for PIN entry that never touches webhook logs." | "Stage 1 runs the endpoint for the PIN screens (week 2, D-32) and checkout (week 3, D-18). Stage 2 adds live delivery-fee quotes." |
| §6.2 | 1395 | "(Stage 2; AES-GCM decrypt, 421)" | "(Stage 1; AES-GCM decrypt, 421)" |
| §10.3 | 3503 | "...redacts PIN fields before `inbound_messages.payload` is stored (§7)." | add: "The PIN screens post to the Flow data_exchange endpoint, which checks the PIN and completes the Flow with a one-time approval token, so the PIN never reaches the webhook (D-32). Ingress redaction remains as defence in depth." |
| §14.3 | 5636 | Week 2, developer A | add "Flow data_exchange endpoint (PIN screens)" |

## Approval

- Approver: lead engineer, with trust-security-engineer sign-off
- Recommended answer: approve option (a) as drafted.
- Decision:
- Date:
- Notes:
