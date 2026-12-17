---
id: AMD-D-31
decision_id: D-31
from_idea: IDEA-WP-03-3, IDEA-WP-03-5, IDEA-WP-04-2
title: "Week-1 copy and template corrections"
status: approved
approver: founder
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on: 2026-12-17
applied_in_version: "1.1"
---

# D-31. Week-1 copy and template corrections

**Context.** Three week-1 ideas found copy that cannot ship as written. §8.4-§8.7 own copy and templates (§0.6 l.105); the product-conversation-designer proposes the exact words and the founder approves copy customers will see.
- C1: the checkout Flow CTA "Fill delivery details" (§8.5 l.2720, also §7.4 l.2355 and §8.9 l.2913) is 21 characters; Meta is believed to cap `flow_cta` at 20, and §5.1 F15 (l.1301) has no Flow CTA limit.
- C2: §8.7 l.2871 says "Variables never start or end the body", yet four bodies start with `{{1}}` (l.2880, l.2883, l.2886, l.2888). Two more end with `{{4}}.` (`seller_order_paid` l.2878, `customer_payment_received` l.2881).
- C3: the hello flow needs copy keys that §8.5 lacks, and the own-shop preview text (§8.2 l.2656, 85 characters) is too long for a footer (≤ 60, F9 l.1295).

**Decision.**
- **C1.** The CTA becomes **"Add delivery details"** (20 characters) everywhere; it matches the body "Almost done! Add your delivery details." F15 gains "Flow message CTA (`flow_cta`) up to 20 characters" marked `> ⚠️ Verify` until a dated Meta source is recorded.
- **C2.** The four bodies start with fixed, non-promotional words (keep UTILITY wording strictly transactional, F8):
  - `customer_order_confirmed`: "Order update: {{1}} confirmed your order {{2}}. Pay ₦{{3}} by bank transfer to {{4}}, account {{5}} ({{6}}). This account is only for this order and expires at {{7}}. Payment is confirmed automatically."
  - `customer_order_declined`: "Order update: {{1}} could not fulfil your order {{2}}. Reason: {{3}}. You were not charged."
  - `customer_order_delivered`: "Order update: {{1}} marked your order {{2}} as delivered. Did you receive it?"
  - `customer_back_in_stock` (MARKETING, Stage 2): "Good news: {{1}} is back in stock at {{2}} 🎉"
  - For the two bodies ending `{{4}}.`: keep as is if Meta accepts a trailing full stop; otherwise use "... Please deliver to {{4}} as agreed." and "... {{3}} will deliver to {{4}} soon." (⚠️ Verify, bundled with IDEA-WP-03-1).
- **C3.** Add these §8.5 keys with the texts now in `copy/en-NG.ts` (the product-conversation-designer may reword within the limits): `c.welcome`, `c.which_shop`, `c.shop_paused`, `c.opted_out_notice`, `c.stop_confirm`, `c.product_card.preview`, `c.variant_summary.sizes`, `c.variant_summary.one`, `c.stock_hint.in_stock`, `c.stock_hint.low`, `c.stock_hint.sold_out`, `s.persona_ask`, `common.coming_soon`, `common.stale_tap`, buttons `btn.manage_shop`, `btn.shop_as_customer`, `btn.my_orders`, `btn.help`. First contact without a token is a reply-button message [Menu] [My orders] [Help]; `c.menu` stays a LIST once a shop context exists. The own-shop preview line moves from the footer into the body (`c.product_card.preview`).

**Consequences.**
- Templates (WP-16, week 4) are submitted with the new wording; the `KNOWN_RULE_EXCEPTIONS` allowlist in `modules/notify/templates.test.ts` is emptied.
- Copy tests already enforce `COPY_LIMITS.flowCta = 20`.
- Message budget (§5.3): unchanged. Template category risk: lower (no variable-first bodies; no promotional words in UTILITY).
- Pidgin strings for the C3 keys follow in the language work; Pidgin never goes into templates (§8.10).

**Status.** Accepted (founder, 2026-12-17). Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §2 summary table | 522-548 | - | `\| D-31 \| Week-1 copy and template corrections \| Accepted \|` |
| §5.1 F15 | 1301 | Flows row | add "Flow message CTA up to 20 characters. > ⚠️ Verify: `flow_cta` limit in the current Flows send reference." |
| §8.5 | 2720 | CTA "Fill delivery details" | CTA "Add delivery details" |
| §7.4 | 2355 | "Tap *Fill delivery details* to finish 👆" | "Tap *Add delivery details* to finish 👆" |
| §8.9 | 2913 | "[Fill delivery details]" | "[Add delivery details]" |
| §8.7 | 2880, 2883, 2886, 2888 | bodies starting `{{1}}` | bodies in C2 |
| §8.5 | copy table | - | rows for the C3 keys |
| §8.2 | 2656 | "...with the footer '👀 Preview: ...'" | "...with the body line `c.product_card.preview` ('👀 Preview: ...')" |
| §8.1 | 2618 | "reply with the menu and 'Which shop...'" | "reply with `c.welcome` (buttons [Menu] [My orders] [Help]) and `c.which_shop`" |

## Approval

- Approver: founder (copy wording proposed by the product-conversation-designer)
- Recommended answer: approve C1, C2 and C3 as drafted.
- Decision: APPROVED by the founder as drafted (recommended answer accepted).
- Date: 2026-12-17
- Notes:
