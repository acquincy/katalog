# apps/sim - local WhatsApp simulator (v0: CLI)

Owner: **WP-03** (whatsapp-platform-engineer). Spec: KATALOG.md §13.7.3 (lines 5474-5526).

v0 is a command-line simulator. It builds inbound webhooks in Meta's exact envelope (`webhook.ts`), signs them
with the dev `WA_APP_SECRET` (`X-Hub-Signature-256`, `signBody` from `@katalog/wa`) and POSTs them to
`http://localhost:$PORT/webhooks/whatsapp`, so the real ingress path (signature check, dedupe, queue) runs
every time. Bot replies are sent by the outbound worker through `SimTransport` (`WA_TRANSPORT=sim`), which
appends each Graph body to `.data/sim/outbound.jsonl`; the CLI reads that file. Both the CLI and
`SimTransport` refuse to run when `APP_ENV=prod`.

## Use

```sh
# terminal 1 - web + worker with the simulator transport
WA_TRANSPORT=sim pnpm dev

# terminal 2
pnpm sim                                   # interactive: pick seller (Amaka) or customer (Tunde/Chioma)
pnpm sim chat  --as customer "Hi I want Ankara Gown [AMK-P12]"
pnpm sim tap   --as customer "M"           # tap a button/list row on the last message: title, 1-based index or id
pnpm sim inbox --as seller                 # every bot message to that number
```

In the interactive mode type text to send it; `#2` or `/tap M` taps; `/inbox`, `/as <who>`, `/quit`.
`<who>` is `seller`, `customer`, `amaka`, `tunde`, `chioma`, `mamatobi` or any E.164 number without `+`.
Options: `--url <webhook url>`, `--store <jsonl path>`, `--wait <ms>`.

Replies only appear once the inbound handler exists (conversation router, WP-04); until then the CLI prints
"no reply yet". `apps/sim/sim.test.ts` shows the full loop with a stand-in handler: "hi" -> reply buttons.

## Not in v0 (GATE: IDEA-WP-03-7)

The web UI on `:3100` (phone frames, per-message JSON / pricing / window panel, cost counter), "+24h" time
travel, the Flow screen renderer, fault-injection toggles and `test/scenarios/*.sim.yaml` scenario runs.
Fault injection exists for tests via `SimTransport.failNext({ httpStatus, metaCode })`.
