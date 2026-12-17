/** §13.6 rule 14 / §6.6 error-code -> action table (⚠️ codes unverified: GATE IDEA-WP-03-1). */
import { describe, expect, it } from 'vitest';
import { classifyWaError } from './errors.js';

describe('classifyWaError', () => {
  it.each<[string, number | null, number | null, string, boolean]>([
    ['131047 outside window', 400, 131047, 'switch_to_template', false],
    ['130429 throughput', 400, 130429, 'retry_with_backoff', true],
    ['131056 pair rate limit', 400, 131056, 'retry_with_backoff', true],
    ['131026 undeliverable', 400, 131026, 'drop_and_alert', false],
    ['131048 spam', 400, 131048, 'drop_and_alert', false],
    ['368 policy', 403, 368, 'pause_number', false],
    ['131031 account restricted', 403, 131031, 'pause_number', false],
    ['132000 template params', 400, 132000, 'drop_and_alert', false],
    ['132012 template format', 400, 132012, 'drop_and_alert', false],
    ['HTTP 500', 500, null, 'retry_with_backoff', true],
    ['HTTP 503 with an unknown code', 503, 1, 'retry_with_backoff', true],
    ['HTTP 429', 429, null, 'retry_with_backoff', true],
    ['timeout (no response)', null, null, 'retry_with_backoff', true],
    ['unknown 4xx', 400, 100, 'drop_and_alert', false],
  ])('%s -> %s', (_n, httpStatus, metaCode, action, retryable) => {
    expect(classifyWaError({ httpStatus, metaCode })).toMatchObject({ action, retryable });
  });

  it('marks breakers: 131048 -> shop, 368/131031 -> number; 130429 slows the number', () => {
    expect(classifyWaError({ httpStatus: 400, metaCode: 131048 }).breaker).toBe('shop');
    expect(classifyWaError({ httpStatus: 403, metaCode: 368 }).breaker).toBe('number');
    expect(classifyWaError({ httpStatus: 400, metaCode: 130429 }).slowDownNumber).toBe(true);
  });
});
