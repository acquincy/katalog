---
id: AMD-D-38
decision_id: D-38
from_idea: IDEA-WP-04-4, IDEA-WP-04-5, IDEA-WP-04-7
title: "Conversation core clarifications: button IDs, inbound_messages owner, wildcard state edges"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-38. Conversation core clarifications

**Context.** WP-04 found three gaps in the conversation contract.
- (a) §8.4 l.2678 states `<domain>:<action>:<ref>[:<arg>]`, but its own table has ref-first and two-segment ids (`var:AMK-P12:V2`, `nav:menu`), and §8.5 uses ids the table lacks: `nav:orders` (l.2733), `ord:view:KT-4821` (l.2732, l.2776), `pe:menu:AMK-P12` (l.2784), `pe:name` and `pe:sizes` (l.2772), `sel:settings` (seller menu, §8.6 l.2795).
- (b) §13.3 r2 (l.5184) requires one writer per table, but no section names the writer of `inbound_messages` after ingress (statuses `done`, `stale`, `ignored`, `dead`; §6.9 l.1743, l.1755).
- (c) The §7.4 tables (l.2327-2377) lack edges stated elsewhere: deep link from any customer state (l.2359), `cancel` from any state (§8.9 hard reset, l.2921); and they do not say what seller `cancel` means during onboarding.

**Decision.**
- (a) Grammar: "2 to 5 colon-separated segments, each `[A-Za-z0-9._-]+`, ASCII, ≤ 64 characters; segment meaning is fixed per domain by the table." Add rows: `nav:orders` (any); `ord:view:<code>` (both: seller of the order's shop or the order's customer; persona taken from that relationship); `pe:menu:<ref>`, `pe:name:<ref>`, `pe:sizes:<ref>` (seller); `sel:settings` (seller). §8.2 r3 lists `ord:view` under "both".
- (b) `modules/wa` owns `inbound_messages` (insert, parking, `requeue-unprocessed`). The conversation engine updates `status`, `processed_at`, `attempts`, `error` by calling wa's public `markInboundProcessed(tx, id, outcome)` inside its routing transaction, so "a duplicate job finds `done` and sends nothing" stays atomic. (Fallback if the lead engineer prefers: split ownership as built, listed as an exception in §13.3 r2.)
- (c) Customer table gains `* --deep link [AMK-P12] / prd:view--> VIEWING_PRODUCT` (open orders kept in `customer_ctx.open_orders[]`) and `* --cancel / nav:cancel--> IDLE` (carts and orders kept). The 30-minute idle reset applies only to VIEWING_PRODUCT, CHOOSING_VARIANT, CHOOSING_QTY. Seller table: `cancel` in ONBOARDING_NAME or ONBOARDING_PIN pauses onboarding - `seller_state` cleared, persona customer, the `onboarding` shop row and its reserved codes kept so "start shop" resumes; releasing unused codes is WP-06's call.

**Consequences.** Code already matches (a) and (c); (b) needs a small move from direct SQL in `modules/conversation/engine.ts` to a wa API call. Router tests stay the spec's executable form. No naming-contract change.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-38 \| Conversation core clarifications \| Accepted \|` |
| §8.4 | 2678 | Format sentence | grammar in (a) |
| §8.4 | 2689, 2691-2694, 2697 | `ord:`, `pe:`, `sel:`, `nav:` rows | add the ids in (a) |
| §8.2 r3 | 2643 | persona list | add "`ord:view` → seller or customer by relationship to the order" |
| §6.5 / §13.3 r2 | 1505, 5184 | module list / owners | "`wa` writes `inbound_messages`; others update it only through wa's API" |
| §7.4 | 2346, 2375 | diagrams/tables | add the wildcard rows and the idle list in (c); seller onboarding `cancel` |

## Approval

- Approver: lead engineer, with product-conversation-designer
- Recommended answer: approve (a), (b) with wa as single owner, and (c).
- Decision:
- Date:
- Notes:
