<p align="center">
  <a href="https://mykatalog.store">
    <img src=".github/readme/banner.webp" alt="Katalog. Your phone is now a shop. mykatalog.store" width="100%">
  </a>
</p>

<h1 align="center">Katalog</h1>

<p align="center">
  <b>One link for everything you sell.</b><br>
  Add your products, share your shop, and get the order on WhatsApp.<br>
  Made for Nigerian sellers.
</p>

<p align="center">
  <a href="https://mykatalog.store"><b>Open Katalog</b></a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#run-it-on-your-computer">Run it</a> ·
  <a href="#put-it-online">Put it online</a>
</p>

---

## What is Katalog?

Many sellers send product pictures one by one, and answer "how much?" and "is this still available?" all day.

Katalog gives a seller a small online shop, made and run from a phone. Every product has its photos, price and sizes
in one place, and one link opens all of it.

**Katalog takes no orders and no payments.** The customer fills a cart, and one button sends the list to the seller
on WhatsApp. They agree on payment and delivery there, as they always have.

## How it works

<img src=".github/readme/how-it-works.webp" alt="1. Add your products. 2. Share one link. 3. They send you the order." width="100%">

1. **Add your products.** Take a photo, type a price, pick a category and tap the sizes you have.
2. **Share one link.** Post it to WhatsApp, Instagram, TikTok, Facebook, X or Telegram, or let people scan your QR code.
3. **They send you the order.** It arrives in your WhatsApp with every item, the prices and the total.

## What it looks like

<table>
  <tr>
    <th width="33%">Seller's home</th>
    <th width="33%">Seller's products</th>
    <th width="33%">What customers see</th>
  </tr>
  <tr>
    <td><img src=".github/readme/screen-home.webp" alt="The seller's home screen, with their profile and the steps to set up a shop"></td>
    <td><img src=".github/readme/screen-products.webp" alt="The seller's list of products, with prices"></td>
    <td><img src=".github/readme/screen-shop.webp" alt="A shop as a customer sees it, with search and categories"></td>
  </tr>
</table>

<p align="center"><sub>Amaka Styles is a sample shop.</sub></p>

## What it can do

**For sellers**

- Up to 5 photos for each product, from the camera or the gallery
- Ready-made sizes for clothes, shoes, fabric, hair, perfume, food and phones, or your own options
- Change a price, hide a product or mark it sold out at any time
- A shop link, a QR code, and share buttons for six apps

**For customers**

- No app to download and no account to make
- Search, sort, and filter by category
- A cart that adds up the total
- Can be added to the phone's home screen, like an app

<table>
  <tr>
    <td width="50%"><img src=".github/readme/order.webp" alt="An order message on WhatsApp: a yellow handbag and gold heels, with a total of 39,000 naira"></td>
    <td width="50%"><img src=".github/readme/sold-out.webp" alt="A sold out switch turned on for a pair of heels"></td>
  </tr>
</table>

---

# For developers

Katalog is a [Next.js](https://nextjs.org) 16 app with React 19, TypeScript, Tailwind CSS 4 and Postgres.

## Run it on your computer

You need [Node.js 24](https://nodejs.org) and [pnpm 10](https://pnpm.io). There are no accounts to make and no keys to
set.

```bash
git clone https://github.com/acquincy/katalog.git
cd katalog
pnpm install
pnpm dev
```

Open <http://localhost:3000> and make a shop.

**Sign-up asks for a code.** On your own computer no email is sent. Each one is saved in `.data/web/outbox`, so open
the newest file there to find the code.

**To try it on your phone,** use the same Wi-Fi and open the "Network" address that `pnpm dev` prints.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the app while you work on it |
| `pnpm build`, then `pnpm start` | Builds and runs it as it runs online |
| `pnpm test` | Runs the tests |
| `pnpm typecheck` | Checks the types |
| `pnpm lint` | Checks the code style |
| `pnpm admin:password` | Sets the password for `/admin` |
| `pnpm db:migrate` | Updates the tables in the database set in `DATABASE_URL` |

## Where things are

| Folder | What is in it |
|---|---|
| `app/` | The pages. `(seller)` is the seller's side, `s/[slug]` is the shop customers open, `admin` is for Katalog's owner |
| `app/actions.ts` | Every change a seller can make |
| `components/` | The parts the pages are built from |
| `lib/` | Prices, phone numbers, the cart link and other helpers |
| `lib/server/` | Accounts, database, photos and email. Runs only on the server |
| `db/migrations/` | The database tables, in order |
| `public/` | Icons, pictures and the offline page |
| `tools/` | Small scripts behind the commands above |

## Put it online

With no settings, Katalog keeps everything on your computer. Online, it uses these services:

| For | Service | On your computer |
|---|---|---|
| Hosting | [Vercel](https://vercel.com) | `pnpm dev` |
| Database | [Neon](https://neon.com) (Postgres) | Postgres inside the app, in `.data/web/postgres` |
| Photos | [Supabase Storage](https://supabase.com/storage) | `.data/web/uploads` |
| Email | [Resend](https://resend.com) | `.data/web/outbox` |
| Stopping robots | [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) | Off |

1. Import the repository into Vercel and connect a Neon database.
2. Add the settings listed in [`.env.example`](.env.example) to the Vercel project.
3. Deploy. The database tables are made for you.

> [!WARNING]
> The settings are passwords. Keep them in Vercel or in `.env.local`, and never commit them.

## Rules to keep

- **Money is whole kobo.** ₦27,000 is stored as `2700000`. Never use decimals for money.
- **Phone numbers have no plus sign.** They are stored like `2348030000001`.
- **The server decides who the seller is.** It reads the sign-in session and never trusts what the browser says.
- **Never change a migration that has run online.** Add a new one with the next number.
- **WhatsApp links are official `wa.me` links only.**

## Not there yet

- WhatsApp is the only app a cart can be sent to.
- Katalog does not count stock. The seller marks a product sold out by hand.
- There is no button to close an account.

## Credits

The sample product photos are from Unsplash. The photographers are listed in
[`assets/product-photos/CREDITS.md`](assets/product-photos/CREDITS.md).
