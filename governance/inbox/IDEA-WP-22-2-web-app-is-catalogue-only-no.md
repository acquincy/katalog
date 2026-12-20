---
id: IDEA-WP-22-2
title: "Web app is catalogue only: no orders, cart hands off to seller DM"
origin_role: founder
work_package: WP-22
type: scope
spec_refs: "§0.2, §7.3, §9"
status: submitted
verdict:
outcome:
date: 2026-12-19
reviewed_by:
---

# IDEA-WP-22-2 - Web app is catalogue only: no orders, cart hands off to seller DM

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Founder directive, 2026-12-19, in the founder's words: "there is no need for orders as the customer using the
vendors link will be connected to the sellers dm at once displaying a link to the cart and all items they have
selected, no customer details will be taken on the app, all it does is give the sellers a way to display their
products and share them on social media and have potential customers view their catalogue on the app".

The web app built under IDEA-WP-22-1 had a checkout form (name, phone, address), stored orders and an order
state machine. The spec's whole order loop (§7.3 state machine, §9 payments, D-16 seller confirms before
payment, D-17 per-order account) assumes Katalog records orders. The directive removes that from the web app.

## Proposal

The web app is a catalogue and a sharing tool only.

- The customer browses the shop link and adds items to a cart kept in their own browser.
- One button opens the seller's WhatsApp chat (wa.me click-to-chat on the shop's number) with a prefilled
  message: the items, the total, and a link to the cart.
- The cart link (`/s/<slug>/cart?items=p1-v2x2.p3x1`) carries product codes, option codes and quantities only.
  Whoever opens it sees those items read-only at today's prices.
- Katalog stores no orders and no customer details. Payment and delivery are agreed in the chat.

## Impact on spec

- Sections/lines that would change: §0.2 (D-16, D-17, PR-8 no longer apply to the web app: there is no payment
  in it), §7.2 DDL (`orders`, `order_items`, `customers`, `carts`, `payments`, `virtual_accounts`, `payouts`
  unused by the web app), §7.3-§7.4 state machines, §9 in full, §14.8 pricing and fee (no transaction to charge on).
- Founder decision (§0.2) touched? yes
- Naming contract (§0.9 / §7.2) touched? no names changed; order tables and order codes (KT-4821) are unused.
- Money, message budget (§5.3) or security (§10) touched? yes - no money moves through Katalog; no customer
  personal data is collected, which shrinks the NDPA data map to seller data only.
- Stage (§4 / §14.3): WP-22.

## Evidence

Founder instruction in session, 2026-12-19 (quoted above).

## What I did meanwhile

Marked `// GATE: IDEA-WP-22-1, IDEA-WP-22-2` at the top of `app/actions.ts`.

- Removed: the order pages (seller and customer), `placeOrder` / `advanceOrder`, the order state machine and its
  tests, the checkout form, the sample order, the Orders tab and the dashboard's order figures.
- Added: `lib/cart-link.ts` (encode/decode the cart link, build the WhatsApp message; unit-tested), a cart page
  with one "Send on WhatsApp" button, and a read-only view for a shared cart link.
- Stock is no longer decremented by the app (it used to drop on confirm). The seller edits stock by hand.
- An existing `.data/web/db.json` may still hold an `orders` array from before. The app no longer reads it.

Open questions for the founder:

1. The hand-off is WhatsApp only, because the shop's WhatsApp number is the only contact Katalog holds.
   Instagram or other DMs would need the seller's handle and cannot be prefilled with a message.
2. With no transactions, §14.8 (pricing and fee) has nothing to charge on. How Katalog earns is undecided.

## Recommendation

AMENDMENT, bundled with the IDEA-WP-22-1 amendment: KATALOG.md is rewritten for a catalogue-and-share product.
