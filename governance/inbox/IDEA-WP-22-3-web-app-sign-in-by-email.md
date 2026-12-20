---
id: IDEA-WP-22-3
title: "Web app sign-in by email and password with email verification"
origin_role: founder
work_package: WP-22
type: scope
spec_refs: "§0.2 PR-3, D-08, D-12, D-19"
status: submitted
verdict:
outcome:
date: 2026-12-20
reviewed_by:
---

# IDEA-WP-22-3 - Web app sign-in by email and password with email verification

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

Founder directive, 2026-12-20, in the founder's words: "build a sign in/sign up page along with email
verification page, they don't necesarrily have to work yet just to show the flow of sign in and log out".

This conflicts with two founder decisions that CLAUDE.md says still hold for the web app:

- **No email**, for sellers or customers (PR-3; D-08, D-12).
- **No login.** The WhatsApp number is the identity; a 4-digit PIN guards sensitive seller actions (D-12, D-19).

The web app also has no access control at all today (IDEA-WP-22-1: "whoever can reach this server can act as
the seller"), so some sign-in is needed before it goes online.

## Proposal

Sellers sign in to the web app with an email address and a password. A new account confirms its email with a
6-digit code before the shop is set up. Customers still never sign in and give no details (IDEA-WP-22-2).

Flow: sign up (email, password) -> verify email (6-digit code) -> set up shop -> dashboard; sign in (email,
password) -> dashboard; Log out in the profile menu -> sign in.

## Impact on spec

- Sections/lines that would change: §0.2 (PR-3, D-08, D-12, D-19 superseded for web-app sellers), §7.2 DDL
  (`sellers` would need an email, a password hash and a verified-at time), §10 security (password storage,
  session cookies, rate limits on sign-in and code entry), §13 (an email provider becomes a dependency).
- Founder decision (§0.2) touched? yes
- Naming contract (§0.9 / §7.2) touched? yes, when it is built for real - new columns on `sellers`.
- Money, message budget (§5.3) or security (§10) touched? security, yes.
- Stage (§4 / §14.3): WP-22.

## Evidence

Founder instruction in session, 2026-12-20 (quoted above).

## What I did meanwhile

Built the screens as a walk-through only, marked `// GATE: IDEA-WP-22-3`:

- `app/(auth)/` - `/sign-in`, `/sign-up`, `/verify-email`, sharing one layout.
- `components/auth/` - the three forms and the 6-box code input.
- `lib/server/session.ts`, `app/actions.ts` - a cookie flag (`katalog_demo_session`) set by
  `startDemoSession` and cleared by `endDemoSession`. Seller screens send a browser without it to `/sign-in`.

Addendum 2026-12-20 (founder: "add the setup guides when i create new account so i can see how it works
afresh"): each sign-up now gets its own empty shop file (`.data/web/accounts/<uuid>/db.json`), so the setup
wizard and checklist run from the start. `.data/web/accounts.json` maps a sha256 of the lower-cased email to
that shop; the address itself is not kept. Signing in with a signed-up email opens its shop; any other email
opens the original shop (`db.json`). Shop links are kept unique across shops, and the public shop link
searches all of them.

What it does not do, on purpose: the password never leaves the browser and is never checked, no email is
sent, any six digits pass as the code, and server actions do not check the cookie. It is not access control.
Each screen says so in a "Preview" note.

Open questions for the founder:

1. Email against the spec's reasoning. The spec chose "no email" because many sellers do not use it day to
   day. The alternative that fits the spec is the seller's WhatsApp number plus a code or PIN, but sending a
   code on WhatsApp needs the verified business account that is still blocked.
2. Which email provider sends the code, and from which address.
3. Password reset (not drawn yet), and whether one account can own more than one shop.

## Recommendation

AMENDMENT (new decision superseding PR-3/D-08/D-12/D-19 for web-app sellers), with trust-security-engineer
review of password and session handling before it is built for real.
