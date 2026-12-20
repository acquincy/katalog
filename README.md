# Katalog

A mobile-first seller app for Nigerian sellers: add products, set prices, and share one link everywhere you sell.

- **Seller dashboard** (`/`) - shop link, what is live, quick share.
- **Products** (`/products`) - add with the camera or gallery (up to 6 photos, pick the cover), a price and an
  optional old price that shows as a sale, a category, and sizes or colours from one-tap presets, with a live
  preview of how customers see it. Change a price or hide a product in one tap.
- **Share** (`/share`) - shop link, QR code, and one-tap posting to WhatsApp, Instagram, Facebook, X and Telegram.
- **Shop link** (`/s/<shop>`) - what customers open: search, sort and filter by category, quick-add from the
  grid, then one button sends the list to the seller on WhatsApp with a link to the cart.
- **Installable** - the seller app and every shop can be added to a phone's home screen. A shop installs as
  its own app (its name and profile photo as the icon, `/s/<shop>/manifest.webmanifest`); a service worker
  (`public/sw.js`, production builds only) keeps visited pages and photos available with a weak signal.

Katalog is a catalogue and a way to share it. It takes no orders, no payments and no customer details:
the sale happens in the seller's chat.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and shadcn/ui.

## Run it

```
pnpm install
pnpm dev
```

Open http://localhost:3000. You land on sign-in; "Create an account" walks through sign-up and the email
code (any details work, see below). Setup then asks for a shop name, a WhatsApp number and a profile photo;
leave "Fill it with sample products" on to get four products to play with.

To try it on a phone on the same Wi-Fi, open the "Network" address `pnpm dev` prints (for example
`http://192.168.1.20:3000`). To make shared links point at a tunnel or domain, set `KATALOG_PUBLIC_URL`.

| Command | What it does |
|---|---|
| `pnpm dev` | Start the app |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm test` | Unit tests (money, phones, cart link) |
| `pnpm typecheck` · `pnpm lint` | Type and lint checks |
| `pnpm gate` | The Review Gate tool (`governance/`) |

## What this is not yet

This is the product's interface on a small real backend, for exploring. Before it goes online:

- **Sign-in is a walk-through.** `/sign-in`, `/sign-up` and `/verify-email` show the flow, and Log out
  takes you back to sign-in, but no password is checked and no email is sent. Each new account gets its own
  empty shop (`.data/web/accounts/`) so you can watch setup from the start. Anyone who can reach the server
  can still use the seller dashboard.
- **Data is files on this machine** (`.data/web/`), one file per shop. It will not work on a
  serverless host. `lib/server/store.ts` is the only file that knows this.
- **WhatsApp is the only hand-off.** The cart opens the seller's WhatsApp chat; other DMs are not wired.
- **Stock is edited by hand.** Nothing in the app takes stock off when something sells.

These are tracked in `governance/inbox/IDEA-WP-22-1-*.md`, `IDEA-WP-22-2-*.md` and `IDEA-WP-22-3-*.md`.
The purple redesign, PWA, categories and old price are `IDEA-WP-22-4-*.md`.

To try the service worker, run `pnpm build` then `pnpm start` (it is not registered under `pnpm dev`).

## Where things are

```
app/                 pages and server actions (app/actions.ts is every write)
  (auth)/            sign in, sign up, verify email (walk-through only)
  (seller)/          dashboard, products, share, settings
  s/[slug]/          the public shop, product and cart pages
  media/[name]/      serves product photos
components/          screens' building blocks; components/ui is shadcn
lib/                 money (kobo), phones, the cart link, catalogue helpers
lib/server/          the file store and request helpers
whatsapp-bot/        the WhatsApp bot, set aside whole (own package.json and README)
governance/          the Review Gate, backlog and decision amendments
KATALOG.md           the original product spec (WhatsApp-native)
```

Rules that carry over from the spec: money is integer kobo, phones are E.164 without the plus, and
only official WhatsApp links are used (wa.me click-to-chat).
