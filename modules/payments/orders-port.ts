/**
 * The seam between payments and orders (KATALOG.md §9.5 step "CAS awaiting_payment→paid", §7.3, §13.3 rule 2).
 *
 * Only modules/orders writes `orders` and `inventory_reservations` (§6.5 line 1522). The payments worker needs
 * order transitions inside ITS transaction (§9.5 line 3091: payments pending→successful; match; CAS →paid;
 * consume reservations; events; audit; COMMIT), so it calls this port with its `tx`. modules/orders (WP-10/WP-14)
 * implements it on top of `transitionOrder` and registers it with `setOrdersPaymentPort()` at process start.
 *
 * Until then the default port throws NotImplementedError, so payment jobs retry and dead-letter instead of
 * marking anything paid. GATE: IDEA-WP-05-2 (who emits `payment.received`; this port's contract).
 */
import { NotImplementedError, type Kobo, type OrderStatus, type Tx } from '@katalog/platform';
import type { OrderFlag } from './matching.js';

export interface PaymentOrderView {
  id: string;
  shopId: string;
  code: string;
  status: OrderStatus;
  totalKobo: Kobo;
}

export interface OrdersPaymentPort {
  /** Read the order for matching, locked for the rest of the payment transaction (SELECT ... FOR UPDATE). */
  loadOrder(tx: Tx, shopId: string, orderId: string): Promise<PaymentOrderView | null>;

  /**
   * awaiting_payment → paid (E1/O1), or expired → paid when `from = 'expired'` (L1: re-reserve atomically).
   * Effects per §7.3: consume reservations, stock_on_hand -= qty, paid_at, orders.flags += flags, audit_log.
   * MUST NOT emit `payment.received`: the payments module emits exactly one per verified payment (GATE: IDEA-WP-05-2).
   * Returns 'stock_gone' only for from='expired' when re-reservation fails (L2); 'lost_race' when the CAS found
   * another status (the caller rolls back and retries the job).
   */
  markPaid(
    tx: Tx,
    p: { shopId: string; orderId: string; from: 'awaiting_payment' | 'expired'; paymentId: string; flags: OrderFlag[] },
  ): Promise<'paid' | 'stock_gone' | 'lost_race'>;

  /** U1: order stays awaiting_payment; reservations extended by `extendMinutes`; orders.flags += flags. */
  holdForTopUp(tx: Tx, p: { shopId: string; orderId: string; extendMinutes: number; flags: OrderFlag[] }): Promise<void>;

  /** L2: expired → refunded (late payment, stock gone). Returns false if the CAS lost. */
  markRefunded(tx: Tx, p: { shopId: string; orderId: string; from: 'expired'; reason: string }): Promise<boolean>;

  /** Labels only (orders.flags), e.g. 'underpaid' + 'late_payment' on L3 (D-30). */
  addFlags(tx: Tx, p: { shopId: string; orderId: string; flags: OrderFlag[] }): Promise<void>;
}

const notWired = (what: string): never => {
  throw new NotImplementedError(`orders payment port: ${what} (§7.3 transitions)`, 'WP-10');
};

/** Default until modules/orders registers its implementation. */
export const UNWIRED_ORDERS_PORT: OrdersPaymentPort = {
  loadOrder: async () => notWired('loadOrder'),
  markPaid: async () => notWired('markPaid'),
  holdForTopUp: async () => notWired('holdForTopUp'),
  markRefunded: async () => notWired('markRefunded'),
  addFlags: async () => notWired('addFlags'),
};

let current: OrdersPaymentPort = UNWIRED_ORDERS_PORT;

export function setOrdersPaymentPort(port: OrdersPaymentPort | null): void {
  current = port ?? UNWIRED_ORDERS_PORT;
}

export function getOrdersPaymentPort(): OrdersPaymentPort {
  return current;
}
