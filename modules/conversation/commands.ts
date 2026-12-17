/**
 * Global and seller commands - KATALOG.md §8.6 (lines 2789-2842), §8.2 rules 7 and 9.
 *
 * "Matching is case-insensitive and trims punctuation. Pidgin synonyms are included." Pure functions: the
 * router decides what a command does for the current persona and state.
 */

export type GlobalCommand =
  | 'menu'
  | 'help'
  | 'cancel'
  | 'stop'
  | 'start'
  | 'human'
  | 'my_orders'
  | 'language'
  /** `start shop` / "I want to sell on Katalog" / `[SELL]` (§8.5.2 `s.welcome`, §3.3 J1 entry text). */
  | 'start_shop';

/** Lower-case, fold compatibility chars, drop surrounding punctuation/emoji, collapse spaces. */
export function normaliseCommandText(text: string): string {
  const t = text.normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").trim();
  if (/^\?+$/.test(t)) return '?'; // "?" alone means help (§8.6)
  return t
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// §8.6 table. `start` is a menu synonym, and also clears an opt-out (the router handles that case).
const TABLE: ReadonlyArray<[GlobalCommand, readonly string[]]> = [
  ['menu', ['menu', 'start', 'home', 'wetin i fit do', 'main menu']],
  ['help', ['help', 'how e dey work', '?']],
  ['cancel', ['cancel', 'comot', 'back']],
  ['stop', ['stop', 'unsubscribe']],
  ['human', ['human', 'agent', 'talk to seller', 'i wan talk to person', 'support']],
  ['my_orders', ['my orders', 'my order']],
  ['language', ['english', 'pidgin', 'lang', 'language']],
  ['start_shop', ['start shop', 'start a shop', 'open a shop', 'sell on katalog', 'i want to sell on katalog', 'i want to sell']],
];
const LOOKUP = new Map<string, GlobalCommand>(TABLE.flatMap(([cmd, words]) => words.map((w) => [w, cmd] as const)));

/** The global command a whole message is, or null. "hi" is not a command (it is ambiguous, §8.2 rule 8). */
export function matchGlobalCommand(text: string | null | undefined): GlobalCommand | null {
  if (!text) return null;
  const t = normaliseCommandText(text);
  if (!t || t.length > 40) return null;
  return LOOKUP.get(t) ?? null;
}

/** `start` after `stop` clears the opt-out (§8.6). */
export const isStartWord = (text: string | null | undefined): boolean => !!text && normaliseCommandText(text) === 'start';

// ---------------------------------------------------------------------------------------- seller commands
// §8.6 lines 2829-2832 (rules first; the LLM fallback is WP-09/nlu).
const CMD_PRICE = /^(?:change\s+)?price\s+(P\d{1,6})\s+(?:to\s+)?(.+)$/i;
const CMD_OOS = /^(?:out\s+of\s+stock\s+(P\d{1,6})(?:\s+(\S+))?|(P\d{1,6})(?:\s+(\S+))?\s+(?:don\s+)?finish)$/i;
const CMD_RESTOCK = /^(?:restock|add\s+stock)\s+(P\d{1,6})(?:\s+(\S+))?\s+(\d{1,4})$/i;
const SELLER_PHRASES = [
  'my products',
  'products',
  'orders today',
  'today',
  'orders',
  'my link',
  'pause shop',
  'open shop',
  'delivery fees',
  'settings',
  'my payouts',
  'lock shop',
  'add product',
];
const SELLER_PREFIXES = /^(?:status|make status|edit|change bank|add staff|delete shop|change number|refund|paid|block customer|appeal|export customers|payout|away until)\b/i;

export type SellerCommandKind = 'price' | 'out_of_stock' | 'restock' | 'phrase' | 'other';

/** Does this text look like a §8.6 seller command? (§8.2 rule 7). Execution is WP-09. */
export function matchSellerCommand(text: string | null | undefined): SellerCommandKind | null {
  if (!text) return null;
  const raw = text.normalize('NFKC').trim();
  if (CMD_PRICE.test(raw)) return 'price';
  if (CMD_OOS.test(raw)) return 'out_of_stock';
  if (CMD_RESTOCK.test(raw)) return 'restock';
  const t = normaliseCommandText(raw);
  if (SELLER_PHRASES.includes(t)) return 'phrase';
  if (SELLER_PREFIXES.test(t)) return 'other';
  return null;
}

/** A bare shop code typed on its own ("AMK", "amk") - IDLE accepts a shop code (§7.4 table, line 2350). */
export function bareShopCode(text: string | null | undefined): string | null {
  if (!text) return null;
  const t = text.normalize('NFKC').trim().replace(/^#/, '');
  return /^[A-Za-z][A-Za-z0-9]{1,5}$/.test(t) ? t.toUpperCase() : null;
}

/** A plain quantity typed in CHOOSING_QTY (§7.4: "a number 1-99"; "two"/"2pcs" parsing is WP-11). */
export const isDigitsOnly = (text: string | null | undefined): boolean => !!text && /^\s*\d{1,3}\s*$/.test(text);
