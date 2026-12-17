import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // Keep in sync with tsconfig.json "paths".
      { find: '@katalog/copy', replacement: `${root}copy/index.ts` },
      { find: '@katalog/test-helpers', replacement: `${root}test/helpers/index.ts` },
      { find: /^@katalog\/([a-z-]+)$/, replacement: `${root}modules/$1/index.ts` },
    ],
  },
  test: {
    include: ['modules/**/*.test.ts', 'apps/**/*.test.ts', 'copy/**/*.test.ts', 'db/**/*.test.ts', 'tools/**/*.test.ts', 'test/**/*.test.ts'],
    exclude: ['node_modules/**', 'test/fixtures/**'],
    globalSetup: ['test/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    pool: 'forks',
    env: { APP_ENV: 'dev', LOG_LEVEL: 'silent' },
  },
});
