import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig, TEST_ENV, testConfig } from './config.js';

const prodEnv = {
  ...TEST_ENV,
  APP_ENV: 'prod',
  WA_TRANSPORT: 'cloud',
  REDIS_URL: 'rediss://redis.example:6380',
  PAYSTACK_SECRET_KEY: 'sk_live_placeholder',
  FLOW_PRIVATE_KEY_PEM: '-----BEGIN PRIVATE KEY-----placeholder',
  R2_ACCOUNT_ID: 'acc',
  R2_BUCKET: 'bucket',
  R2_ACCESS_KEY_ID: 'id',
  R2_SECRET_ACCESS_KEY: 'secret',
};

const issuesOf = (env: Record<string, string | undefined>): string[] => {
  try {
    loadConfig(env);
    return [];
  } catch (e) {
    if (e instanceof ConfigError) return e.issues;
    throw e;
  }
};

describe('config (§13.5)', () => {
  it('accepts the test placeholder environment and applies defaults', () => {
    const c = testConfig();
    expect(c.APP_ENV).toBe('dev');
    expect(c.PORT).toBe(3000);
    expect(c.FEATURE_FLAGS_DEFAULTS).toEqual({});
    expect(c.STAGING_RECIPIENT_ALLOWLIST).toEqual([]);
  });

  it('refuses to start when a required variable is missing, naming every problem', () => {
    const { WA_APP_SECRET: _a, DATABASE_URL: _b, ...rest } = TEST_ENV;
    const issues = issuesOf(rest);
    expect(issues.some((i) => i.startsWith('WA_APP_SECRET'))).toBe(true);
    expect(issues.some((i) => i.startsWith('DATABASE_URL'))).toBe(true);
    expect(() => loadConfig(rest)).toThrow(/refusing to start/);
  });

  it('never echoes secret values in the error', () => {
    try {
      loadConfig({ ...TEST_ENV, PIN_PEPPER: 'short-secret-value' });
      expect.unreachable();
    } catch (e) {
      expect((e as Error).message).toContain('PIN_PEPPER');
      expect((e as Error).message).not.toContain('short-secret-value');
    }
  });

  it('rejects malformed values', () => {
    expect(issuesOf({ ...TEST_ENV, APP_ENV: 'production' }).some((i) => i.startsWith('APP_ENV'))).toBe(true);
    expect(issuesOf({ ...TEST_ENV, WA_GRAPH_VERSION: '21' }).some((i) => i.startsWith('WA_GRAPH_VERSION'))).toBe(true);
    expect(issuesOf({ ...TEST_ENV, WA_PHONE_NUMBER_ID: 'abc' }).some((i) => i.startsWith('WA_PHONE_NUMBER_ID'))).toBe(true);
    expect(issuesOf({ ...TEST_ENV, FEATURE_FLAGS_DEFAULTS: '[1]' }).some((i) => i.startsWith('FEATURE_FLAGS_DEFAULTS'))).toBe(true);
    expect(issuesOf({ ...TEST_ENV, STAGING_RECIPIENT_ALLOWLIST: '+2348031234567' }).length).toBeGreaterThan(0);
  });

  it('Paystack key rules: prod needs sk_live_, dev/staging refuse sk_live_', () => {
    expect(issuesOf(prodEnv)).toEqual([]);
    expect(issuesOf({ ...prodEnv, PAYSTACK_SECRET_KEY: 'sk_test_x' }).some((i) => i.startsWith('PAYSTACK_SECRET_KEY'))).toBe(true);
    expect(issuesOf({ ...TEST_ENV, PAYSTACK_SECRET_KEY: 'sk_live_x' }).some((i) => i.startsWith('PAYSTACK_SECRET_KEY'))).toBe(true);
  });

  it('PAYSTACK_EMAIL_DOMAIN defaults to customers.katalog.ng and must be a domain (D-29)', () => {
    expect(testConfig().PAYSTACK_EMAIL_DOMAIN).toBe('customers.katalog.ng');
    expect(testConfig({ PAYSTACK_EMAIL_DOMAIN: 'pay.katalog.test' }).PAYSTACK_EMAIL_DOMAIN).toBe('pay.katalog.test');
    expect(issuesOf({ ...TEST_ENV, PAYSTACK_EMAIL_DOMAIN: 'not a domain' }).some((i) => i.startsWith('PAYSTACK_EMAIL_DOMAIN'))).toBe(true);
    expect(issuesOf({ ...TEST_ENV, PAYSTACK_EMAIL_DOMAIN: 'a@b.ng' }).some((i) => i.startsWith('PAYSTACK_EMAIL_DOMAIN'))).toBe(true);
  });

  it('prod refuses the simulator transport and dev-only backends', () => {
    expect(issuesOf({ ...prodEnv, WA_TRANSPORT: 'sim' }).some((i) => i.startsWith('WA_TRANSPORT'))).toBe(true);
    expect(issuesOf({ ...prodEnv, DATABASE_URL: 'pglite://.data/pglite' }).some((i) => i.startsWith('DATABASE_URL'))).toBe(true);
    expect(issuesOf({ ...prodEnv, REDIS_URL: 'memory://' }).some((i) => i.startsWith('REDIS_URL'))).toBe(true);
    expect(issuesOf({ ...prodEnv, REDIS_URL: 'redis://plain:6379' }).some((i) => i.startsWith('REDIS_URL'))).toBe(true);
  });

  it('staging/prod require Flow keys and R2', () => {
    const { FLOW_PRIVATE_KEY_PEM: _f, R2_BUCKET: _r, ...rest } = prodEnv;
    const issues = issuesOf(rest);
    expect(issues.some((i) => i.startsWith('FLOW_PRIVATE_KEY_PEM'))).toBe(true);
    expect(issues.some((i) => i.startsWith('R2_BUCKET'))).toBe(true);
  });

  it('dev accepts the Docker-less backends', () => {
    expect(testConfig({ DATABASE_URL: 'pglite://.data/pglite', REDIS_URL: 'memory://' }).REDIS_URL).toBe('memory://');
  });
});

describe('.env.example', () => {
  it('lists every config variable, holds placeholders only, and validates in dev', async () => {
    const { readFileSync } = await import('node:fs');
    const { parse } = await import('dotenv');
    const { ConfigSchema } = await import('./config.js');
    const env = parse(readFileSync(new URL('../../.env.example', import.meta.url)));
    expect(Object.keys(env).sort()).toEqual(Object.keys(ConfigSchema.shape).sort());
    expect(() => loadConfig(env)).not.toThrow();
    expect(env.PAYSTACK_SECRET_KEY!.startsWith('sk_live_')).toBe(false);
    for (const k of ['WA_ACCESS_TOKEN', 'WA_APP_SECRET', 'WA_VERIFY_TOKEN', 'PIN_PEPPER', 'ID_HASH_KEY']) {
      expect(env[k], k).toMatch(/replace/);
    }
  });
});
