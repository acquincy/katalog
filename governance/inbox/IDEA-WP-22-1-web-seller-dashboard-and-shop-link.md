---
id: IDEA-WP-22-1
title: "Web seller dashboard and shop link become the main product"
origin_role: founder
work_package: WP-22
type: scope
spec_refs: "§0.2 D-04 D-07 D-09 D-10 D-11 D-12 D-17, §13.6"
status: submitted
verdict:
outcome:
date: 2026-12-19
reviewed_by:
---

# IDEA-WP-22-1 - Web seller dashboard and shop link become the main product

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

On 2026-12-19 the founder directed, in the working session, that the product pivots:

> "using shadcn ui let's cook the ui for this project, the seller is the main user, they should have a
> dashboard where they can easily add projects and set prices, then have a shareable link for their customers
> and also to post products across their social plaforms, make everything within reach and make it a mobile
> first platform, use nextjs for this project, whatever has been out already should be placed aside and this
> should be made main project"

This contradicts founder decisions that KATALOG.md §0.2 and CLAUDE.md §2 currently fix:

- **D-10 "Everything happens on WhatsApp"** - the seller now works in a web dashboard; the customer orders on a web page.
- **D-04 / D-07 / D-09 "Web storefront ... are history. Do not re-propose them."** - the shareable shop link *is* a web storefront. (Email confirmation and remembered-browser login are NOT revived.)
- **D-06 via D-16 "Pictures and quantities go to the seller with no links"** - the seller now sees orders in the dashboard, not as an ORDER CARD image in chat.
- **D-15 "Status deep links land the customer in the bot"** - product links now land on a product web page.
- **D-12 / D-19 "No login; the WhatsApp number is the identity; 4-digit PIN"** - a web dashboard needs some way to know who the seller is. Nothing is built yet (see Risks).

Only the founder can change these (§0.7). The founder gave the instruction directly, so the work was done; this
file is the record and the request for the formal decision-log entry.

## Proposal

1. Record a founder decision (next free number, D-41) that **the web app is the main product**: a mobile-first
   seller dashboard (products, prices, stock, orders, share) plus a public shop link per seller (`/s/<slug>`,
   product pages `/s/<slug>/p/<code>`), with one-tap sharing to WhatsApp, Instagram, Facebook, X and Telegram.
2. WhatsApp stays as a **channel**, not the whole product: share-to-WhatsApp/Status, "chat with seller" and
   "message customer" buttons (plain `wa.me` links - no unofficial libraries, so D-11 is untouched).
3. The WhatsApp bot code is **set aside, not deleted**: it now lives in `whatsapp-bot/` with its own
   `package.json`, tests and CI file. KATALOG.md stays the spec for that code.
4. Decisions that carry over unchanged to the web app: seller confirms before the customer pays (D-16/D-17);
   paid is confirmed by the provider, never by a screenshot (D-17); Katalog never holds funds (PR-8); no email (PR-3);
   official WhatsApp APIs only (D-11); money in integer kobo; phones E.164 without the plus; the naming contract
   (order states, codes `P12` / `V1` / `KT-4821`, table names).
5. A new work package **WP-22 "Web seller app"** is added to the backlog (WP-21 is already the simulator).

## Impact on spec

- Sections/lines that would change: §0.2 founder decisions (D-04, D-06, D-07, D-09, D-10, D-15 superseded or
  narrowed; D-12/D-19 need a web answer), §1-§3 product description and journeys, §6 runtime, §13 tooling
  (Next.js 16, React 19, Tailwind 4, shadcn/ui on Base UI), §14.3 backlog. CLAUDE.md §1-§7 describe the old
  layout and need rewriting once this is approved (a short notice was added at the top meanwhile).
- Founder decision (§0.2) touched? **yes** - see Problem.
- Naming contract (§0.9 / §7.2) touched? **no** - the web app uses the same names.
- Money, message budget (§5.3) or security (§10) touched? **yes** - security: the dashboard has no sign-in yet.
  Money: no payment provider is wired to the web app; nothing moves money.
