> **Set aside on 2026-12-19.** By founder directive (governance/inbox/IDEA-WP-22-1) the main project is now the
> web app at the repository root. This folder is the WhatsApp bot exactly as it was, moved here whole. It has its
> own `package.json`: run `pnpm install` and every command below **from inside `whatsapp-bot/`**. `KATALOG.md`,
> `CLAUDE.md`, `governance/` and `tools/gate.mjs` stayed at the repository root (`pnpm gate` here still reaches them).

# Katalog

WhatsApp-native commerce for Nigerian sellers: a seller builds a catalogue by chat, posts it to Status, a customer
orders in chat, the seller confirms, the customer pays a per-order bank account, and both sides see "paid" from the
bank. Everything happens on WhatsApp.

- **Source of truth:** [`KATALOG.md`](KATALOG.md) (never read it whole - see the section index in `governance/ORG.md`).
- **Rules for every contributor/agent:** [`CLAUDE.md`](CLAUDE.md). Ideas and spec questions go through the Review Gate
  (`pnpm gate new ...`).
- **Module contracts:** [`CONTRACTS.md`](CONTRACTS.md).

## Requirements

Node.js 24+, pnpm 10 (`corepack enable`). Docker is optional (see "Without Docker").

## Quickstart with Docker (KATALOG.md §13.4)

```bash
corepack enable && pnpm install
cp .env.example .env.local              # placeholders only; fill real dev values locally, never commit them
docker compose up -d postgres redis     # Postgres 16, Redis 7 (noeviction, AOF)
pnpm db:migrate && pnpm db:seed         # shop amaka-styles / AMK with P1..P12, MTK, Tunde, Chioma
pnpm dev                                # web on :3000, worker, scheduler (tsx watch, three processes)
curl localhost:3000/healthz
```

## Quickstart without Docker

```bash
pnpm install
cp .env.example .env.local
# in .env.local:
#   DATABASE_URL=pglite://.data/pglite     (in-process Postgres on disk, dev only)
#   REDIS_URL=memory://                    (in-memory queue, dev only)
pnpm db:migrate && pnpm db:seed
pnpm dev                                # web + worker + scheduler in ONE process (PGlite cannot be shared)
```

Staging/prod refuse `pglite://` and `memory://` at boot.

## Commands

| Command | What it does |
|---|---|
| `pnpm test` | Vitest: unit + contract + DB tests on PGlite (no Docker). Real Postgres/Redis tests run when reachable, else are reported as skipped |
| `pnpm typecheck` | `tsc --noEmit` (strict) |
| `pnpm lint` | ESLint incl. import restrictions (Graph client only in notify, provider SDKs only in payments, no WhatsApp-automation packages) |
| `pnpm depcheck` | dependency-cruiser: §13.3 module rules (import other modules only via `index.ts`, platform depends on nothing, ...) |
| `pnpm lockfile:check` | Fails if the lockfile contains baileys / whatsapp-web.js / venom-bot / wppconnect (§13.6 rule 15) |
| `pnpm db:migrate` / `pnpm db:seed` | Forward-only SQL migrations (`db/migrations`) / dev seed (`db/seed`) |
| `pnpm dev` | Local processes (see above) |
| `pnpm sim` | Local WhatsApp simulator CLI (needs `WA_TRANSPORT=sim pnpm dev`; see `apps/sim/README.md`) |
| `pnpm gate ...` | Review Gate CLI (`governance/`) |
| `pnpm ci` | Everything CI runs |

Integration tests against real services use `TEST_DATABASE_URL` (default `postgres://katalog:katalog@localhost:5432/katalog`)
and `TEST_REDIS_URL` (default `redis://localhost:6379`).

## Layout (KATALOG.md §13.3)

```
apps/web        Fastify: webhooks, Flow endpoint, /s/ redirects (wiring only)
apps/worker     queue consumers (handlers/) + scheduler (sweepers)
apps/sim        local WhatsApp simulator (WP-03)
modules/*       platform, wa, identity, conversation, nlu, catalog, orders, payments, notify, media, admin
                - each exposes ONLY index.ts, imported as @katalog/<module>
flows/ templates/ copy/     WhatsApp Flow JSON, message templates (YAML), all user-facing strings
db/migrations db/seed       forward-only SQL; dev seed
test/           helpers, fixtures (meta, paystack), contract, db, integration, scenarios, load
infra/ tools/   Dockerfile / PaaS blueprint; scripts (migrate, seed, dev, lockfile check, gate)
```

## Notes

- `.npmrc` uses `node-linker=hoisted`: on Windows the nested pnpm store pushed native binaries (esbuild) past the
  260-character path limit in deep folders.
- Money is integer kobo everywhere (`₦35,000` = `3500000`); phones are E.164 without the plus (`2348031234567`);
  times are stored in UTC and shown in WAT.
