---
id: IDEA-WP-22-20
title: "Owner metrics as the admin front page"
origin_role: founder
work_package: WP-22
type: scope
spec_refs: "§7.2"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-20 - Owner metrics as the admin front page

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Founder, 2026-12-23: the admin is for the owner of the platform, to watch user metrics and see whether the site
is progressing or failing. IDEA-WP-22-18 built an admin that mostly polices what sellers list, and nothing on
the site counted what customers do.

## Proposal

`/admin` opens on "How Katalog is doing", for 7 days, 4 weeks or 12 weeks against the same length before:

- **Main number:** buyers who reached a seller (tapped BUY, Chat or the phone number).
- **Pulse:** shop visitors, new sellers, active sellers (changed or shared their shop).
- **Where people stop:** front page to first buyer for sellers; shop visit to BUY for customers.
- **Signs of failing:** sellers who do not come back in their second week, shops with no visitor and no change for
  2 weeks, problems reported, times something broke.
- **One word for it all:** Growing, Slipping, Mixed, Steady, or Too early to tell. A number only counts as moved
  when the change is bigger than chance would often make it, and only full days are compared.

- **Where shop visitors come from** (founder, 2026-12-23: "Add visitor sources"): visitors and buyers for each app.
  Links from Katalog's share buttons and the QR code carry a mark (`?wa`, `?ig`, `?tt`, `?fb`, `?x`, `?tg`, `?qr`),
  taken off the address once read. The rest is worked out in the browser; only one name from a fixed list is sent.

Counting is by daily totals (table `daily_counts`: day, event, shop, source, hits). The customer's browser remembers what
it already counted that day, so no cookie, id, address or device is sent or kept. Addresses are held in memory for
ten minutes at most, only to stop floods. Signed-in sellers in their own shop, the admin and bots are left out.

## Impact on spec

- Sections/lines that would change: §7.2 gains `daily_counts`.
- Founder decision (§0.2) touched? No. IDEA-WP-22-2 holds: no orders, customer accounts or customer details. What was
  in a cart, and its value, is not recorded.
- Naming contract (§0.9 / §7.2) touched? Yes: one new table and its event names (front, sign_up, share, visit,
  product, cart, buy, reached, error). They are not outbox events.
- Money, message budget (§5.3) or security (§10) touched? No money. `/count` is a public endpoint; its numbers are
  estimates and nothing may be decided or charged by them.
- Stage (§4 / §14.3): web app, WP-22.

## Evidence

None external.

## What I did meanwhile

Built it: `db/migrations/0002_daily_counts.sql`, `db/migrations/0004_visit_sources.sql`, `lib/source.ts`, `lib/count.ts`, `lib/metrics.ts`, `lib/server/counts.ts`,
`lib/server/db/metrics.ts`, `app/count/route.ts`, `instrumentation.ts`, `components/admin/metrics.tsx`,
`components/admin/day-chart.tsx` and `app/admin/(panel)/page.tsx`, marked `GATE: IDEA-WP-22-20`. `/terms` now says
that visits are counted, and which app they came from.

For the founder: whether to count the naira value of carts sent to WhatsApp (left out, because it comes close to
an order record).

## Recommendation

AMENDMENT (adds a table to §7.2), with a trust-and-privacy check of the `/terms` wording before launch.
