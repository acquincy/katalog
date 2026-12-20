/**
 * Button / list-row / template quick-reply ID codec - KATALOG.md §8.4 (lines 2676-2699), §8.2 rule 3
 * (persona from the prefix, line 2643), §8.5 (the IDs each message uses).
 *
 * Format: `<domain>:<action>:<ref>[:<arg>]`, ASCII, <= 64 chars (F33), case-sensitive, versionless; handlers
 * ignore unknown trailing args so the format can grow. The §8.4/§8.5 tables also use ref-first ids
 * (`var:AMK-P12:V2`, `qty:AMK-P12:V2:1`, `dec:KT-4821:oos`, `rate:KT-4821:3`) and two-segment ids
 * (`nav:menu`, `sel:products`, `prod:add`); the codec follows the tables. GATE: IDEA-WP-04-4
 *
 * `buildId.*` makes ids; `parseId` turns one back into a typed value or `{ ok: false }` (malformed, unknown
 * prefix, bad ref). Every build -> parse round-trips (ids.test.ts).
 */

export const MAX_ID_LENGTH = 64;

const SHOP = '[A-Z][A-Z0-9]{1,5}';
const PRODUCT = 'P[0-9]{1,6}';
const SHOP_RE = new RegExp(`^${SHOP}$`);
const PRODUCT_RE = new RegExp(`^${PRODUCT}$`);
const PRODUCT_REF_RE = new RegExp(`^(${SHOP})-(${PRODUCT})$`);
const VARIANT_RE = /^V[0-9]{1,3}$/;
const ORDER_RE = /^KT-[0-9]{4,9}$/;
/** Product draft ids (`d01JF7...`) and audit ids: opaque, id-safe. */
const OPAQUE_RE = /^[A-Za-z0-9_-]{1,40}$/;
const LANG_RE = /^[a-z]{2,3}$/;

export interface ProductRef {
  shop: string;
  product: string;
}

export type ParsedId =
  // ---------------------------------------------------------------- customer
  | { domain: 'prd'; action: 'view'; ref: ProductRef }
  | { domain: 'var'; action: 'pick'; ref: ProductRef; variant: string }
  | { domain: 'var'; action: 'list'; ref: ProductRef }
  | { domain: 'qty'; action: 'set'; ref: ProductRef; variant: string; qty: number }
  | { domain: 'qty'; action: 'more'; ref: ProductRef; variant: string }
  | { domain: 'cart'; action: 'checkout' | 'more' | 'edit'; shop: string }
  | { domain: 'cart'; action: 'rm'; ref: ProductRef; variant: string }
  | { domain: 'shop'; action: 'browse'; shop: string }
  | { domain: 'shop'; action: 'page'; shop: string; page: number }
  | { domain: 'rate'; action: 'rate'; order: string; score: 1 | 2 | 3 }
  | { domain: 'pay'; action: 'paid' | 'extend' | 'resend'; order: string }
  // ---------------------------------------------------------------- orders (both personas, by action)
  | { domain: 'ord'; action: OrderAction; order: string }
  | { domain: 'dec'; action: 'reason'; order: string; reason: string }
  // ---------------------------------------------------------------- seller
  | { domain: 'prod'; action: 'save' | 'edit' | 'cancel'; draft: string }
  | { domain: 'prod'; action: 'add' }
  | { domain: 'pe'; action: (typeof PE_ACTIONS)[number]; ref: ProductRef }
  | { domain: 'sp'; action: 'make'; shop: string; product?: string }
  | { domain: 'sel'; action: 'mode'; mode: 'seller' | 'customer' }
  | { domain: 'sel'; action: Exclude<(typeof SEL_ACTIONS)[number], 'mode'> }
  | { domain: 'onb'; action: 'start' }
  | { domain: 'onb'; action: 'name'; choice: string }
  | { domain: 'cmd'; action: 'undo'; auditId: string }
  // ---------------------------------------------------------------- any
  | { domain: 'nav'; action: 'lang'; lang: string }
  | { domain: 'nav'; action: Exclude<(typeof NAV_ACTIONS)[number], 'lang'> };

export type IdDomain = ParsedId['domain'];

