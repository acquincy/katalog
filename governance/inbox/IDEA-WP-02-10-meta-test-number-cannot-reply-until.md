---
id: IDEA-WP-02-10
title: "Meta test number cannot reply until the business is verified"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: risk
spec_refs: "§13.4 step 2, §5.1"
status: submitted
verdict:
outcome:
date: 2026-12-17
reviewed_by:
---

# IDEA-WP-02-10 - Meta test number cannot reply until the business is verified

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§13.4 expects a real phone to work through Meta's test number "within half a day", and §14 treats Meta Business Verification as something that lifts limits. For our portfolio it is a hard blocker:

- Business Support Home shows the new test account as "Account Restricted", duration permanent: it cannot start conversations, cannot respond to messages and cannot have numbers added.
- The only remedy Meta shows is to verify the business.
- Replies inside the 24-hour window fail with 131031.

So the week-1 "hello on a real phone" demo, the remaining real fixtures and staging smoke all wait for founder task FT-02.

## Proposal

Record in §13.4 step 2 that the test number may be unable to reply until the portfolio is verified, and how to check (`GET /<id>?fields=health_status`, then Business Support Home). Move FT-02 ahead of every task that needs a real phone.

## Impact on spec

- Sections/lines that would change: §13.4 step 2 (answers part of its test-number ⚠️), §14.2 verification row
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? no
- Stage (§4 / §14.3): 1

## Evidence

Meta test number and portfolio, 2026-12-17:

- Inbound "hi" arrived, was signed, parsed and routed. The welcome reply was accepted by Graph, then failed with 131031.
- This worked while the app was still in development mode (not published).
- `health_status`: account BLOCKED with 141006 (payment method; text says it blocks business-initiated conversations); business BLOCKED with 141010 (not verified) and 131000 (profile incomplete: legal name, country, website).
- The public docs pages for error codes, health status and get-started do not say that test numbers need verification. It is not confirmed that every new portfolio gets this restriction.

## What I did meanwhile

No code change. Development continues on the simulator.

## Recommendation

AMENDMENT (technical only) for §13.4, and raise FT-02 to the top of the founder list.
