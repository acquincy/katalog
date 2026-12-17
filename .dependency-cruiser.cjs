/**
 * Module boundary rules - KATALOG.md §13.3 (rules 1-5), §13.6 rules 5 and 15. Run: `pnpm depcheck`.
 *
 * Paths are matched with an optional prefix `(^|/)` so the same rules apply to the rule-test fixture in
 * test/fixtures/depcruise (see test/contract/depcruise-rules.test.ts).
 *
 * Not statically checkable here (enforced in review / later lint rules):
 *  - rule 2 "only the owning module writes its tables" (custom Kysely lint rule, §13.6 rule 8)
 *  - rule 4 "cross-module reactions go through outbox events"
 *  - "only modules/notify imports the Graph messages client" - enforced by ESLint no-restricted-imports
 *    on the client's export names (eslint.config.js), since the client is exported from @katalog/wa.
 */
const BANNED_WA_AUTOMATION = '(^|/)node_modules/(baileys|@whiskeysockets/baileys|@adiwajshing/baileys|whatsapp-web\\.js|venom-bot|@wppconnect-team/[^/]+|@open-wa/wa-automate)/';
const PAYMENT_SDKS = '(^|/)node_modules/(paystack[^/]*|@paystack/[^/]+|monnify[^/]*|flutterwave[^/]*|@flutterwave/[^/]+)/';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'module-only-via-index',
      comment: '§13.3 rule 1: a module imports another module only through its index.ts (no reaching into internals).',
      severity: 'error',
      from: { path: '(^|/)modules/([^/]+)/' },
      to: {
        path: '(^|/)modules/[^/]+/.+',
        pathNot: ['(^|/)modules/$2/', '(^|/)modules/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'outside-only-via-index',
      comment: '§13.3 rule 1: apps, tools, db and tests use a module only through its index.ts.',
      severity: 'error',
      from: { pathNot: '(^|/)modules/' },
      to: { path: '(^|/)modules/[^/]+/.+', pathNot: '(^|/)modules/[^/]+/index\\.ts$' },
    },
    {
      name: 'modules-not-to-apps',
      comment: '§13.3 rule 5: apps hold wiring only; modules never depend on apps, tools or tests.',
      severity: 'error',
      from: { path: '(^|/)modules/', pathNot: '\\.test\\.ts$' },
      to: { path: '(^|/)(apps|tools|test)/' },
    },
    {
      name: 'platform-is-the-base',
      comment: '§6.5: modules/platform is shared infrastructure and depends on no other module.',
      severity: 'error',
      from: { path: '(^|/)modules/platform/' },
      to: { path: '(^|/)modules/(?!platform/)[^/]+/' },
    },
    {
      name: 'payment-sdks-only-in-payments',
      comment: '§13.3 rule 3: only modules/payments may import provider SDKs / clients.',
      severity: 'error',
      from: { pathNot: '(^|/)modules/payments/' },
      to: { path: PAYMENT_SDKS },
    },
    {
      name: 'no-whatsapp-automation',
      comment: '§13.6 rule 15 / D-11: official WhatsApp Business Platform only.',
      severity: 'error',
      from: {},
      to: { path: BANNED_WA_AUTOMATION },
    },
    {
      name: 'no-circular-modules',
      comment: 'Module dependencies must form a DAG.',
      severity: 'error',
      from: { path: '(^|/)modules/' },
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|test/fixtures|governance|\\.claude|coverage|dist)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.mjs', '.js', '.cjs', '.json'],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
