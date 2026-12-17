/**
 * CloudApiTransport contract (§13.7.3): POST /{version}/{phone-number-id}/messages, bearer token, zod-checked
 * responses, Graph errors -> TransportError(httpStatus, metaCode), timeouts -> no status (retryable).
 * Uses undici's MockAgent - no network.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockAgent } from 'undici';
import { TransportError } from '../contract.js';
import { CloudApiTransport, recipientFields } from './cloud.js';
import { SimTransport, MemorySimStore } from './sim.js';
import { createTransport } from './index.js';
import { testConfig } from '@katalog/platform';

const ORIGIN = 'https://graph.facebook.com';
let agent: MockAgent;
let transport: CloudApiTransport;

beforeEach(() => {
  agent = new MockAgent();
  agent.disableNetConnect();
  transport = new CloudApiTransport({ graphVersion: 'v21.0', accessToken: 'test-token-placeholder', dispatcher: agent, timeoutMs: 200 });
});
afterEach(async () => agent.close());

const msg = { phoneNumberId: '100000000000001', to: { waId: '2348031234567' }, body: { type: 'text', text: { body: 'Hi' } }, idempotencyKey: 'k' };

describe('CloudApiTransport', () => {
  it('posts the Graph body and returns the wamid', async () => {
    let seen: { headers: Record<string, string>; body: unknown } | undefined;
    agent
      .get(ORIGIN)
      .intercept({ path: '/v21.0/100000000000001/messages', method: 'POST' })
      .reply((opts) => {
        seen = { headers: opts.headers as Record<string, string>, body: JSON.parse(String(opts.body)) };
        return { statusCode: 200, data: { messaging_product: 'whatsapp', contacts: [{ input: '2348031234567', wa_id: '2348031234567' }], messages: [{ id: 'wamid.ABC' }] } };
      });
    await expect(transport.send(msg)).resolves.toEqual({ waMessageId: 'wamid.ABC' });
    expect(seen!.headers.authorization).toBe('Bearer test-token-placeholder');
    expect(seen!.body).toEqual({ messaging_product: 'whatsapp', recipient_type: 'individual', to: '2348031234567', type: 'text', text: { body: 'Hi' } });
  });

  it('maps a Graph error body to TransportError with Meta code', async () => {
    agent
      .get(ORIGIN)
      .intercept({ path: '/v21.0/100000000000001/messages', method: 'POST' })
      .reply(400, { error: { message: 'Re-engagement message', type: 'OAuthException', code: 131047, error_data: { details: 'more than 24 hours' }, fbtrace_id: 'x' } });
    const err = await transport.send(msg).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TransportError);
    expect(err).toMatchObject({ httpStatus: 400, metaCode: 131047 });
  });

  it('5xx without a Graph body -> httpStatus only', async () => {
    agent.get(ORIGIN).intercept({ path: '/v21.0/100000000000001/messages', method: 'POST' }).reply(503, 'Service Unavailable');
    await expect(transport.send(msg)).rejects.toMatchObject({ httpStatus: 503, metaCode: null });
  });

  it('an unexpected success body is rejected (zod)', async () => {
    agent.get(ORIGIN).intercept({ path: '/v21.0/100000000000001/messages', method: 'POST' }).reply(200, { ok: true });
    await expect(transport.send(msg)).rejects.toMatchObject({ httpStatus: 200, metaCode: null });
  });

  it('a timeout becomes a TransportError with no status (retryable)', async () => {
    agent
      .get(ORIGIN)
      .intercept({ path: '/v21.0/100000000000001/messages', method: 'POST' })
      .reply(200, { messaging_product: 'whatsapp', messages: [{ id: 'wamid.late' }] })
      .delay(1_000);
    await expect(transport.send(msg)).rejects.toMatchObject({ httpStatus: null, metaCode: null });
  });

  it('a network error becomes a TransportError with no status (retryable)', async () => {
    agent.get(ORIGIN).intercept({ path: '/v21.0/100000000000001/messages', method: 'POST' }).replyWithError(new Error('ECONNRESET'));
    await expect(transport.send(msg)).rejects.toMatchObject({ httpStatus: null, metaCode: null });
  });

  it('addresses BSUID-only recipients (F28)', () => {
    expect(recipientFields({ waId: '2348031234567', bsuid: 'NG.x' })).toEqual({ to: '2348031234567' });
    expect(recipientFields({ bsuid: 'NG.x' })).toEqual({ recipient: 'NG.x' });
  });
});

describe('createTransport / SimTransport', () => {
  it('WA_TRANSPORT selects the implementation', () => {
    expect(createTransport(testConfig({ WA_TRANSPORT: 'cloud' })).name).toBe('cloud');
    expect(createTransport(testConfig({ WA_TRANSPORT: 'sim' }), { simStore: new MemorySimStore() }).name).toBe('sim');
  });

  it('SimTransport refuses APP_ENV=prod (§13.7.3)', () => {
    expect(() => new SimTransport({ appEnv: 'prod' })).toThrow(/forbidden when APP_ENV=prod/);
  });

  it('SimTransport records messages and injects faults', async () => {
    const store = new MemorySimStore();
    const sim = new SimTransport({ appEnv: 'dev', store });
    sim.failNext({ httpStatus: 400, metaCode: 130429 });
    await expect(sim.send(msg)).rejects.toMatchObject({ metaCode: 130429 });
    const { waMessageId } = await sim.send(msg);
    expect(store.list()).toEqual([expect.objectContaining({ seq: 1, waMessageId, to: { waId: '2348031234567', bsuid: null }, body: msg.body })]);
    expect(sim.sentTo('2348031234567')).toHaveLength(1);
  });
});
