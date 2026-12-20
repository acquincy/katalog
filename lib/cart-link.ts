import { stockOf, variantPrice } from "./catalog";
import { formatNaira } from "./money";
import type { Product, Variant } from "./types";

/**
 * The customer's picks. Katalog takes no orders and no customer details
 * (IDEA-WP-22-2): the cart is handed to the seller's WhatsApp chat as a
 * message plus a link that shows the same items to whoever opens it.
 */
export type CartLine = { product_id: string; variant_id: string | null; qty: number };

export type CartRow = {
  line: CartLine;
  product: Product;
  variant: Variant | null;
  /** null = the seller does not count stock for this */
  stock: number | null;
  unit: number;
};

const MAX_LINES = 40;
const MAX_QTY = 99;

/** Pairs each line with its product, dropping anything no longer in the shop. */
export function resolveCart(lines: CartLine[], products: Product[]): CartRow[] {
  return lines.flatMap((line) => {
    const product = products.find((p) => p.id === line.product_id);
    if (!product) return [];
    const variant = product.variants.find((v) => v.id === line.variant_id) ?? null;
    if (product.variants.length > 0 && !variant) return [];
    return [
      {
        line,
        product,
        variant,
        stock: stockOf(product, line.variant_id),
        unit: variantPrice(product, variant),
      },
    ];
  });
}

export function cartTotal(rows: CartRow[]): number {
  return rows.reduce((sum, r) => sum + r.unit * r.line.qty, 0);
}

/**
 * The cart as a short piece of a link: "p1-v2x2.p3x1" is two of P1 in option V2
 * and one of P3. Only product codes and quantities go in it, nothing about the customer.
 */
export function encodeCart(rows: CartRow[]): string {
  return rows
    .map((r) => `${r.product.code}${r.variant ? `-${r.variant.code}` : ""}x${r.line.qty}`.toLowerCase())
    .join(".");
}

const ITEM = /^(p\d{1,6})(?:-(v\d{1,4}))?x(\d{1,2})$/;

/** Reads a link made by encodeCart. Anything it does not recognise is skipped. */
export function decodeCart(param: string, products: Product[]): CartLine[] {
  const lines: CartLine[] = [];
  for (const part of param.toLowerCase().split(".").slice(0, MAX_LINES)) {
    const match = ITEM.exec(part);
    if (!match) continue;
    const [, productCode, variantCode, rawQty] = match;
    const qty = Math.min(MAX_QTY, Number(rawQty));
    if (qty < 1) continue;
    const product = products.find((p) => p.code.toLowerCase() === productCode);
    if (!product) continue;
    const variant = variantCode
      ? product.variants.find((v) => v.code.toLowerCase() === variantCode)
      : undefined;
    if (variantCode ? !variant : product.variants.length > 0) continue;
    const variantId = variant?.id ?? null;
    const existing = lines.find((l) => l.product_id === product.id && l.variant_id === variantId);
    if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + qty);
    else lines.push({ product_id: product.id, variant_id: variantId, qty });
  }
  return lines;
}

/** The message that opens in the seller's WhatsApp chat. */
export function cartMessage(shopName: string, rows: CartRow[], cartUrl: string): string {
  const items = rows.map(
    (r) =>
      `${r.line.qty} × ${r.product.name}${r.variant ? ` (${r.variant.name})` : ""} - ${formatNaira(r.unit * r.line.qty)}`,
  );
  return [
    `Hi ${shopName}, I'd like these from your Katalog shop:`,
    "",
    ...items,
    "",
    `Total: ${formatNaira(cartTotal(rows))}`,
    `My cart: ${cartUrl}`,
  ].join("\n");
}
