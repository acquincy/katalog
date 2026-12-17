---
id: IDEA-WP-02-3
title: "PIN redacted at ingress cannot reach the worker that verifies it"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: conflict
spec_refs: "§10.3,§7.2,§5.1 F16,§8.2"
status: reviewed
verdict: AMENDMENT
outcome: governance/amendments/D-32-pin-entry-via-flow-endpoint.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: lead-engineer
---

# IDEA-WP-02-3 - PIN redacted at ingress cannot reach the worker that verifies it

## Problem

- §10.3 line 3503: "The webhook ingress redacts PIN fields before `inbound_messages.payload` is stored". The seller enters the PIN in a Flow (`flow_token=pin:set` / `pin:check:<action>`, §8.2 rule 4 line 2644).
- At Stage 1 there is no Flow data_exchange endpoint (F16 line 1302: "MVP uses static Flows ... Stage 2 adds the endpoint ... for PIN entry that never touches webhook logs"). So the PIN arrives in the `nfm_reply` webhook.
- Ingress must not verify it, because that is business logic (§13.6 rule 4). The inbound worker reads the stored row. Once ingress redacts the PIN, **nothing downstream can verify or set it**.
- Passing it in the queue job would put it in Redis instead, which is no better.
- The `⚠️ Verify` under §10.3 (line 3505) already asks which path the value travels.

## Proposal

Pick one, and amend §10.3 and F16 to match:

- **(a)** Pull the Flow data_exchange endpoint for the PIN screens into Stage 1, so the PIN never enters the webhook. This is the cleanest.
- **(b)** At ingress, replace each PIN field with an AES-256-GCM envelope-encrypted blob (§10.8 field-level encryption, KMS data key). The worker decrypts it once, hashes it (§10.3 storage), and the blob is never logged.
- **(c)** Ingress computes `HMAC(pepper, pin || seller_id)` itself. Not recommended: it needs a seller lookup in the request path.

## Impact on spec

- Sections/lines that would change: §10.3 line 3503, §5.1 F16 line 1302 (stage of the endpoint), §14.3 plan if (a).
- Founder decision (§0.2) touched? no (the PIN stays Flow-only, D-19)
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? **yes - security (§10.3, §10.8)**
- Stage (§4 / §14.3): blocks the seller PIN onboarding step (ONBOARDING_PIN) in Stage 1

## Evidence

Internal spec lines. The `⚠️ Verify` in §10.3 is still open.

## What I did meanwhile

Ingress redacts as §10.3 says:

- every non-`flow_token` field of a `pin:*` Flow, and
- PIN/passcode/password-named keys in any Flow, and
- any unparseable `response_json`.

The worker therefore receives `[REDACTED]`. This is in `modules/wa/redact.ts` (`// GATE: IDEA-WP-02-3`). The test shows the PIN digits never reach `inbound_messages.payload`.

## Recommendation

AMENDMENT (technical, with security sign-off). Option (a) is preferred, option (b) is the fallback. It must be decided before the WP that builds ONBOARDING_PIN.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** AMENDMENT · **Status:** reviewed · **Approver needed:** lead-engineer · **Outcome:** governance/amendments/D-32-pin-entry-via-flow-endpoint.md · **Reviewer:** spec-keeper (G1)

### Summary

§10.3 requires ingress to redact PIN fields before storage, but at Stage 1 the PIN would arrive in the `nfm_reply` webhook, so after redaction nothing can set or check it. Verdict: **AMENDMENT** - adopt option (a): the Flow data_exchange endpoint handles the PIN screens so the PIN never enters a webhook. The endpoint is already Stage 1 scope in D-18, §13.2, §13.4 and WP-12; it moves to week 2 for the PIN screens. Option (b) is the fallback only if the endpoint slips; option (c) is rejected. Lead engineer approves with trust-security-engineer sign-off; it blocks WP-06.

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §10.3 | 3503-3509 | PIN only via Flow password field; ingress redacts; argon2id + pepper |
| §10.3 | 3505 | ⚠️ which path the value travels (endpoint vs nfm_reply) |
| F16 | 1302 | MVP uses static Flows; Stage 2 adds the endpoint "for PIN entry that never touches webhook logs" |
| §6.2 | 1395 | Diagram labels the Flow endpoint "Stage 2" |
| D-18 | 456-461 | Checkout Flow "needs a Flows data-exchange endpoint" (Accepted) |
| §13.2 / §13.4 | 5114, 5239 | `POST /flows/data-exchange` in apps/web; ping + 421 contract test |
| §8.2 r4 | 2644 | `flow_token` `pin:set`, `pin:check:<action>` |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - keeps D-19 (PIN by Flow only) and the "no login" decision | §0.2 l.30; §2 D-19 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | conflict inside the spec: F16 and the §6.2 diagram put the Flow endpoint in Stage 2, while D-18, §13.2, §13.4 and BACKLOG WP-12 build it in Stage 1 | F16 l.1302; §6.2 l.1395; D-18 l.460; §13.2 l.5114; §13.4 l.5239 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | option (c) rejected - a seller lookup and hashing in the webhook path breaks rule 4 | §13.6 r4 l.5338 |
| 9 | Stage fit §4 / §14.3 | blocks WP-06 (week 2 ONBOARDING_PIN) | §14.3 l.5636 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | relies on the open ⚠️ about the password input and its data path | §10.3 l.3505; F16 l.1302 |
| 12 | Security / compliance §10 | security - PIN confidentiality (T-threats on account takeover, R12); option (a) keeps the PIN out of webhooks, Redis and logs | §10.3 l.3503-3509; §15.1 R12 l.5880 |
| 13 | Reliability invariants §12.3 | pass - no invariant affected | §12.3 l.4606 |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - Flow endpoint client exists in the §12.9 simulator plan; PGlite + in-memory tests possible | §12.9 l.4961 |
| 16 | Evidence quality §0.8 | pass - spec lines; the ⚠️ at l.3505 stays open | §10.3 l.3505 |

### Reasoning

The idea exposes a real contradiction: F16/§6.2 say "no endpoint in the MVP", while D-18 (accepted), §13.2, §13.4 and backlog WP-12 already build it in week 3. Given that, option (a) costs one week of reordering, not new scope, and it is the only option that satisfies §10.3's intent (the PIN never sits in webhook logs, the queue or the DB). Option (b) puts an encrypted PIN in the DB and in Redis job payloads and adds a KMS dependency in week 2; acceptable only as a fallback. Option (c) moves business logic and a DB lookup into the webhook (rule 4 hard fail). Not a founder decision: no user-visible change and no money; but the week-2 plan changes, so the founder is informed.

### Outcome actions

- [x] Amendment drafted: `governance/amendments/D-32-pin-entry-via-flow-endpoint.md`.
- [x] BACKLOG: WP-06 gains the Flow data_exchange endpoint (PIN screens), support G3; WP-12 reuses it.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
