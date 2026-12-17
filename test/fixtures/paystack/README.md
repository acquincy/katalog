# Paystack fixtures (WP-05)

Shapes follow Paystack's public API docs for Pay with Transfer (`POST /charge` with `bank_transfer`),
`GET /charge/:reference`, `GET /transaction/verify/:reference`, `GET /transaction`, `POST /refund`,
`GET /bank/resolve`, `POST /subaccount` and the `charge.success` / `refund.*` webhooks.

**They are synthesised from the documentation, not recorded from a live account** (no Paystack test key is
available to the build agents). The canonical example is used throughout: order KT-4821 = ₦35,000 =
`3500000` kobo, reference `KT-4821-1`, Katalog fee `52500`, seller subaccount `ACCT_amakastyles01`, customer
Tunde `2348031234567` (synthetic email per §9.9).

Replace them with redacted recordings once `tools/paystack-spike.ts` has been run against a test key
(it writes redacted request/response pairs to `.data/paystack-spike/`). See GATE: IDEA-WP-05-1.

| File | Used for |
|---|---|
| `charge.bank_transfer.response.json` | `POST /charge` -> PwT account issued |
| `charge.duplicate_reference.response.json` | `POST /charge` retried with the same reference (HTTP 400) |
| `charge.pending.response.json` | `GET /charge/KT-4821-1` -> existing account (duplicate-reference recovery) |
| `verify.success.response.json` | `GET /transaction/verify/KT-4821-1`; tests derive under/over/failed/reversed variants |
| `verify.not_found.response.json` | `GET /transaction/verify/<unknown>` (HTTP 404) |
| `webhook.charge.success.json` | `charge.success` webhook body (signed in tests with the test key) |
| `webhook.refund.processed.json` | `refund.processed` webhook body |
| `webhook.transfer.success.json` | an event Katalog ignores |
| `transaction.list.page1.json`, `transaction.list.page2.json` | `GET /transaction?status=success` pagination |
| `bank.resolve.response.json`, `subaccount.create.response.json`, `refund.create.response.json` | onboarding and refund calls |
