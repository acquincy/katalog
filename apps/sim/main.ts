/**
 * `pnpm sim` - the local WhatsApp simulator, CLI v0 (KATALOG.md §13.7.3, WP-03).
 *
 *   pnpm sim                                   interactive: choose seller or customer, type text, #2 to tap
 *   pnpm sim chat  --as customer "Hi I want Ankara Gown [AMK-P12]"
 *   pnpm sim tap   --as customer "M"           (tap by title, 1-based index, or button id)
 *   pnpm sim inbox --as seller                 print every bot message to that number
 *
 * Needs `pnpm dev` running with WA_TRANSPORT=sim: messages are signed with the dev WA_APP_SECRET, POSTed to
 * http://localhost:$PORT/webhooks/whatsapp (the real ingress), and replies are read from the SimTransport
 * store (.data/sim/outbound.jsonl). Refuses to run when APP_ENV=prod.
 */
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { ConfigError, loadConfig, loadDotenv, type Config } from '@katalog/platform';
import { DEFAULT_SIM_STORE_PATH, FileSimStore, type SimRecord, type SimStore } from '@katalog/notify';
import { describeRecord, renderRecord } from './render.js';
import { PERSONAS, resolvePersona, SimSession, type SessionDeps } from './session.js';

const USAGE = `Katalog simulator v0 (§13.7.3)
  pnpm sim                               interactive chat (pick seller or customer)
  pnpm sim chat  --as <who> "<text>"     send a text message
  pnpm sim tap   --as <who> "<choice>"   tap a button/list row on the last message (title, 1-based index or id)
  pnpm sim inbox --as <who>              print the bot's messages to <who>
  options: --url <webhook url>  --store <path>  --wait <ms>
  <who>: seller | customer | amaka | tunde | chioma | mamatobi | 2348031234567`;

export function printReplies(out: (s: string) => void, who: string, replies: SimRecord[]): void {
  if (replies.length === 0) {
    out('  (no reply yet - is `pnpm dev` running with WA_TRANSPORT=sim, and is the inbound handler implemented?)');
    return;
  }
  for (const r of replies) {
    out(`Katalog -> ${who}  (${describeRecord(r)}, ${r.waMessageId.slice(0, 18)}…)`);
    out(renderRecord(r));
  }
}

export function sessionDeps(config: Pick<Config, 'PORT' | 'WA_APP_SECRET' | 'WA_PHONE_NUMBER_ID' | 'WA_WABA_ID'>, opts: { url?: string; store?: SimStore } = {}): SessionDeps {
  return {
    number: { wabaId: config.WA_WABA_ID, phoneNumberId: config.WA_PHONE_NUMBER_ID },
    appSecret: config.WA_APP_SECRET,
    webhookUrl: opts.url ?? `http://localhost:${config.PORT}/webhooks/whatsapp`,
    store: opts.store ?? new FileSimStore(DEFAULT_SIM_STORE_PATH),
  };
}

async function interactive(deps: SessionDeps, waitMs: number): Promise<void> {
  const rl = createInterface({ input: stdin, output: stdout });
  const out = (s: string) => stdout.write(`${s}\n`);
  out('Katalog simulator v0. Who are you?');
  out(`  1) seller   Amaka      ${PERSONAS.seller!.waId}`);
  out(`  2) customer Tunde      ${PERSONAS.customer!.waId}`);
  out(`  3) customer Chioma     ${PERSONAS.chioma!.waId}`);
  out('  or type any number (E.164 without +)');
  const pick = (await rl.question('> ')).trim();
  const as = pick === '1' ? 'seller' : pick === '2' ? 'customer' : pick === '3' ? 'chioma' : pick || 'customer';
  let s = new SimSession(resolvePersona(as), deps);
  out(`You are ${s.user.name} (${s.user.waId}). Type a message. #2 or /tap M taps a button; /inbox; /as <who>; /quit.`);
  for (;;) {
    const line = (await rl.question(`[${s.user.name}] > `)).trim();
    if (!line) continue;
    try {
      if (line === '/quit' || line === '/exit') break;
      if (line === '/help') out(USAGE);
      else if (line === '/inbox') printReplies(out, s.user.name, s.inbox());
      else if (line.startsWith('/as ')) {
        s = new SimSession(resolvePersona(line.slice(4).trim()), deps);
        out(`You are ${s.user.name} (${s.user.waId}).`);
      } else if (line.startsWith('#') || line.startsWith('/tap ')) {
        const choice = line.startsWith('#') ? line.slice(1) : line.slice(5);
        const r = await s.tap(choice, { timeoutMs: waitMs });
        out(`  (tapped "${r.tapped.kind === 'template_button' ? r.tapped.text : r.tapped.title}")`);
        if (r.httpStatus !== 200) out(`  webhook answered HTTP ${r.httpStatus}`);
        printReplies(out, s.user.name, r.replies);
      } else {
        const r = await s.sendText(line, { timeoutMs: waitMs });
        if (r.httpStatus !== 200) out(`  webhook answered HTTP ${r.httpStatus}`);
        printReplies(out, s.user.name, r.replies);
      }
    } catch (e) {
      out(`  ! ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  rl.close();
}

export async function runCli(
  argv: string[],
  config: Config,
  out: (s: string) => void = (s) => stdout.write(`${s}\n`),
  overrides: { store?: SimStore } = {},
): Promise<number> {
  // §13.7.3: the simulator is a dev tool; never point it at production.
  if (config.APP_ENV === 'prod') {
    out('The simulator is forbidden when APP_ENV=prod.');
    return 1;
  }
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { as: { type: 'string' }, url: { type: 'string' }, store: { type: 'string' }, wait: { type: 'string' }, help: { type: 'boolean' } },
  });
  if (values.help) {
    out(USAGE);
    return 0;
  }
  const deps = sessionDeps(config, { url: values.url, store: overrides.store ?? (values.store ? new FileSimStore(values.store) : undefined) });
  const waitMs = values.wait ? Number(values.wait) : 5_000;
  const [cmd, ...rest] = positionals;
  if (!cmd) {
    await interactive(deps, waitMs);
    return 0;
  }
  if (cmd === 'run') {
    out('Scenario files (test/scenarios/*.sim.yaml) are not supported by simulator v0 yet.');
    return 2;
  }
  const s = new SimSession(resolvePersona(values.as ?? 'customer'), deps);
  switch (cmd) {
    case 'chat': {
      const r = await s.sendText(rest.join(' '), { timeoutMs: waitMs });
      if (r.httpStatus !== 200) out(`webhook answered HTTP ${r.httpStatus}`);
      printReplies(out, s.user.name, r.replies);
      return r.httpStatus === 200 ? 0 : 1;
    }
    case 'tap': {
      const r = await s.tap(rest.join(' '), { timeoutMs: waitMs });
      if (r.httpStatus !== 200) out(`webhook answered HTTP ${r.httpStatus}`);
      printReplies(out, s.user.name, r.replies);
      return r.httpStatus === 200 ? 0 : 1;
    }
    case 'inbox':
      printReplies(out, s.user.name, s.inbox());
      return 0;
    default:
      out(USAGE);
      return 2;
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(USAGE);
    return;
  }
  loadDotenv();
  let config: Config;
  try {
    config = loadConfig();
  } catch (e) {
    if (e instanceof ConfigError) {
      console.error(e.message);
      process.exit(1);
    }
    throw e;
  }
  try {
    process.exitCode = await runCli(process.argv.slice(2), config);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(msg === 'fetch failed' ? `cannot reach the webhook at http://localhost:${config.PORT}/webhooks/whatsapp - is \`pnpm dev\` running?` : msg);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  void main();
}
