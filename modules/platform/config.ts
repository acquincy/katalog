/**
 * Configuration - KATALOG.md §13.5.
 *
 * All configuration comes from environment variables, validated at boot by this zod schema.
 * A process with a missing or malformed variable refuses to start (`loadConfig` throws ConfigError,
 * entrypoints print it and exit 1).
 *
 * Test-friendly: `loadConfig(env)` takes any env-like object, and `testConfig(overrides)` returns a
 * valid dev config with obviously-fake placeholder values (never real secrets).
 */
import { z } from 'zod';

export const APP_ENVS = ['dev', 'staging', 'prod'] as const;
export type AppEnv = (typeof APP_ENVS)[number];

const nonEmpty = z.string().trim().min(1, 'is required');
const optionalStr = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));
const numericId = z.string().trim().regex(/^[0-9]+$/, 'must be numeric');
/** "32 random bytes" (§13.5) - accept hex (64 chars) or base64 (44 chars); require >= 32 chars. */
const secret32 = z.string().trim().min(32, 'must be at least 32 characters (32 random bytes, hex or base64)');

const jsonObject = z
  .string()
  .trim()
  .default('{}')
  .transform((s, ctx) => {
    try {
      const v: unknown = JSON.parse(s);
      if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object');
      return v as Record<string, boolean>;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'must be a JSON object, e.g. {"llm_caption_fallback":true}' });
      return z.NEVER;
    }
  });

const csvPhones = z
  .string()
  .trim()
  .optional()
  .transform((s) => (s ? s.split(',').map((p) => p.trim()).filter(Boolean) : []))
  .pipe(z.array(z.string().regex(/^[1-9][0-9]{7,14}$/, 'E.164 without plus, e.g. 2348031234567')));

