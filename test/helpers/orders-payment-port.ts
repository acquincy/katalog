/**
 * Test-only OrdersPaymentPort (WP-05). modules/orders (WP-10/WP-14) owns the real implementation; until it exists
 * the payments worker tests use this SQL stand-in. Test code may write any table; application code may not.
 */
import { sql } from 'kysely';
import { koboFromDb, type Tx } from '@katalog/platform';
import type { OrderFlag, OrdersPaymentPort, PaymentOrderView } from '@katalog/payments';

export class SqlTestOrdersPort implements OrdersPaymentPort {
  /** Set false to simulate "stock gone" on late-payment re-reservation (§9.7 L2). */
  stockAvailable = true;
  readonly calls: Array<{ method: string; args: Record<string, unknown> }> = [];

  async loadOrder(tx: Tx, shopId: string, orderId: string): Promise<PaymentOrderView | null> {
    const r = await tx
      .selectFrom('orders')
      .select(['id', 'shop_id', 'code', 'status', 'total_kobo'])
      .where('shop_id', '=', shopId)
      .where('id', '=', orderId)
      .forUpdate()
      .executeTakeFirst();
    return r ? { id: r.id, shopId: r.shop_id, code: r.code, status: r.status, totalKobo: koboFromDb(r.total_kobo) } : null;
  }

  async markPaid(tx: Tx, p: { shopId: string; orderId: string; from: 'awaiting_payment' | 'expired'; paymentId: string; flags: OrderFlag[] }) {
    this.calls.push({ method: 'markPaid', args: p });
    if (p.from === 'expired' && !this.stockAvailable) return 'stock_gone' as const;
    const r = await tx
      .updateTable('orders')
      .set({ status: 'paid', paid_at: sql<Date>`now()`, flags: addFlagsSql(p.flags), version: sql<number>`version + 1` })
      .where('shop_id', '=', p.shopId)
      .where('id', '=', p.orderId)
      .where('status', '=', p.from)
      .executeTakeFirst();
    return Number(r.numUpdatedRows) === 1 ? ('paid' as const) : ('lost_race' as const);
  }

  async holdForTopUp(tx: Tx, p: { shopId: string; orderId: string; extendMinutes: number; flags: OrderFlag[] }): Promise<void> {
    this.calls.push({ method: 'holdForTopUp', args: p });
    await this.addFlags(tx, p);
  }

  async markRefunded(tx: Tx, p: { shopId: string; orderId: string; from: 'expired'; reason: string }): Promise<boolean> {
    this.calls.push({ method: 'markRefunded', args: p });
    const r = await tx
      .updateTable('orders')
      .set({ status: 'refunded', closed_at: sql<Date>`now()` })
      .where('shop_id', '=', p.shopId)
      .where('id', '=', p.orderId)
      .where('status', '=', p.from)
      .executeTakeFirst();
    return Number(r.numUpdatedRows) === 1;
  }

  async addFlags(tx: Tx, p: { shopId: string; orderId: string; flags: OrderFlag[] }): Promise<void> {
    if (!p.flags.length) return;
    await tx.updateTable('orders').set({ flags: addFlagsSql(p.flags) }).where('shop_id', '=', p.shopId).where('id', '=', p.orderId).execute();
  }
}

const addFlagsSql = (flags: OrderFlag[]) =>
  sql<string[]>`array(select distinct unnest(flags || ${sql.val(flags)}::text[]) order by 1)`;