export const SELLER_ORDER_ACTIONS = ['confirm', 'decline', 'more', 'dispatch', 'deliver', 'fee'] as const;
export const CUSTOMER_ORDER_ACTIONS = ['cancel', 'received', 'issue'] as const;
/** `ord:view` appears in both `c.my_orders` and `s.order_more` (§8.5): persona = whoever is authorised. */
export const SHARED_ORDER_ACTIONS = ['view'] as const;
export type OrderAction = (typeof SELLER_ORDER_ACTIONS)[number] | (typeof CUSTOMER_ORDER_ACTIONS)[number] | (typeof SHARED_ORDER_ACTIONS)[number];

/** `pe:` actions: §8.4 (`price`, `stock`, `photo`, `del`) plus §8.5 `s.edit_menu` / `s.products` (`name`, `sizes`, `menu`). */
export const PE_ACTIONS = ['price', 'stock', 'photo', 'del', 'name', 'sizes', 'menu'] as const;
/** `sel:` actions: §8.4 (`products`, `orders`, `mode`) plus `settings` for the seller menu row (§8.6). */
export const SEL_ACTIONS = ['products', 'orders', 'mode', 'settings'] as const;
/** `nav:` actions: §8.4 (`menu`, `help`, `human`, `cancel`, `lang`) plus §8.5 `c.menu` row `orders`. */
export const NAV_ACTIONS = ['menu', 'help', 'human', 'cancel', 'lang', 'orders'] as const;

export type IdPersona = 'customer' | 'seller' | 'any';

/** §8.2 rule 3: the prefix (and for `ord:` the action) fixes the persona. */
export function personaOf(id: ParsedId): IdPersona {
  switch (id.domain) {
    case 'prd':
    case 'var':
    case 'qty':
    case 'cart':
    case 'shop':
    case 'rate':
    case 'pay':
      return 'customer';
    case 'ord':
      if ((SELLER_ORDER_ACTIONS as readonly string[]).includes(id.action)) return 'seller';
      if ((CUSTOMER_ORDER_ACTIONS as readonly string[]).includes(id.action)) return 'customer';
      return 'any';
    case 'dec':
    case 'prod':
    case 'pe':
    case 'sp':
    case 'sel':
    case 'onb':
    case 'cmd':
      return 'seller';
    case 'nav':
      return 'any';
  }
}

// ------------------------------------------------------------------------------------------------ build

const productRef = (shop: string, product: string): string => {
  const r = `${shop}-${product}`;
  if (!PRODUCT_REF_RE.test(r)) throw new Error(`bad product ref "${r}"`);
  return r;
};
const check = (v: string, re: RegExp, what: string): string => {
  if (!re.test(v)) throw new Error(`bad ${what} "${v}"`);
  return v;
};
const finish = (id: string): string => {
  if (id.length > MAX_ID_LENGTH || !/^[\x21-\x7e]+$/.test(id)) throw new Error(`id "${id}" breaks §8.4 (ASCII, <= 64)`);
  return id;
};

