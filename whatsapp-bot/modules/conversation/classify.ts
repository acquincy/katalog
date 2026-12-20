/**
 * Pure classification of a normalised inbound message into a router event - KATALOG.md §8.2 (lines 2635-2650),
 * §8.1 (token anywhere in the text), §8.6 (commands), §8.9 (media types).
 */
import type { NormalizedInboundMessage } from '@katalog/wa';
import { bareShopCode, matchGlobalCommand, matchSellerCommand } from './commands.js';
import { parseDeepLink } from './deeplink.js';
import { parseId } from './ids.js';
import type { InboundEvent } from './types.js';

export interface ClassifyOptions {
  /** Model B number: tokens may omit the shop (§8.1 line 2621). */
  shopImplied?: boolean;
}

export function classify(msg: NormalizedInboundMessage, opts: ClassifyOptions = {}): InboundEvent {
  // §8.2 rule 3: interactive button/list replies and template quick-reply buttons carry a §8.4 id.
  if ((msg.type === 'interactive' && msg.interactiveType !== 'nfm_reply') || msg.type === 'button') {
    const rawId = msg.replyId ?? '';
    const r = parseId(rawId);
    return { kind: 'tap', rawId, parsed: r.ok ? r.id : null, ...(msg.replyTitle ? { title: msg.replyTitle } : {}) };
  }
  // §8.2 rule 4: Flow completion.
  if (msg.type === 'interactive' && msg.interactiveType === 'nfm_reply') return { kind: 'flow', token: msg.flowToken ?? null };
  // §8.2 rule 5: native cart (Stage 2).
  if (msg.type === 'order') return { kind: 'native_order' };
  if (msg.type === 'reaction') return { kind: 'reaction' };
  if (msg.type === 'image') {
    const caption = msg.media?.caption ?? msg.text ?? null;
    return { kind: 'image', caption, token: parseDeepLink(caption, opts) };
  }
  if (msg.type === 'text') {
    const text = msg.text ?? '';
    const token = parseDeepLink(text, opts);
    return {
      kind: 'text',
      text,
      token,
      command: matchGlobalCommand(text),
      sellerCommand: matchSellerCommand(text),
      shopCode: token ? null : bareShopCode(text),
    };
  }
  return { kind: 'unsupported', type: msg.type };
}
