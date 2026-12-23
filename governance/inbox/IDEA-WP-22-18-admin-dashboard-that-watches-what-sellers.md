---
id: IDEA-WP-22-18
title: "Admin dashboard that watches what sellers put on the site"
origin_role: founder
work_package: WP-22
type: scope
spec_refs: "IDEA-WP-22-1, IDEA-WP-22-2, IDEA-WP-22-3, §10, §13.6 rules 9 and 13"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-18 - Admin dashboard that watches what sellers put on the site

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Sellers can put anything on the site and nobody at Katalog would know. There was no record of who changed what, no way to
hide a shop that breaks `/terms` ("We can hide or close a shop that breaks these terms"), and no place to look at it all.

## Proposal

1. **Admin area at `/admin`:** Overview, Review, Shops, Products, Activity. One admin password, no accounts or roles yet.
2. **Activity log (`audit_log`).** Every seller write goes through `mutate()` in `lib/server/store.ts`, which compares the
   shop before and after and adds a line for each difference: old and new price, words, photos, hidden, deleted. The line is
   written before the change, so a change that cannot be recorded is not made. Phones are masked; emails are never in it.
   What the admin does is in the same log.
3. **Content checks (`lib/content-check.ts`).** Words (weapons, drugs, fakes, stolen goods, fraud, adult, wildlife, medicine,
   rude), links, other phone or account numbers, odd prices, a shop using Katalog's name, two shops with one name or number.
   A flag only puts the item in the Review list. Nothing is hidden without a person.
4. **Decisions.** Looks fine (stays quiet until the words or photos change), Take down (with a reason the seller sees on
   their dashboard), Put back. A take-down hides the shop or product and its photos from customers and deletes nothing. If the
   seller edits something that was taken down, it returns to Review.

## Impact on spec

- Sections/lines that would change: none in KATALOG.md; web app only.
- Founder decision (§0.2) touched? "No login" (D-12, D-19) is for sellers; this is a password for Katalog's own staff.
- Naming contract (§0.9 / §7.2) touched? No renames. `audit_log`, `product.created` and `product.updated` are used as named;
  the other log actions (`shop.updated`, `product.taken_down` ...) are new and stay inside `audit_log`, not the outbox.
- Money, message budget (§5.3) or security (§10) touched? Security: a real sign-in (scrypt hash in `.env.local`, 12-hour
  session, 8 wrong tries per 15 minutes, httpOnly SameSite=Strict cookie). Wants a review by trust-security-engineer
  before the site goes online.
- Stage (§4 / §14.3): web app

## Evidence

Founder, 2026-12-23: "build an admin system for the katalog store, create monitoring systems to check what goes on the
website and it can be tracked on the admin dashboard".

## What I did meanwhile

Built it, marked `GATE: IDEA-WP-22-18`: `app/admin/`, `components/admin/`, `lib/audit.ts`, `lib/content-check.ts`,
`lib/moderation.ts`, `lib/server/` (`admin-auth.ts`, `admin.ts`, `audit-log.ts`, `moderation-store.ts`, `password.ts`),
`tools/admin-password.mjs`, `components/seller/taken-down.tsx`.

Known limits:

- **Sellers' sign-in is still a walk-through (IDEA-WP-22-3).** The log says which shop changed, not which person did it.
- **Photos are not checked by the computer.** The admin sees every photo on the Products screen.
- The log is read whole each time and never trimmed. Fine for a few shops; it moves to Postgres with the rest.

For the founder to decide:

- Whether to count shop visits and WhatsApp taps. Not built: it records what customers do, and the app keeps nothing about
  customers today (IDEA-WP-22-2, `/terms`).
- The list of words and goods that get flagged, alcohol and medicine above all.
- How long the log is kept. `/terms` now says that changes are recorded.

## Recommendation

AMENDMENT (adds a staff area and a take-down power), with a security review before launch.
