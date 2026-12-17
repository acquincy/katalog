/**
 * `pnpm tools:replay-webhook <provider> <event> [...]` - sign a recorded fixture and POST it to the local
 * endpoint (KATALOG.md §13.4 step 5.4). Providers: paystack (WP-05). A `meta` / `whatsapp` replayer belongs
 * to the WhatsApp ingress owners (WP-02/WP-03) and can be added as tools/replay-webhook/meta.ts.
 */
import { getGlobalDispatcher } from 'undici';
import { loadDotenv } from '@katalog/platform';
import { replayPaystack } from './replay-webhook/paystack.js';

async function main(): Promise<number> {
  loadDotenv();
  const [provider, ...rest] = process.argv.slice(2);
  switch (provider) {
    case 'paystack':
      return replayPaystack(rest);
    default:
      process.stdout.write('usage: pnpm tools:replay-webhook paystack charge.success --order KT-4821 [--attempt 1] [--amount 3500000] [--url ...] [--v2]\n');
      process.stdout.write('(meta/whatsapp replay is not implemented here; owner WP-02/WP-03)\n');
      return 1;
  }
}

// Set exitCode and close undici's pooled sockets instead of process.exit(): exiting while keep-alive handles are
// closing trips a libuv assertion on Windows.
main()
  .then(
    (code) => (process.exitCode = code),
    (err: unknown) => {
      process.stderr.write(`replay-webhook failed: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    },
  )
  .finally(() => getGlobalDispatcher().close().catch(() => undefined));
