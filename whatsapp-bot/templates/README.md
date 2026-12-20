# templates/ - message_templates source of truth (KATALOG.md §8.7, §13.3)

One YAML file per WhatsApp template. CI will sync these to Meta (WP-16, §13.8); the outbound sender
(`modules/notify`) loads them to know which templates exist, their category, and how many body variables
and quick-reply buttons each one takes, so a send with the wrong number of parameters fails before it
reaches Meta.

Fields: `name` (`^[a-z0-9_]{1,512}$`), `category` (UTILITY | MARKETING | AUTHENTICATION - what we request;
Meta may approve a different one, F8, stored in `message_templates.category_approved`), `language`,
`stage` (1 or 2), `intents` (the `outbound_messages.intent` values this template is the window-closed
fallback for, §8.5 "Template?" column), `header` (`IMAGE` or none), `body` with `{{1}}..{{n}}`,
`example` (one value per variable - Meta requires examples), `buttons` (quick replies; their payloads are
set at send time to §8.4 ids).

Rules checked by `modules/notify/templates.test.ts` (§8.7): no promotional words in UTILITY bodies;
variables never start or end the body (AUTHENTICATION uses Meta's fixed format and is exempt);
variables numbered 1..n without gaps; quick-reply text <= 25 chars.
