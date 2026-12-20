import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger, maskPhones, redactDeep } from './logger.js';

describe('logger redaction (§13.5, §13.6 rule 13)', () => {
  it('masks phones to 234803****567', () => {
    expect(maskPhones('from 2348031234567 to 08031234567')).toBe('from 234803****567 to 0803****567');
    expect(maskPhones('order KT-4821 total 3500000')).toBe('order KT-4821 total 3500000');
  });

  it('redacts secrets by key name and masks nested phones', () => {
    const out = redactDeep({
      wa_access_token: 'EAAG...',
      PAYSTACK_SECRET_KEY: 'sk_test_x',
      pin: '1234',
      account_number: '0123456789',
      nested: { to: '2348031234567', authorization: 'Bearer x' },
      list: ['2348039876543'],
    }) as Record<string, unknown>;
    expect(out.wa_access_token).toBe('[REDACTED]');
    expect(out.PAYSTACK_SECRET_KEY).toBe('[REDACTED]');
    expect(out.pin).toBe('[REDACTED]');
    expect(out.account_number).toBe('[REDACTED]');
    expect(out.nested).toEqual({ to: '234803****567', authorization: '[REDACTED]' });
    expect(out.list).toEqual(['234803****543']);
  });

  it('handles cycles', () => {
    const a: Record<string, unknown> = { x: 1 };
    a.self = a;
    expect((redactDeep(a) as Record<string, unknown>).self).toBe('[Circular]');
  });

  it('applies redaction to real log lines', () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk, _enc, cb) {
        lines.push(String(chunk));
        cb();
      },
    });
    const l2 = createLogger({ level: 'info' }, stream);
    l2.info({ evt: 'wa.inbound.received', from: '2348031234567', access_token: 'secret' }, 'msg from 2348031234567');
    const rec = JSON.parse(lines.at(-1)!) as Record<string, unknown>;
    expect(rec.from).toBe('234803****567');
    expect(rec.access_token).toBe('[REDACTED]');
    expect(rec.msg).toBe('msg from 234803****567');
    expect(rec.evt).toBe('wa.inbound.received');
  });
});
