---
id: IDEA-WP-22-5
title: "Web app Sticker design, product categories with ready-made sizes, sold-out switch"
origin_role: lead-engineer
work_package: WP-22
type: improvement
spec_refs: "IDEA-WP-22-4"
status: submitted
verdict:
outcome:
date: 2026-12-21
reviewed_by:
---

# IDEA-WP-22-5 - Web app Sticker design, product categories with ready-made sizes, sold-out switch

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

The founder (2026-12-21) reviewed five design directions on the design canvas, chose "Sticker", and shaped
every screen over several rounds, then asked for it to be built into the web app. The app still carried the
IDEA-WP-22-4 look (white and silver, Bricolage Grotesque, soft shadows, green chat buttons, discount tags).
The founder also asked for two product changes in the same review: a product **category** chosen from a list
with ready-made sizes or measures for that category (so the seller does not type sizes into the description),
and a **Sold out** switch when editing a product.

## Proposal

1. **Look.** Ground `#f3f0ff`, ink `#0b0b10`, violet `#5b34d9`, lavender `#cdbfff`; no green anywhere (chat
   and BUY buttons are violet or lavender). Fonts: Unbounded for headings and the Katalog name, Space Grotesk
   for text. Every button is a pill; form fields keep a dark outline; cards carry a hard "sticker" shadow.
   Every shop card has a striped awning over a tone-on-tone checker and a K badge after the shop name. The K
   in the logo tile is larger.
2. **Products** show as one sideways-swiping row of large cards (tall photo, price as a sticker on the photo's
   edge, name, two lines of description) on both the seller home and the customer shop. No discount or "New"
   tags, no crossed-out price, no "You save".
3. **Customer shop**: the shop card shows location and phone number with icons, a "Chat" and a "Share" pill;
   no product count and no "Orders on WhatsApp" line. Search says "Search"; category chips filter the row,
   "All (n)" first. The cart icon is a trolley. The notes explaining WhatsApp are removed from the product page
   and the cart. Footer reads "Made with Katalog".
4. **Product form**: Category is a dropdown of eight presets (`lib/categories.ts`): Clothing, Shoes, Fabric,
   Hair and wigs, Beauty and perfume, Food and drinks, Phones and gadgets, Other. Each preset offers ready-made
   options (sizes, EU shoe sizes, yards, inches, volume, weight, storage); the seller taps the ones they stock
   and can add their own. A **Sold out** switch appears when editing.
5. **Seller home**: Products / Share pills and an "Add" pill; the Share tab is one QR card with icon-only
   buttons; the shop-sections row is no longer shown; "Katalog on your phone" moves to Shop settings.
6. **Sign-in screens**: checker band with large tone-on-tone social-app coins; the "Preview" notes are removed
   (the screens are still a walk-through only, IDEA-WP-22-3).

7. **Founder changes, 2026-12-23**: "Other" calls its list **Options** ("Red, or Pack of 6") instead of Sizes, and
   the "Add your own" example follows the category. The "In stock" line is gone from the product page; "Sold out"
   still shows.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only. Supersedes the look and fonts described
  in IDEA-WP-22-4 points 1 and 8, and its was-price display (point 3).
- Founder decision (§0.2) touched? no - still catalogue and sharing only (IDEA-WP-22-2): no checkout, orders,
  payments or customer details. The cart stays in the customer's browser; BUY opens the seller's WhatsApp chat.
- Naming contract (§0.9 / §7.2) touched? no - no table, column or code is renamed. Chosen sizes are stored as
  the product's existing `variants` (codes `V1`, `V2`...); `category` stays the free-text product field from
  IDEA-WP-22-4, now filled from a preset list.
- Money, message budget (§5.3) or security (§10) touched? no - prices stay integer kobo. `compare_at_kobo` is
  kept in the data but no longer shown.
- Stage (§4 / §14.3): web app (WP-22).

## Evidence

Founder instructions in the design review of 2026-12-21 (design canvas "Sticker" screens: Home, Share,
Username, Settings, Shop, Product, Cart, Sign in, Sign up, Verify, Welcome, Add, Edit).

## What I did meanwhile

Built it as described, marked `// GATE: IDEA-WP-22-5` in `components/seller/product-form.tsx`,
`app/actions.ts` (`saveProduct`), `components/store/product-card.tsx`, `shop-browser.tsx`, `gallery.tsx`,
`cart-view.tsx`, `store-header.tsx`, `app/s/[slug]/page.tsx`, `app/s/[slug]/p/[code]/page.tsx` and
`app/(seller)/settings/page.tsx`. Choices taken on the conforming side:

- Sizes reuse `variants`; each new one has no price of its own (`price_kobo: null`, so it sells at the
  product's price) and no stock count. An existing variant with the same name is kept untouched.
- Sold out sets `stock` to 0 on the product and its variants; switching it off sets them back to "not counted"
  (`null`). No new column.
- The shop-sections data (`shops.sections`) is left in place; only its row on the seller home is hidden.

Open question for the founder: for yards, weight, volume and storage, should each option carry its own price?
Today every option sells at the product's one price.

## Recommendation

AMENDMENT (web app design and product-form scope), founder approval. Fold into the pending rewrite of
KATALOG.md and CLAUDE.md with IDEA-WP-22-1 to 22-4.
