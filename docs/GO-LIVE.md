# Putting Katalog online

The code is ready for these services. What is left is making the accounts, copying keys from one page to
another, and pointing the domain, `mykatalog.store`. Do the steps in this order.

| Service | What it does | Cost to start |
|---|---|---|
| Vercel | Runs the site | Pro plan. The free Hobby plan is for non-commercial use only |
| Neon | The database: sellers, shops, products, feedback | Has a free plan |
| Supabase Storage | Keeps the product photos | Free: 1 GB, and 5 GB of downloads a month. No card |
| Cloudflare Turnstile | Stops robots from signing up and using up your emails | Free |
| Resend | Sends emails, and gives you `hello@mykatalog.store` | Free: 100 emails a day, 3,000 a month |
| Hostinger | Keeps the domain | Already paid |

**Keys are passwords.** Paste them only into Vercel. Never into a chat, an email or a file in this project.

## 1. Vercel

> Done on 2026-12-23: the project `katalog` exists, follows `main`, and has the domain and the settings
> `KATALOG_PUBLIC_URL`, `PHOTOS_S3_BUCKET` and `KATALOG_EMAIL_FROM`. Every push to `main` goes live by itself.

1. The code has to be on GitHub first: commit it and push it.
2. On vercel.com choose **Add New > Project** and pick the `katalog` repository. Leave the build settings as they
   are; `vercel.json` sets them.
3. The first deploy stops with "DATABASE_URL is not set". That is expected. Go on to step 2.

## 2. Database (Neon)

> Done on 2026-12-23: `katalog-db`, free plan, Frankfurt, Postgres 18, connected to Production only.

1. In the Vercel project open **Storage > Create Database > Neon**.
2. Region: **Frankfurt (eu-central-1)**. The site runs in Frankfurt too (`fra1` in `vercel.json`); if the two are
   far apart, every page is slow.
3. If it asks for a Postgres version, pick **15 or newer**: the visit counts need it.
4. Connect it to the project, for **Production**. Vercel adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` by itself.

The tables are made during the next deploy.

## 3. Photos (Supabase Storage)

> Done on 2026-12-23: the project `katalog` (Frankfurt) and the private bucket `katalog-photos` exist, and the endpoint
> and region are in Vercel. The access key still has to go in.

1. On supabase.com make a project just for this, called `katalog`, in **Frankfurt (eu-central-1)**. Its keys open every
   bucket in the project, so do not share a project with another app. The free plan allows two active projects.
2. Open **Storage > New bucket**. Name it `katalog-photos`. Leave **Public bucket** off: the site hands photos out
   itself, so a photo you take down really is gone.
3. Open the Storage **S3** settings, turn the S3 connection on, and make a **new access key**.
4. Copy these into Vercel (step 6): the endpoint, the region, the Access Key ID and the Secret Access Key.
   The secret is shown once.

**The free plan pauses a project after about a week with little activity**, and photos stop showing until you press
**Resume project**. Supabase emails a warning first. A paid project is never paused.

## 4. The robot check (Cloudflare Turnstile)

> Done on 2026-12-23: the widget `Katalog sign-up` exists. Its two keys still have to go into Vercel.

1. On dash.cloudflare.com open **Turnstile > Add widget**. The domain does not have to move to Cloudflare.
2. Hostname: `mykatalog.store`. Mode: **Managed**.
3. Copy the **site key** and the **secret key** into Vercel (step 6).

## 5. Business email (Resend)

> Done on 2026-12-23: `mykatalog.store` is verified for sending and receiving, and the inbox `hello@mykatalog.store`
> exists. The API key still has to go into Vercel. Resend's records were not the ones it used to give: the live ones are
> CNAMEs for `send` and `rsend`, a TXT for `resend._domainkey` and an MX for `@`. Always copy what Resend shows.
> Adding a mail record makes Hostinger drop its own default MX, SPF and DMARC records; DMARC was put back by hand.

1. On resend.com open **Domains > Add domain**, type `mykatalog.store` and pick the **Ireland (eu-west-1)** region
   if it is offered.
2. Resend shows a few DNS records. Add each one at Hostinger: **Domains > mykatalog.store > DNS / Nameservers**.
   Copy the values from Resend exactly. In the Name box type only the first part, without your domain:

   | Type | Name | Value |
   |---|---|---|
   | CNAME | `send` | from Resend |
   | CNAME | `rsend` | from Resend |
   | TXT | `resend._domainkey` | from Resend, starts with `p=` |

3. Back in Resend choose **Verify**. It can take from a few minutes to a few hours.
4. Open **API Keys > Create**. Permission: **Sending access**, for this domain only. Copy it into Vercel (step 6).
5. To **read** what people send to `hello@mykatalog.store`: turn on **Receiving** for the domain, add the MX record it
   shows (Name `@`), then create the inbox `hello` under **Inboxes**. You read and answer mail there.
   - There must be no other MX record for `@`. One with the value `.` tells the world this domain takes no mail.
   - Do not press **Claim now** for Hostinger's free business email. The domain can only have one mailbox service,
     and Hostinger's would take the mail away from Resend.
   - Keep the TXT record `_dmarc` (`v=DMARC1; p=reject`). It stops others from faking your address. Resend's emails
     pass because of the records in point 2.

## 6. Settings in Vercel

**Settings > Environment Variables**, for **Production**:

| Name | Value |
|---|---|
| `KATALOG_PUBLIC_URL` | `https://mykatalog.store` (no slash at the end) |
| `PHOTOS_S3_ENDPOINT` | from step 3, ends in `/storage/v1/s3` |
| `PHOTOS_S3_REGION` | from step 3 |
| `PHOTOS_S3_ACCESS_KEY_ID` | from step 3 |
| `PHOTOS_S3_SECRET_ACCESS_KEY` | from step 3 |
| `PHOTOS_S3_BUCKET` | `katalog-photos` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | the site key from step 4 |
| `TURNSTILE_SECRET` | the secret key from step 4 |
| `RESEND_API_KEY` | from step 5 |
| `KATALOG_EMAIL_FROM` | `Katalog <hello@mykatalog.store>` (no quotes) |
| `KATALOG_FEEDBACK_TO` | the address that should hear about new feedback. Set to `hello@mykatalog.store` |
| `KATALOG_ADMIN_PASSWORD_HASH` | see below |