- Stage (§4 / §14.3): new WP-22; exploration stage (no launch, per the founder on 2026-12-19).

## Evidence

- The founder's instruction, quoted above (session of 2026-12-19).
- Built and checked the same day: `pnpm test` (16 passing), `pnpm typecheck`, `pnpm lint`, `pnpm build` all clean;
  the seller and customer journeys were walked through in a 375x812 viewport.

## What I did meanwhile

- Moved the WhatsApp bot (apps, modules, db, copy, flows, templates, test, infra, tools except `gate.mjs`,
  configs, CI) into `whatsapp-bot/`. Governance (KATALOG.md, CLAUDE.md, `governance/`, `docs/`, `tools/gate.mjs`) stayed at the root.
- Built the Next.js app at the root: `app/`, `components/`, `lib/`. `// GATE: IDEA-WP-22-1` is referenced at the top of `app/actions.ts`.
- Kept to the rules that still apply: integer kobo (`lib/money.ts`, tested), E.164-without-plus phones normalised in
  one place (`lib/phone.ts`, tested), the order state machine as a pure function (`lib/orders.ts`, tested),
  server-side pricing and an idempotency key on checkout (`placeOrder` in `app/actions.ts`), UUIDv7 ids, UTC timestamps
  shown in Africa/Lagos.
- **Known deviations, deliberately not hidden:**
  1. **No sign-in.** Anyone who can reach the server can use the seller dashboard. Fine on the founder's own machine; a blocker before any public deployment. Needs a founder decision (WhatsApp OTP? PIN? magic link is email, which PR-3 rules out).
  2. **Storage is a JSON file** (`.data/web/db.json`, photos in `.data/web/uploads/`), one shop per running app. It is behind `lib/server/store.ts` so the Postgres tables in `whatsapp-bot/db` can replace it. No RLS, no outbox events, no inventory reservations with TTL.
  3. **No payments.** After the seller confirms, the order waits in `awaiting_payment`; the only way to move it on is a button labelled "Demo: bank confirms payment". D-17 is respected in wording and design, not yet in code.
  4. **CLAUDE.md rule 12 (all copy in `/copy` with WhatsApp length tests)** is not applied to web screens; strings are inline in components. The WhatsApp length limits do not apply to a web page.
  5. Stock comes off when the seller confirms, with no reservation in between.

## Recommendation

Verdict AMENDMENT (founder). Draft D-41 from this file; on approval, rewrite KATALOG.md §0.2 and CLAUDE.md for the
web-first product, add WP-22 to the backlog, and open separate ideas for (a) seller sign-in on the web and
(b) wiring the payments module to web orders.

## Addendum, 2026-12-19 (design pass)

The founder asked for a catalogue-specific look. No product, money or policy rule changed. Two fields were
added to the web app's shop record, both optional and outside the §7.2 DDL, to be reconciled when the
amendment is drafted: `cover` (one of six cover colours the seller picks at setup; tints the customer-facing
shop) and `shared_at` (set the first time the seller shares anything; drives the setup checklist).

## Addendum 2026-12-20 - profile photo replaces cover colours

Founder, in session: "page three of the setup should be asking the users to set a profile picture for their
customers see, remove the pick your color thing entirely from the project".

- Removed: the six cover colours, the colour picker (setup and settings), `lib/covers.ts` and the per-shop
  theme. Every shop's cover is now Katalog indigo. Older shop data may still carry an inert `cover` key.
- Added: `shops.logo` (optional file name under uploads), picked on setup page 3 or in Settings, shrunk in the
  browser to 640 px. It shows on the shop cover, the store bar and the seller's profile button; without one,
  the shop's initials show.
- Naming contract: `logo` is a new column on `shops` when this reaches §7.2 DDL.