export const buildId = {
  prdView: (shop: string, product: string) => finish(`prd:view:${productRef(shop, product)}`),
  varPick: (shop: string, product: string, variant: string) => finish(`var:${productRef(shop, product)}:${check(variant, VARIANT_RE, 'variant')}`),
  varList: (shop: string, product: string) => finish(`var:list:${productRef(shop, product)}`),
  qty: (shop: string, product: string, variant: string, qty: number | 'more') => {
    if (qty !== 'more' && !(Number.isInteger(qty) && qty >= 1 && qty <= 99)) throw new Error(`bad qty ${qty}`);
    return finish(`qty:${productRef(shop, product)}:${check(variant, VARIANT_RE, 'variant')}:${qty}`);
  },
  cart: (action: 'checkout' | 'more' | 'edit', shop: string) => finish(`cart:${action}:${check(shop, SHOP_RE, 'shop')}`),
  cartRm: (shop: string, product: string, variant: string) => finish(`cart:rm:${productRef(shop, product)}:${check(variant, VARIANT_RE, 'variant')}`),
  shopBrowse: (shop: string) => finish(`shop:browse:${check(shop, SHOP_RE, 'shop')}`),
  shopPage: (shop: string, page: number) => {
    if (!Number.isInteger(page) || page < 1 || page > 999) throw new Error(`bad page ${page}`);
    return finish(`shop:page:${check(shop, SHOP_RE, 'shop')}:${page}`);
  },
  rate: (order: string, score: 1 | 2 | 3) => finish(`rate:${check(order, ORDER_RE, 'order')}:${score}`),
  pay: (action: 'paid' | 'extend' | 'resend', order: string) => finish(`pay:${action}:${check(order, ORDER_RE, 'order')}`),
  ord: (action: OrderAction, order: string) => finish(`ord:${action}:${check(order, ORDER_RE, 'order')}`),
  dec: (order: string, reason: string) => finish(`dec:${check(order, ORDER_RE, 'order')}:${check(reason, /^[a-z]{2,12}$/, 'reason')}`),
  prod: (action: 'save' | 'edit' | 'cancel', draft: string) => finish(`prod:${action}:${check(draft, OPAQUE_RE, 'draft')}`),
  prodAdd: () => 'prod:add',
  pe: (action: (typeof PE_ACTIONS)[number], shop: string, product: string) => finish(`pe:${action}:${productRef(shop, product)}`),
  sp: (shop: string, product?: string) => finish(`sp:make:${product ? productRef(shop, product) : check(shop, SHOP_RE, 'shop')}`),
  sel: (action: 'products' | 'orders' | 'settings') => `sel:${action}`,
  selMode: (mode: 'seller' | 'customer') => `sel:mode:${mode}`,
  onbStart: () => 'onb:start',
  onbName: (choice: 'ok' | 'edit') => `onb:name:${choice}`,
  cmdUndo: (auditId: string) => finish(`cmd:undo:${check(auditId, OPAQUE_RE, 'audit id')}`),
  nav: (action: 'menu' | 'help' | 'human' | 'cancel' | 'orders') => `nav:${action}`,
  navLang: (lang: string) => `nav:lang:${check(lang, LANG_RE, 'language')}`,
} as const;

// ------------------------------------------------------------------------------------------------ parse

export type ParseIdResult = { ok: true; id: ParsedId } | { ok: false; reason: string };

const bad = (reason: string): ParseIdResult => ({ ok: false, reason });
const good = (id: ParsedId): ParseIdResult => ({ ok: true, id });

function parseRef(s: string | undefined): ProductRef | null {
  const m = s ? PRODUCT_REF_RE.exec(s) : null;
  return m ? { shop: m[1]!, product: m[2]! } : null;
}

