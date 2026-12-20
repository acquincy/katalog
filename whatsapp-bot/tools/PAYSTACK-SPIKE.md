# Paystack split spike - 10 minutes, test mode only

**The question (KATALOG.md §0.4 step 2, §9.2 ⚠️ Verify (3)):** when Katalog asks Paystack for a Pay-with-Transfer
account for an order, can we attach the seller's **subaccount**, Katalog's flat **transaction_charge** and
**bearer = subaccount**, so the customer's money splits at source and Katalog never holds it? The whole money
design rests on a "yes".

The script only uses Paystack **test mode**. It refuses a live key. No real money moves.

## What you need

- A Paystack account (test mode is available before CAC approval).
- Node 24 + pnpm, and this repo installed (`pnpm install`).
- 10 minutes.

## Steps

1. **Get the test secret key.** Paystack dashboard → toggle **Test mode** (top right) → **Settings → API Keys &
   Webhooks** → copy the **Test Secret Key** (`sk_test_...`).
2. **Put it in `.env.local`** in the repo root (this file is git-ignored; never paste the key anywhere else):

   ```text
   PAYSTACK_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxx
   ```

3. **Create a test seller subaccount** (stands in for Amaka Styles). Either in the dashboard (**Subaccounts → New**,
   any test bank) and add `PAYSTACK_TEST_SUBACCOUNT=ACCT_...` to `.env.local`, or let the script do it:

   ```bash
   pnpm tools:paystack-spike --create-subaccount --bank-code 057 --account-number 0000000000
   ```

   If Paystack rejects the test bank details, use the test bank/account its docs list for test mode, or create the
   subaccount in the dashboard.

4. **Run the spike:**

   ```bash
   pnpm tools:paystack-spike
   ```

   It prints, in order:
   - the exact `POST /charge` body the real adapter sends (`amount` 3500000 kobo = ₦35,000, `transaction_charge`
     52500 = ₦525, `bearer: "subaccount"`, `subaccount`, `bank_transfer.account_expires_at` = now + 60 min,
     reference `KT-9xxxxxxxx-1`, pseudonymous email `c<20 hex>@customers.katalog.ng`, D-29 - no phone number);
   - what Paystack answered (account number, bank, account name, expiry - account numbers are masked to the last 4);
   - the same call repeated (we expect "Duplicate Transaction Reference") and `GET /charge/<reference>`;
   - `GET /transaction/verify/<reference>` (status will be pending until money arrives);
   - a **VERDICT** line and a checklist.

5. **(Recommended) prove the actual split amounts.** If your test dashboard offers a way to simulate the bank transfer
   for that charge, run the spike with `--wait 20`, make the test transfer for exactly ₦35,000 while it waits, and it
   will print `fees_split` - Katalog's (integration) share must equal 52500 kobo and the subaccount gets the rest minus
   Paystack's fee.

   ```bash
   pnpm tools:paystack-spike --wait 20
   ```

6. **(Optional, 2 min) webhook format.** In **Settings → API Keys & Webhooks**, set the test webhook URL to a tunnel
   pointing at `http://localhost:3000/webhooks/paystack` (for example `cloudflared tunnel --url http://localhost:3000`),
   run `pnpm dev`, repeat step 5, and note which signature header arrived (`x-paystack-signature` only, or a v2
   `v1=<keyid>:<sig>` format). Without a tunnel, `pnpm tools:replay-webhook paystack charge.success --order KT-9xxxxxxxx`
   signs a fixture with your test key and posts it locally.

## What to check in the dashboard (test mode)

1. **Transactions** → search the reference → channel `bank_transfer`, amount ₦35,000.
2. Open it → the **split / subaccount** section names your subaccount, the transaction charge to the main account is
   ₦525, and the bearer is the subaccount.
3. After a test transfer: subaccount share = ₦35,000 − Paystack fee − ₦525 (§9.9 worked example).
4. The **account name** customers will see at name enquiry (§9.5 ⚠️ Verify - ideally the shop name).
5. Whether Paystack tried to email a receipt to the synthetic address (§9.9 ⚠️ Verify) - turn customer receipts off.

## Where the result goes

The script writes redacted evidence to `.data/paystack-spike/<time>-<reference>.json` (git-ignored). Open
`governance/inbox/IDEA-WP-05-1-pwt-split-spike-tooling-ready-evidence.md` and paste into **Evidence**: the date, the
VERDICT line, the charge response (masked) and the `fees_split` / dashboard split breakdown.

- **VERDICT ACCEPTED / SPLIT APPLIED** → the spec-keeper turns it into a VERIFY-ANSWER for §9.2 (founder approves).
- **NOT ACCEPTED** (e.g. "bank transfer not enabled", or the split params are ignored) → it becomes a blocking `risk`
  for the founder: email Paystack support to enable Pay with Transfer on the Charge API for the business (§9.2 ⚠️ (2)),
  or evaluate `split_code`, or Monnify as the primary rail (§9.13).

## Troubleshooting

| Message | Meaning / fix |
|---|---|
| `SKIPPED: nothing to run yet` | No `sk_test_` key found. Check `.env.local` is in the repo root. |
| `REFUSED: ... LIVE key` | You pasted `sk_live_`. Use the **test** secret key. |
| `unauthorized (HTTP 401)` | Wrong or revoked test key. |
| `bad_request ... bank_transfer` / "not enabled" | Pay with Transfer on the Charge API is not enabled for the account - that is itself the answer to §9.2 ⚠️ (2); record it. |
| `Invalid subaccount` | The subaccount code is wrong or belongs to another integration. |
