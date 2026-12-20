---
id: IDEA-WP-02-9
title: "wamid in logs contains the customer phone in base64"
origin_role: whatsapp-platform-engineer
work_package: WP-02
type: risk
spec_refs: "§13.6 rule 13, §10.8"
status: submitted
verdict:
outcome:
date: 2026-12-17
reviewed_by:
---

# IDEA-WP-02-9 - wamid in logs contains the customer phone in base64

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

§13.6 rule 13 requires masked phones in logs. Real wamids are base64, and decoding one gives the customer's full phone number in plain digits. Both inbound and outbound wamids from the test number showed this. Our logs print full wamids (`wa.inbound.received`, `conversation.routed`, `notify.queued` through its idempotency key, `notify.sent`), so anyone with the logs can recover phones. The phone mask does not see them.

## Proposal

Log a short keyed hash of the wamid (for example with `ID_HASH_KEY`) or only its last characters, and keep the full wamid in the database for support lookups. Apply it centrally in `modules/platform/logger.ts`.

## Impact on spec

- Sections/lines that would change: §13.6 rule 13: add wamids to what must be masked
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? security: yes, personal data in logs (§10.8, NDPA)
- Stage (§4 / §14.3): 1

## Evidence

Meta test number, 2026-12-17: decoding the recorded wamids produced the sender's full number. The values are not copied here, because they contain it.

## What I did meanwhile

Nothing changed in the logger: it affects every log line and the trace workflow. The recorded fixtures use made-up wamids.

## Recommendation

AMENDMENT (technical only), reviewed by trust-security-engineer. Fix before any log leaves a developer machine.
