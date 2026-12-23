# Katalog

A mobile-first seller app for Nigerian sellers: add products, set prices, and share one link everywhere you sell.

- **Seller dashboard** (`/`) - shop link, what is live, quick share.
- **Products** (`/products`) - add with the camera or gallery (up to 6 photos, pick the cover), a price and an
  optional old price that shows as a sale, a category, and sizes or colours from one-tap presets, with a live
  preview of how customers see it. Change a price or hide a product in one tap.
- **Share** (`/share`) - shop link, QR code, and one-tap posting to WhatsApp, Instagram, TikTok, Facebook, X and Telegram.
  TikTok has no web share address, so the app draws the post itself: a phone hands the picture to its share sheet
  (needs https), a computer saves a short video and opens TikTok's upload page.
- **Shop link** (`/s/<shop>`) - what customers open: search, sort and filter by category, quick-add from the
  grid, then one button sends the list to the seller on WhatsApp with a link to the cart.
- **Installable** - the seller app and every shop can be added to a phone's home screen. A shop installs as
  its own app (its name and profile photo as the icon, `/s/<shop>/manifest.webmanifest`); a service worker
  (`public/sw.js`, production builds only) keeps visited pages and photos available with a weak signal.

- **Admin** (`/admin`) - Katalog's own screens: what sellers add and change, what looks wrong, and taking it off the site.
  See [Admin](#admin).

- **Feedback** (`/feedback`) - anyone can say what is wrong or missing. It is emailed to the owner and answered in
  `/admin/feedback`; a seller gets the answer by email and on the page.

Katalog is a catalogue and a way to share it. It takes no orders, no payments and no customer details:
the sale happens in the seller's chat.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and shadcn/ui.

## Run it

```
pnpm install
pnpm dev
```

Open http://localhost:3000. Signed out you get the landing page (`/about` opens it any time); "Open your shop" makes an
account. Nothing is emailed from your own machine: each email is saved in `.data/web/outbox`, so open the newest file
there for the code. Setup then asks for a shop name, a WhatsApp number and a profile photo;
the shop opens empty, ready for your first product.

To try it on a phone on the same Wi-Fi, open the "Network" address `pnpm dev` prints (for example
`http://192.168.1.20:3000`). To make shared links point at a tunnel or domain, set `KATALOG_PUBLIC_URL`.

| Command | What it does |
|---|---|
| `pnpm dev` | Start the app |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm test` | Tests, with a real Postgres in memory (accounts, shops, photos, emails, money, phones) |
| `pnpm typecheck` · `pnpm lint` | Type and lint checks |
| `pnpm admin:password` | Set the password for `/admin` |
| `pnpm db:migrate` | Bring the database in `DATABASE_URL` up to date (a live deploy does this itself) |
| `pnpm shop:import` | Copy a shop from before real accounts into the database |
| `pnpm gate` | The Review Gate tool (`governance/`) |

## The backend

**To put it online, follow [docs/GO-LIVE.md](docs/GO-LIVE.md).** With no settings, everything stays on your machine:

| What | Online | On your machine |
|---|---|---|
| Data | Postgres (Neon), `DATABASE_URL` | Postgres inside the app (PGlite), `.data/web/postgres` |
| Photos | A private Supabase Storage bucket | `.data/web/uploads` |
| Email | Resend | `.data/web/outbox` |
| Robot check | Cloudflare Turnstile | Off |

Settings are listed in `.env.example`. Only one process can use the local database at a time.

- **Sign-in** is real: a password (kept as a scrypt hash) and an emailed code. The rules are in
  `lib/server/accounts.ts`; every write in `app/actions.ts` finds the seller from the session itself.
- **Tables** are in `db/migrations/`, run in order. Never change one that has run online; add the next number.
- **Photos** are only served through `/media/<name>`, and only while a product or profile uses them.

## Admin

Run `pnpm admin:password`, pick a password, then open `/admin`. Only its hash is saved, in `.env.local`. Sessions last 12
hours; setting a new password signs every browser out.

- **Overview** says how Katalog itself is doing (`lib/metrics.ts` has the rules, `lib/server/db/metrics.ts` the queries). Visits and
  taps come from `lib/count.ts` as daily totals (table `daily_counts`), with nothing about the person. They are estimates: never
  decide or charge anything by them. Each visit also says which app it came from (`lib/source.ts`): links made by Katalog's own
  share buttons carry a mark such as `?wa`, and the rest is read from the browser.
- **Activity** records every change a seller makes (table `audit_log`). It is written inside `mutate()` in
  `lib/server/store.ts`, so a new kind of edit is recorded without extra code.
- **Review** lists what the checks in `lib/content-check.ts` flagged. They read words, links, numbers and prices, not photos,
  and never hide anything themselves.
- **Take down** hides a shop or product, and its photos, from customers (table `moderation_decisions`). Nothing is deleted.

## What this is not yet

- **It is not online.** The accounts, keys and DNS in `docs/GO-LIVE.md` are still to be done, and the code has not
  run against the real Supabase Storage, Resend or Turnstile yet.
- **A seller cannot close their account.** The data of sellers who leave is kept (founder, 2026-12-23). What to do when
  someone asks for theirs to be erased is still open.
- **WhatsApp is the only hand-off.** The cart opens the seller's WhatsApp chat; other DMs are not wired.
- **Stock is edited by hand.** Nothing in the app takes stock off when something sells.

The backend is `governance/inbox/IDEA-WP-22-19-*.md`; the rest is tracked in `governance/inbox/IDEA-WP-22-1-*.md`, `IDEA-WP-22-2-*.md` and `IDEA-WP-22-3-*.md`.
The purple redesign, PWA, categories and old price are `IDEA-WP-22-4-*.md`; the admin area is `IDEA-WP-22-18-*.md` and its metrics `IDEA-WP-22-20-*.md`.

To try the service worker, run `pnpm build` then `pnpm start` (it is not registered under `pnpm dev`).

## Where things are

```
app/                 pages and server actions (app/actions.ts is every seller write)
  (auth)/            sign in, sign up, verify email and forgotten password
  (seller)/          dashboard, products, share, settings
  admin/             Katalog's own screens (app/admin/actions.ts is every admin write)
  feedback/          the feedback form and the answers
  s/[slug]/          the public shop, product and cart pages
  media/[name]/      serves product photos
components/          screens' building blocks; components/ui is shadcn
lib/                 money (kobo), phones, the cart link, catalogue helpers
lib/server/          the database, accounts, photos, emails and request helpers
db/migrations/       the tables
whatsapp-bot/        the WhatsApp bot, set aside whole (own package.json and README)
governance/          the Review Gate, backlog and decision amendments
KATALOG.md           the original product spec (WhatsApp-native)
```

Rules that carry over from the spec: money is integer kobo, phones are E.164 without the plus, and
only official WhatsApp links are used (wa.me click-to-chat).