export const ConfigSchema = z
  .object({
    APP_ENV: z.enum(APP_ENVS),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

    /** postgres://... ; dev only: pglite://<dir> runs in-process Postgres (no Docker; single process). GATE: IDEA-WP-01-9 */
    DATABASE_URL: nonEmpty.regex(/^(postgres(ql)?|pglite):\/\//, 'must be a postgres:// URL (or pglite:// in dev)'),
    /** redis(s)://... ; dev only: memory:// uses the in-memory queue (no Docker; single process). GATE: IDEA-WP-01-9 */
    REDIS_URL: nonEmpty.regex(/^(rediss?|memory):\/\//, 'must be a redis:// or rediss:// URL (or memory:// in dev)'),

    // WhatsApp Cloud API (§5, §13.4 step 2)
    WA_GRAPH_VERSION: nonEmpty.regex(/^v[0-9]+\.[0-9]+$/, 'must look like v21.0 (pinned; bumped by PR)'),
    WA_PHONE_NUMBER_ID: numericId,
    WA_WABA_ID: numericId,
    WA_ACCESS_TOKEN: nonEmpty,
    WA_APP_SECRET: nonEmpty,
    WA_VERIFY_TOKEN: nonEmpty,
    /** cloud = CloudApiTransport; sim = SimTransport (§13.7.3). prod refuses sim. */
    WA_TRANSPORT: z.enum(['cloud', 'sim']).default('cloud'),
    SIM_URL: z.string().trim().default('http://localhost:3100'),

    // Flows (§13.4 step 4) - required outside dev
    FLOW_PRIVATE_KEY_PEM: optionalStr,

    // Payments (§9, §13.4 step 5)
    PAYSTACK_SECRET_KEY: nonEmpty.regex(/^sk_(test|live)_/, 'must start with sk_test_ or sk_live_'),
    PAYSTACK_WEBHOOK_SECRET: optionalStr,
    /** D-29: null-MX domain we control for the pseudonymous customer email Paystack requires (never a real inbox). */
    PAYSTACK_EMAIL_DOMAIN: z
      .string()
      .trim()
      .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/, 'must be a lowercase domain name, e.g. customers.katalog.ng')
      .default('customers.katalog.ng'),
    MONNIFY_API_KEY: optionalStr,
    MONNIFY_SECRET_KEY: optionalStr,
    MONNIFY_CONTRACT_CODE: optionalStr,
    MONNIFY_BASE_URL: optionalStr,

    // Object storage (§13.1) - required outside dev
    R2_ACCOUNT_ID: optionalStr,
    R2_BUCKET: optionalStr,
    R2_ACCESS_KEY_ID: optionalStr,
    R2_SECRET_ACCESS_KEY: optionalStr,
    R2_PUBLIC_BASE_URL: optionalStr,

    // LLM caption fallback (§10.12, §13.6 rule 16)
    LLM_API_KEY: optionalStr,
    LLM_MODEL: optionalStr,
    LLM_DAILY_BUDGET_KOBO: z.coerce.number().int().nonnegative().default(0),

    PIN_PEPPER: secret32,
    ID_HASH_KEY: secret32,

    SENTRY_DSN: optionalStr,
    OTEL_EXPORTER_OTLP_ENDPOINT: optionalStr,

    FEATURE_FLAGS_DEFAULTS: jsonObject,
    /** §13.7.4: staging only messages these numbers; the sender drops anything else. */
    STAGING_RECIPIENT_ALLOWLIST: csvPhones,

    /** Public base URL for status-link redirects (katalog.ng/s/<src>, §8.1). */
    PUBLIC_BASE_URL: z.string().trim().url().default('http://localhost:3000'),
  })
  .superRefine((c, ctx) => {
    const live = c.PAYSTACK_SECRET_KEY.startsWith('sk_live_');
    // §13.5: boot fails if prod and key is not sk_live_, or dev and key is sk_live_.
    // Staging also uses Paystack test mode (§13.7.4), so a live key outside prod is refused.
    if (c.APP_ENV === 'prod' && !live) {
      ctx.addIssue({ code: 'custom', path: ['PAYSTACK_SECRET_KEY'], message: 'prod requires an sk_live_ key' });
    }
    if (c.APP_ENV !== 'prod' && live) {
      ctx.addIssue({ code: 'custom', path: ['PAYSTACK_SECRET_KEY'], message: `${c.APP_ENV} must not use an sk_live_ key` });
    }
    // §13.7.3: APP_ENV=prod refuses to boot with SimTransport.
    if (c.APP_ENV === 'prod' && c.WA_TRANSPORT === 'sim') {
      ctx.addIssue({ code: 'custom', path: ['WA_TRANSPORT'], message: 'prod refuses to boot with the simulator transport' });
    }
    if (c.APP_ENV !== 'dev') {
      if (c.DATABASE_URL.startsWith('pglite://')) {
        ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'pglite:// is for local dev only' });
      }
      if (c.REDIS_URL.startsWith('memory://')) {
        ctx.addIssue({ code: 'custom', path: ['REDIS_URL'], message: 'memory:// is for local dev only' });
      }
      for (const k of ['FLOW_PRIVATE_KEY_PEM', 'R2_ACCOUNT_ID', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'] as const) {
        if (!c[k]) ctx.addIssue({ code: 'custom', path: [k], message: `is required when APP_ENV=${c.APP_ENV}` });
      }
      if (!c.REDIS_URL.startsWith('rediss://')) {
        ctx.addIssue({ code: 'custom', path: ['REDIS_URL'], message: 'must use TLS (rediss://) outside dev' });
      }
    }
  });

export type Config = z.infer<typeof ConfigSchema>;

export class ConfigError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid configuration - refusing to start:\n  - ${issues.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

/** Validate an env-like object. Throws ConfigError listing every problem (never the secret values). */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`));
  }
  return Object.freeze(parsed.data) as Config;
}

/** Placeholder values that satisfy the schema in dev. Not secrets; never valid against real services. */
export const TEST_ENV: Readonly<Record<string, string>> = Object.freeze({
  APP_ENV: 'dev',
  LOG_LEVEL: 'silent',
  DATABASE_URL: 'postgres://katalog:katalog@localhost:5432/katalog',
  REDIS_URL: 'redis://localhost:6379',
  WA_GRAPH_VERSION: 'v21.0',
  WA_PHONE_NUMBER_ID: '100000000000001',
  WA_WABA_ID: '200000000000001',
  WA_ACCESS_TOKEN: 'test-access-token-placeholder',
  WA_APP_SECRET: 'test-app-secret-placeholder',
  WA_VERIFY_TOKEN: 'test-verify-token-placeholder',
  WA_TRANSPORT: 'sim',
  PAYSTACK_SECRET_KEY: 'sk_test_placeholder_not_a_real_key',
  PIN_PEPPER: '0000000000000000000000000000000000000000000000000000000000000000',
  ID_HASH_KEY: '1111111111111111111111111111111111111111111111111111111111111111',
  FEATURE_FLAGS_DEFAULTS: '{}',
});

/** A valid config for tests. Overrides are applied on top of TEST_ENV and re-validated. */
export function testConfig(overrides: Record<string, string | undefined> = {}): Config {
  return loadConfig({ ...TEST_ENV, ...overrides });
}