For the admin password, run this in the project folder and pick a password only you know:

```powershell
pnpm admin:password
```

Then open `.env.local`, copy what comes after `KATALOG_ADMIN_PASSWORD_HASH=` and paste it into Vercel.

Optional: `KATALOG_EMAIL_REPLY_TO`, if answers to our emails should go somewhere other than `hello@`.

## 7. The domain

> Done on 2026-12-23: both records below are in Hostinger.

1. In Vercel open **Settings > Domains** and add `mykatalog.store` and `www.mykatalog.store`.
   Make `mykatalog.store` the main one, with `www` redirecting to it.
2. Vercel shows two records. Add them at Hostinger, with the values Vercel shows:

   | Type | Name | Value (2026-12-23) |
   |---|---|---|
   | A | `@` | `216.198.79.1` |
   | CNAME | `www` | `69fba7802c9964a7.vercel-dns-017.com` |

3. Delete Hostinger's old A record for `@` (`2.57.91.91`) and its old `www` record: those point to a parking page.

Do not change the nameservers (`lunar` and `solar.dns-parking.com`). The email records from step 5 live there too.

**Auto-renewal is off** and the domain runs out on 2027-12-22. If it lapses, every shop link and all email stop.
Turn it on in Hostinger's **Domain Overview**.

## 8. Deploy and check

In Vercel: **Deployments > the latest one > Redeploy**. Then, on your phone:

- [ ] Sign up with your own email. The code arrives, and not in spam.
- [ ] Set up a shop, add a product with photos, and open the shop link signed out.
- [ ] Send the shop link to yourself on WhatsApp. The preview card shows.
- [ ] Log out, choose **Forgot password?**, and set a new one.
- [ ] Send feedback from the menu. It arrives by email and in `/admin` under **Feedback**. Answer it.
- [ ] In `/admin`, take the product down and put it back.
- [ ] Reply to one of Katalog's emails. It arrives in the Resend inbox.

## Bringing over a shop you made on this computer

Shops made before accounts were real are still in `.data/web/` (nothing was deleted), but they do not show in the app
until they are copied into an account. Stop the app first, then:

```powershell
pnpm shop:import .data/web/db.json you@example.com
```

Open `/forgot-password` with that email to set its password. This copies into the database on this computer. To copy
into the live one instead, `.env.local` needs the live `DATABASE_URL` and `PHOTOS_S3_*` values while it runs; take them out
again afterwards.

## Good to know

- **Emails:** each sign-up and each password reset is one email. At 100 a day, move to a paid Resend plan before you
  advertise.
- **Preview deploys** (branches on Vercel) have no settings, so signing up does not work there. Their build never
  touches the live tables.
- **Backups:** check how far back your Neon plan can restore, and pick a plan you are happy with.
- **If something fails:** Vercel > **Logs**. A missing setting is named there.

## Still to be decided by the founder

1. What to do when a seller asks for their data to be erased. The data of sellers who leave is kept (decided
   2026-12-23), but the NDPA gives people a right to ask for erasure, and there is no button for it.
2. `/terms` has not been read by a lawyer. Ask about point 1 at the same time.
