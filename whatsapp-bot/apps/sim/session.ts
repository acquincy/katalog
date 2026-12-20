/**
 * One simulated phone (KATALOG.md §13.7.3): send text or tap a button as a seller or customer number, then
 * collect the bot's replies from the SimTransport store.
 *
 * I/O is injected (poster, store, clock-free waiting) so tests drive it without a terminal.
 */
import type { SimRecord, SimStore } from '@katalog/notify';
import { resolveTap, tappables, type Tappable } from './render.js';
import {
  buttonReplyMessage,
  inboundEnvelope,
  listReplyMessage,
  postWebhook,
  signEnvelope,
  templateButtonMessage,
  textMessage,
  type SignedRequest,
  type SimNumber,
  type SimUser,
} from './webhook.js';

/** §13.4 seed personas (db/seed/data.ts). */
export const PERSONAS: Record<string, SimUser & { role: 'seller' | 'customer' }> = {
  seller: { role: 'seller', waId: '2348030000001', name: 'Amaka' },
  amaka: { role: 'seller', waId: '2348030000001', name: 'Amaka' },
  mamatobi: { role: 'seller', waId: '2348030000002', name: 'Mama Tobi' },
  customer: { role: 'customer', waId: '2348031234567', name: 'Tunde' },
  tunde: { role: 'customer', waId: '2348031234567', name: 'Tunde' },
  chioma: { role: 'customer', waId: '2348039876543', name: 'Chioma' },
};

/** `--as seller|customer|tunde|2348031234567` -> a user. Any E.164-without-plus number is accepted. */
export function resolvePersona(as: string): SimUser {
  const p = PERSONAS[as.toLowerCase()];
  if (p) return { waId: p.waId, name: p.name };
  if (/^[1-9][0-9]{7,14}$/.test(as)) return { waId: as, name: `Sim ${as.slice(-4)}` };
  throw new Error(`unknown persona "${as}" - use seller, customer, amaka, tunde, chioma, mamatobi or a number like 2348031234567`);
}

export interface SessionDeps {
  number: SimNumber;
  appSecret: string;
  webhookUrl: string;
  store: SimStore;
  post?: (url: string, req: SignedRequest) => Promise<number>;
  /** Wait helper (tests can make it instant). */
  wait?: (ms: number) => Promise<void>;
}

export interface SendOutcome {
  httpStatus: number;
  replies: SimRecord[];
}

export class SimSession {
  constructor(
    readonly user: SimUser,
    private readonly d: SessionDeps,
  ) {}

  /** Bot messages to this user, oldest first. */
  inbox(afterSeq = 0): SimRecord[] {
    return this.d.store.list(afterSeq).filter((r) => r.to.waId === this.user.waId || (this.user.bsuid && r.to.bsuid === this.user.bsuid));
  }

  /** The latest bot message that has something to tap. */
  lastTappable(): SimRecord | undefined {
    return this.inbox()
      .filter((r) => tappables(r).length > 0)
      .at(-1);
  }

  async sendText(text: string, opts: WaitOptions = {}): Promise<SendOutcome> {
    return this.#post([textMessage(this.user, text)], opts);
  }

  /** Tap by index ("2"), id ("var:AMK-P12:V2") or title ("M") on the latest tappable message. */
  async tap(choice: string, opts: WaitOptions = {}): Promise<SendOutcome & { tapped: Tappable }> {
    const rec = this.lastTappable();
    if (!rec) throw new Error('nothing to tap: the bot has not sent buttons or a list to this number yet');
    const t = resolveTap(rec, choice);
    if (!t) throw new Error(`no option "${choice}" on the last message`);
    const msg =
      t.kind === 'button'
        ? buttonReplyMessage(this.user, { id: t.id, title: t.title }, rec.waMessageId)
        : t.kind === 'row'
          ? listReplyMessage(this.user, { id: t.id, title: t.title, ...(t.description ? { description: t.description } : {}) }, rec.waMessageId)
          : templateButtonMessage(this.user, { payload: t.payload, text: t.text }, rec.waMessageId);
    return { ...(await this.#post([msg], opts)), tapped: t };
  }

  async #post(messages: Record<string, unknown>[], opts: WaitOptions): Promise<SendOutcome> {
    const before = this.d.store.list().length;
    const signed = signEnvelope(inboundEnvelope(this.d.number, this.user, messages), this.d.appSecret);
    const httpStatus = await (this.d.post ?? postWebhook)(this.d.webhookUrl, signed);
    if (httpStatus !== 200) return { httpStatus, replies: [] };
    return { httpStatus, replies: await this.waitForReplies(before, opts) };
  }

  /** Poll the store until replies stop arriving (quiet period) or the timeout passes. */
  async waitForReplies(afterSeq: number, opts: WaitOptions = {}): Promise<SimRecord[]> {
    const timeoutMs = opts.timeoutMs ?? 5_000;
    const quietMs = opts.quietMs ?? 700;
    const stepMs = 100;
    const wait = this.d.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    let waited = 0;
    let lastCount = 0;
    let quiet = 0;
    while (waited < timeoutMs) {
      const n = this.inbox(afterSeq).length;
      if (n > 0 && n === lastCount) {
        quiet += stepMs;
        if (quiet >= quietMs) break;
      } else quiet = 0;
      lastCount = n;
      await wait(stepMs);
      waited += stepMs;
      if (opts.until?.(this.inbox(afterSeq))) break;
    }
    return this.inbox(afterSeq);
  }
}

export interface WaitOptions {
  timeoutMs?: number;
  quietMs?: number;
  /** Stop early once this holds (tests). */
  until?: (replies: SimRecord[]) => boolean;
}
