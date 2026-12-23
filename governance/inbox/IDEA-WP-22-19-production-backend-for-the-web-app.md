---
id: IDEA-WP-22-19
title: "Production backend for the web app: Postgres, R2, Resend, real sign-in and feedback"
origin_role: founder
work_package: WP-22
type: scope
spec_refs: "IDEA-WP-22-1, IDEA-WP-22-3, IDEA-WP-22-18, §7.2, §10"
status: submitted
verdict:
outcome:
date: 2026-12-23
reviewed_by:
---

# IDEA-WP-22-19 - Production backend for the web app: Postgres, R2, Resend, real sign-in and feedback

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Founder directive, 2026-12-23: the domain is bought (Hostinger) and it is time to set up the backend. In the
founder's words: "we're hosting on vercel and using cloudfare buckets for the images", "create a business email
with resend and we'll use it for the verification emails and any [type] of official emails for the website",
"create a feedback loop where users can share their observations".

Until now shops, accounts, moderation and the activity log were files on one computer, which Vercel does not
keep, and sign-in was a walk-through that checked nothing (IDEA-WP-22-3).

## Proposal

- **Postgres** for everything but photos. The founder named no database; Neon is proposed because Vercel offers
  it inside the project and it is plain Postgres, so it can be moved. Locally the same SQL runs in PGlite.
- **Photos** in a private Supabase Storage bucket, read only through `/media/<name>`, so a photo that was taken
  down cannot be opened at the bucket's own address.
- **Resend** sends every email from one business address.
- **Real sign-in**: email and password (scrypt), a 6-digit emailed code, a reset for a forgotten password,
  random session tokens of which only the sha256 is kept, and limits on tries.
- **Feedback**: `/feedback` for anyone; the founder is emailed; `/admin/feedback` sets a status and a reply;
  a signed-in seller is emailed the reply and sees it on the page.

## Impact on spec

- Sections/lines that would change: §7.2 DDL, §10 (sign-in, sessions, limits), §13 (hosting and email provider).
- Founder decision (§0.2) touched? yes - "no email" and "no login" for web-app sellers, already in IDEA-WP-22-3.
- Naming contract (§0.9 / §7.2) touched? yes. Used as they are: `shops`, `sellers`, `products`, `variants`,
  `product_images`, `audit_log`, and the columns `short_code`, `next_product_seq`, `base_price_kobo`, `label`,
  `storage_key`, `position`. New, with no name in the contract: `seller_sessions`, `email_codes`, `rate_limits`,
  `shop_slugs`, `moderation_decisions`, `admin_sessions`, `feedback`, `schema_migrations`.
  Different from §7.2: a shop belongs to a seller (`shops.seller_id`), not the other way round, because an account
  exists before its shop; `sellers` holds an email and password hash and no `wa_id` or PIN; `short_code` is not
  unique (the web app never looks a shop up by it); `audit_log` keeps its words in `details`.
- Money, message budget (§5.3) or security (§10) touched? security, yes. Money stays integer kobo in `bigint`.
- Stage (§4 / §14.3): WP-22.

## Evidence

Read 2026-12-23: vercel.com/docs/functions/limitations (4.5 MB request limit), neon.com/docs/guides/vercel-connection-methods
(a TCP pool with `attachDatabasePool`), developers.cloudflare.com/r2/buckets/public-buckets (a custom domain must
be a zone in the same account), resend.com/docs/knowledge-base/account-quotas-and-limits (free: 100 emails a day).

## What I did meanwhile

Built as proposed and marked `// GATE: IDEA-WP-22-19`. Schema: `db/migrations/`. Code: `lib/server/db/`,
`lib/server/accounts.ts`, `lib/server/seller-session.ts`, `lib/server/email/`, `lib/server/media-storage.ts`,
`lib/server/feedback-store.ts`, `app/feedback/`, `app/admin/(panel)/feedback/`. Setup steps: `docs/GO-LIVE.md`.

An independent security review (2026-12-23) found one high, four medium and four low problems. All nine are fixed, with
tests: a longest description and a faster link check; limits that stop at the caller's own first; an 8-character
code for password resets; a robot check (Cloudflare Turnstile, new) before a code is emailed; `/media` serves only
photos in use, with a daily limit on uploads; no database rows in logs; saved pages cleared on log out; fewer shop
fields sent to customers; old counters cleared. The reviewer has not looked at the fixes.

Feedback from someone who is not signed in is kept without a name or address (IDEA-WP-22-2: customers give no
details), so only signed-in sellers can be answered.

Decided by the founder, 2026-12-23: the domain is `mykatalog.store`; the data of sellers who leave is kept; Neon is the
database; photos are in Supabase Storage, not Cloudflare R2, which asks for a card.

Open for the founder:

1. Cloudflare Turnstile as the robot check.
2. What to do when a seller asks for their data to be erased. NDPA 2023 gives people a right to ask, and a seller
   cannot close their own account.
3. The privacy wording on `/terms` names what is kept; it has still not been read by a lawyer.

## Recommendation

AMENDMENT, together with IDEA-WP-22-1 and IDEA-WP-22-3, before the site is opened to sellers.