/** Decode a §8.4 id. Unknown trailing segments are ignored (forward compatible). Never throws. */
export function parseId(raw: unknown): ParseIdResult {
  if (typeof raw !== 'string' || raw.length === 0) return bad('empty');
  if (raw.length > MAX_ID_LENGTH) return bad('too long');
  if (!/^[\x21-\x7e]+$/.test(raw)) return bad('not ASCII');
  const [domain, a, b, c] = raw.split(':');
  switch (domain) {
    case 'prd': {
      const ref = parseRef(b);
      return a === 'view' && ref ? good({ domain: 'prd', action: 'view', ref }) : bad('prd');
    }
    case 'var': {
      if (a === 'list') {
        const ref = parseRef(b);
        return ref ? good({ domain: 'var', action: 'list', ref }) : bad('var:list');
      }
      const ref = parseRef(a);
      return ref && b && VARIANT_RE.test(b) ? good({ domain: 'var', action: 'pick', ref, variant: b }) : bad('var');
    }
    case 'qty': {
      const ref = parseRef(a);
      if (!ref || !b || !VARIANT_RE.test(b)) return bad('qty');
      if (c === 'more') return good({ domain: 'qty', action: 'more', ref, variant: b });
      if (!c || !/^[0-9]{1,2}$/.test(c)) return bad('qty value');
      const qty = Number(c);
      return qty >= 1 && qty <= 99 ? good({ domain: 'qty', action: 'set', ref, variant: b, qty }) : bad('qty range');
    }
    case 'cart': {
      if (a === 'rm') {
        const ref = parseRef(b);
        return ref && c && VARIANT_RE.test(c) ? good({ domain: 'cart', action: 'rm', ref, variant: c }) : bad('cart:rm');
      }
      if ((a === 'checkout' || a === 'more' || a === 'edit') && b && SHOP_RE.test(b)) return good({ domain: 'cart', action: a, shop: b });
      return bad('cart');
    }
    case 'shop': {
      if (!b || !SHOP_RE.test(b)) return bad('shop');
      if (a === 'browse') return good({ domain: 'shop', action: 'browse', shop: b });
      if (a === 'page' && c && /^[1-9][0-9]{0,2}$/.test(c)) return good({ domain: 'shop', action: 'page', shop: b, page: Number(c) });
      return bad('shop action');
    }
    case 'rate':
      return a && ORDER_RE.test(a) && (b === '1' || b === '2' || b === '3')
        ? good({ domain: 'rate', action: 'rate', order: a, score: Number(b) as 1 | 2 | 3 })
        : bad('rate');
    case 'pay':
      return (a === 'paid' || a === 'extend' || a === 'resend') && b && ORDER_RE.test(b) ? good({ domain: 'pay', action: a, order: b }) : bad('pay');
    case 'ord': {
      const all: readonly string[] = [...SELLER_ORDER_ACTIONS, ...CUSTOMER_ORDER_ACTIONS, ...SHARED_ORDER_ACTIONS];
      return a && all.includes(a) && b && ORDER_RE.test(b) ? good({ domain: 'ord', action: a as OrderAction, order: b }) : bad('ord');
    }
    case 'dec':
      return a && ORDER_RE.test(a) && b && /^[a-z]{2,12}$/.test(b) ? good({ domain: 'dec', action: 'reason', order: a, reason: b }) : bad('dec');
    case 'prod':
      if (a === 'add') return good({ domain: 'prod', action: 'add' });
      return (a === 'save' || a === 'edit' || a === 'cancel') && b && OPAQUE_RE.test(b) ? good({ domain: 'prod', action: a, draft: b }) : bad('prod');
    case 'pe': {
      const ref = parseRef(b);
      return a && (PE_ACTIONS as readonly string[]).includes(a) && ref ? good({ domain: 'pe', action: a as (typeof PE_ACTIONS)[number], ref }) : bad('pe');
    }
    case 'sp': {
      if (a !== 'make' || !b) return bad('sp');
      const ref = parseRef(b);
      if (ref) return good({ domain: 'sp', action: 'make', shop: ref.shop, product: ref.product });
      return SHOP_RE.test(b) ? good({ domain: 'sp', action: 'make', shop: b }) : bad('sp ref');
    }
    case 'sel':
      if (a === 'mode') return b === 'seller' || b === 'customer' ? good({ domain: 'sel', action: 'mode', mode: b }) : bad('sel:mode');
      return a === 'products' || a === 'orders' || a === 'settings' ? good({ domain: 'sel', action: a }) : bad('sel');
    case 'onb':
      if (a === 'start') return good({ domain: 'onb', action: 'start' });
      return a === 'name' && (b === 'ok' || b === 'edit') ? good({ domain: 'onb', action: 'name', choice: b }) : bad('onb');
    case 'cmd':
      return a === 'undo' && b && OPAQUE_RE.test(b) ? good({ domain: 'cmd', action: 'undo', auditId: b }) : bad('cmd');
    case 'nav':
      if (a === 'lang') return b && LANG_RE.test(b) ? good({ domain: 'nav', action: 'lang', lang: b }) : bad('nav:lang');
      return a === 'menu' || a === 'help' || a === 'human' || a === 'cancel' || a === 'orders' ? good({ domain: 'nav', action: a }) : bad('nav');
    default:
      return bad('unknown prefix');
  }
}

/** The shop code a parsed id points at, if any (to authorise seller actions and to resolve customer taps). */
export function shopOf(id: ParsedId): string | null {
  if ('ref' in id && id.ref) return id.ref.shop;
  if ('shop' in id && typeof id.shop === 'string') return id.shop;
  return null;
}

export { PRODUCT_RE, SHOP_RE };
