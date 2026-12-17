// ESLint flat config - minimal, plus the §13.3 / §13.6 boundary rules that dependency-cruiser cannot see.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** Graph API messages client: only modules/notify may import it (§13.3 rule 3, §13.6 rule 5). */
const GRAPH_CLIENT_NAMES = ['GraphMessagesClient', 'createGraphMessagesClient', 'CloudApiTransport', 'createCloudApiTransport'];
/** Payment provider SDKs/clients: only modules/payments (§13.3 rule 3). */
const PAYMENT_SDK_PATTERNS = ['paystack', 'paystack-*', '@paystack/*', 'monnify*', 'flutterwave*', '@flutterwave/*'];
/** Consumer-WhatsApp automation: never (§13.6 rule 15, D-11). */
const BANNED = ['baileys', '@whiskeysockets/baileys', '@adiwajshing/baileys', 'whatsapp-web.js', 'venom-bot', '@wppconnect-team/*', '@open-wa/*'];

const restrict = ({ allowGraph = false, allowPayments = false } = {}) => [
  'error',
  {
    paths: allowGraph
      ? []
      : ['@katalog/wa', '@katalog/notify'].map((name) => ({
          name,
          importNames: GRAPH_CLIENT_NAMES,
          message: 'Only modules/notify may use the Graph messages client. Send through notify.send() (§13.6 rule 5).',
        })),
    patterns: [
      // WP-03: the client lives in modules/notify/transports/cloud.ts; nothing outside notify may reach it.
      ...(allowGraph ? [] : [{ group: ['**/notify/transports/*', '**/notify/transports/**'], message: 'Only modules/notify may use the Graph messages client (§13.3 rule 3).' }]),
      { group: BANNED, message: 'Official WhatsApp Business Platform only (§13.6 rule 15, D-11).' },
      ...(allowPayments ? [] : [{ group: PAYMENT_SDK_PATTERNS, message: 'Only modules/payments talks to a payment provider (§13.3 rule 3).' }]),
      { group: ['**/modules/*/internal/*', '@katalog/*/*'], message: 'Import other modules only through their index.ts (§13.3 rule 1).' },
    ],
  },
];

export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'coverage/**',
      'test/fixtures/**',
      'governance/**',
      '.claude/**',
      'docs/**',
      'tools/gate.mjs',
      '.data/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly', URL: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', structuredClone: 'readonly', Blob: 'readonly', NodeJS: 'readonly' },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-imports': restrict(),
      eqeqeq: ['error', 'smart'],
    },
  },
  { files: ['modules/notify/**', 'modules/wa/**'], rules: { 'no-restricted-imports': restrict({ allowGraph: true }) } },
  { files: ['modules/payments/**'], rules: { 'no-restricted-imports': restrict({ allowPayments: true }) } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: { module: 'writable', require: 'readonly' } }, rules: { '@typescript-eslint/no-require-imports': 'off' } },
);
