# Meta webhook fixtures (WP-02)

Full `POST /webhooks/whatsapp` bodies, one per payload type we accept (KATALOG.md §13.7.2). Contract tests
(`test/contract/wa-webhook.contract.test.ts`) sign each body with the test app secret, post it through the
real ingress and assert: signature verdict, parsed type, stored row, enqueued job.

**Provenance: synthesised, except the `recorded-*` files.** The others were written from Meta's published webhook shapes with
the §0.5 personas (Amaka Styles `2348030000001`, Tunde `2348031234567`, test number id `100000000000001`).
§13.7.2 requires *real recorded* payloads from the dev test number. Replace each file with a scrubbed
recording when the dev number exists, keep the file name, and keep the test green. The BSUID field names
(`from_user_id`, `recipient_user_id`, `contacts[].user_id`) are the least certain part. See IDEA-WP-02-5.

| File | What it pins |
|---|---|
| `text-deeplink.json` | status deep-link text `[AMK-P12.7Q]`, contact profile name, BSUID |
| `interactive-button-reply.json` | `button_reply` id `var:AMK-P12:V2`, context wamid |
| `interactive-list-reply.json` | `list_reply` with description |
| `image-caption.json` | seller photo + caption (media id, mime, sha256) |
| `order-native-cart.json` | native cart (F13, Stage 2): retailer ids + quantities; `item_price` is ignored |
| `interactive-nfm-reply-checkout.json` | Flow completion `chk:KT-4821` |
| `interactive-nfm-reply-pin.json` | Flow completion `pin:set` - PIN fields must be redacted before storage (§10.3) |
| `button-template-quick-reply.json` | template quick reply `ord:confirm:KT-4821` |
| `text-referral-ctwa.json` | Click-to-WhatsApp referral (F7) |
| `text-username-bsuid-only.json` | username user: no `from`, BSUID only (F28) |
| `unsupported-message.json` | `type: unsupported` with message-level error 131051 |
| `malformed-interactive.json` | known type, broken shape -> parked with `parse_error`, not enqueued |
| `statuses-sent-delivered-read.json` | three statuses with `pricing` (R5) |
| `status-failed.json` | `failed` with error 131047 |
| `recorded-text-hi.json` | **recorded** 2026-12-17 from the Meta test number, scrubbed: plain text; confirms `messages[].from_user_id` and `contacts[].user_id` (`NG.` + digits) |
| `recorded-status-failed-account-locked.json` | **recorded** 2026-12-17, scrubbed: `failed` with 131031 about 2 s after Graph accepted the send; no `recipient_user_id`, `pricing` or `conversation` |
| `duplicate-delivery.json` | the same message twice in one batch (and the test posts it twice) |
| `field-template-category-update.json` | non-message field (F8) -> parked, answered 200 |
| `bad-signature.json` | `{ headers, body }`: wrong HMAC -> 401, nothing stored |
