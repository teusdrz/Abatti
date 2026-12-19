import "server-only";
import { asc, eq, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { PaymentType } from "@/db/schema";
import { addDaysYmd, monthRange, shiftMonthKey, todayYmd } from "./dates";

export type OrderStatus = "pago" | "pendente" | "atrasado";

export type OrderRow = {
  id: string;
  number: number;
  customerName: string;
  phone: string;
  totalCents: number;
  paymentType: PaymentType;
  installmentCount: number;
  createdAt: Date;
  paidCents: number;
  openCents: number;
  overdueCount: number;
  nextDue: string | null;
  firstProduct: string | null;
  itemCount: number;
  status: OrderStatus;
};

const n = (v: unknown) => Number(v ?? 0);

function mapOrderRow(r: Record<string, unknown>): OrderRow {
  const openCents = n(r.open_cents);
  const overdueCount = n(r.overdue_count);
  return {
    id: String(r.id),
    number: n(r.number),
    customerName: String(r.customer_name),
    phone: String(r.phone),
    totalCents: n(r.total_cents),
    paymentType: r.payment_type as PaymentType,
    installmentCount: n(r.installment_count),
    createdAt: new Date(r.created_at as string),
    paidCents: n(r.paid_cents),
    openCents,
    overdueCount,
    nextDue: (r.next_due as string | null) ?? null,
    firstProduct: (r.first_product as string | null) ?? null,
    itemCount: n(r.item_count),
    status: openCents === 0 ? "pago" : overdueCount > 0 ? "atrasado" : "pendente",
  };
}

/** SELECT base de pedidos com totais pagos/em aberto e status calculado. */
function ordersBase(today: string) {
  return sql`
    SELECT o.id, o.number, o.customer_name, o.phone, o.total_cents, o.payment_type,
           o.installment_count, o.created_at,
           COALESCE((SELECT SUM(i.amount_cents) FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NOT NULL), 0)
             + COALESCE((SELECT SUM(r.amount_cents) FROM payment_receipts r WHERE r.order_id = o.id), 0) AS paid_cents,
           COALESCE((SELECT SUM(i.amount_cents) FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL), 0) AS open_cents,
           (SELECT COUNT(*) FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL AND i.due_date < ${today}::date) AS overdue_count,
           (SELECT to_char(MIN(i.due_date), 'YYYY-MM-DD') FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL) AS next_due,
           (SELECT oi.product_name FROM order_items oi WHERE oi.order_id = o.id ORDER BY oi.position LIMIT 1) AS first_product,
           (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
    FROM orders o`;
}

/* ------------------------------------------------------------------ */
/* Painel inicial                                                      */
/* ------------------------------------------------------------------ */

export type AlertRow = {
  installmentId: string;
  orderId: string;
  orderNumber: number;
  customerName: string;
  phone: string;
  number: number;
  installmentCount: number;
  amountCents: number;
  dueDate: string;
};

export type PaymentRow = AlertRow & { paidAt: Date };

function mapAlert(r: Record<string, unknown>): AlertRow {
  return {
    installmentId: String(r.installment_id),
    orderId: String(r.order_id),
    orderNumber: n(r.order_number),
    customerName: String(r.customer_name),
    phone: String(r.phone),
    number: n(r.number),
    installmentCount: n(r.installment_count),
    amountCents: n(r.amount_cents),
    dueDate: String(r.due_date),
  };
}

const installmentSelect = sql`
  SELECT i.id AS installment_id, i.order_id, o.number AS order_number, o.customer_name, o.phone,
         i.number, o.installment_count, i.amount_cents, to_char(i.due_date, 'YYYY-MM-DD') AS due_date, i.paid_at
  FROM installments i JOIN orders o ON o.id = i.order_id`;

export async function getDashboard() {
  const today = todayYmd();
  const monthKey = today.slice(0, 7);
  const { start, end } = monthRange(monthKey);
  const prev = monthRange(shiftMonthKey(monthKey, -1));
  const soon = addDaysYmd(today, 5);

  const [totals, overdue, dueSoon, recentPaid, recentPending, recentSales] = await Promise.all([
    db.execute(sql`
      SELECT
        (SELECT COALESCE(SUM(total_cents),0) FROM orders WHERE created_at >= ${start} AND created_at < ${end}) AS month_sales,
        (SELECT COUNT(*) FROM orders WHERE created_at >= ${start} AND created_at < ${end}) AS month_orders,
        (SELECT COALESCE(SUM(total_cents),0) FROM orders WHERE created_at >= ${prev.start} AND created_at < ${prev.end}) AS prev_sales,
        ((SELECT COALESCE(SUM(amount_cents),0) FROM installments WHERE paid_at >= ${start} AND paid_at < ${end})
          + (SELECT COALESCE(SUM(amount_cents),0) FROM payment_receipts WHERE paid_at >= ${start} AND paid_at < ${end})) AS month_received,
        (SELECT COALESCE(SUM(amount_cents),0) FROM installments WHERE paid_at IS NULL) AS open_total,
        (SELECT COALESCE(SUM(amount_cents),0) FROM installments WHERE paid_at IS NULL AND due_date < ${today}::date) AS overdue_total,
        (SELECT COUNT(DISTINCT order_id) FROM installments WHERE paid_at IS NULL AND due_date < ${today}::date) AS overdue_orders
    `),
    db.execute(sql`${installmentSelect}
      WHERE i.paid_at IS NULL AND i.due_date < ${today}::date
      ORDER BY i.due_date ASC LIMIT 8`),
    db.execute(sql`${installmentSelect}
      WHERE i.paid_at IS NULL AND i.due_date >= ${today}::date AND i.due_date <= ${soon}::date
      ORDER BY i.due_date ASC LIMIT 8`),
    db.execute(sql`${installmentSelect}
      WHERE i.paid_at IS NOT NULL
      UNION ALL
      SELECT r.id AS installment_id, r.order_id, o.number AS order_number, o.customer_name, o.phone,
             -1 AS number, o.installment_count, r.amount_cents,
             to_char(r.paid_at::date, 'YYYY-MM-DD') AS due_date, r.paid_at
      FROM payment_receipts r JOIN orders o ON o.id = r.order_id
      ORDER BY paid_at DESC LIMIT 6`),
    db.execute(sql`${ordersBase(today)}
      WHERE EXISTS (SELECT 1 FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL)
      ORDER BY o.created_at DESC LIMIT 6`),
    db.execute(sql`${ordersBase(today)}
      ORDER BY o.created_at DESC LIMIT 6`),
  ]);

  const t = totals.rows[0] as Record<string, unknown>;
  return {
    today,
    monthKey,
    monthSales: n(t.month_sales),
    monthOrders: n(t.month_orders),
    prevSales: n(t.prev_sales),
    monthReceived: n(t.month_received),
    openTotal: n(t.open_total),
    overdueTotal: n(t.overdue_total),
    overdueOrders: n(t.overdue_orders),
    overdue: overdue.rows.map(mapAlert),
    dueSoon: dueSoon.rows.map(mapAlert),
    recentPaid: recentPaid.rows.map((r) => ({
      ...mapAlert(r),
      paidAt: new Date(r.paid_at as string),
    })) as PaymentRow[],
    recentPending: recentPending.rows.map(mapOrderRow),
    recentSales: recentSales.rows.map(mapOrderRow),
  };
}

/* ------------------------------------------------------------------ */
/* Lista de pedidos                                                    */
/* ------------------------------------------------------------------ */

export const PAGE_SIZE = 20;

export async function listOrders(opts: { q?: string; status?: string; date?: string; page?: number }) {
  const today = todayYmd();
  const page = Math.max(1, opts.page ?? 1);
  const q = (opts.q ?? "").trim().slice(0, 80);

  const where: SQL[] = [];
  if (opts.date) {
    where.push(
      sql`o.created_at >= (${opts.date}::date::timestamp AT TIME ZONE 'America/Sao_Paulo')
          AND o.created_at < ((${opts.date}::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')`,
    );
  }
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const digits = q.replace(/\D/g, "");
    const parts: SQL[] = [
      sql`o.customer_name ILIKE ${like}`,
      sql`EXISTS (SELECT 1 FROM order_items x WHERE x.order_id = o.id AND x.product_name ILIKE ${like})`,
    ];
    if (digits.length >= 3) parts.push(sql`regexp_replace(o.phone, '\\D', '', 'g') LIKE ${`%${digits}%`}`);
    if (/^#?\d{1,9}$/.test(q)) parts.push(sql`o.number = ${Number(q.replace("#", ""))}`);
    where.push(sql`(${sql.join(parts, sql` OR `)})`);
  }
  if (opts.status === "pago")
    where.push(sql`NOT EXISTS (SELECT 1 FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL)`);
  if (opts.status === "pendente")
    where.push(
      sql`EXISTS (SELECT 1 FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL)
          AND NOT EXISTS (SELECT 1 FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL AND i.due_date < ${today}::date)`,
    );
  if (opts.status === "atrasado")
    where.push(
      sql`EXISTS (SELECT 1 FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NULL AND i.due_date < ${today}::date)`,
    );
  const whereSql = where.length ? sql`WHERE ${sql.join(where, sql` AND `)}` : sql.empty();

  const res = await db.execute(sql`
    ${ordersBase(today)}
    ${whereSql}
    ORDER BY o.created_at DESC
    LIMIT ${PAGE_SIZE + 1} OFFSET ${(page - 1) * PAGE_SIZE}`);

  const rows = res.rows.map(mapOrderRow);
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE, page };
}

/* ------------------------------------------------------------------ */
/* Detalhe                                                             */
/* ------------------------------------------------------------------ */

export async function getOrder(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.id, id),
    with: {
      items: { orderBy: asc(schema.orderItems.position) },
      installments: { orderBy: asc(schema.installments.number) },
      paymentReceipts: { orderBy: asc(schema.paymentReceipts.paidAt) },
    },
  });
  return order ?? null;
}

/* ------------------------------------------------------------------ */
/* Faturamento mensal                                                  */
/* ------------------------------------------------------------------ */

export async function getMonthReport(monthKey: string) {
  const today = todayYmd();
  const { start, end } = monthRange(monthKey);
  const historyStart = monthRange(shiftMonthKey(monthKey, -11)).start;

  const [summary, byType, history, received, orderRows] = await Promise.all([
    db.execute(sql`
      SELECT COALESCE(SUM(total_cents),0) AS sales, COUNT(*) AS orders,
             COUNT(DISTINCT lower(customer_name)) AS customers
      FROM orders WHERE created_at >= ${start} AND created_at < ${end}`),
    db.execute(sql`
      SELECT payment_type, COALESCE(SUM(total_cents),0) AS total, COUNT(*) AS orders
      FROM orders WHERE created_at >= ${start} AND created_at < ${end}
      GROUP BY payment_type`),
    db.execute(sql`
      WITH s AS (
        SELECT to_char(created_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') AS m,
               SUM(total_cents) AS sales, COUNT(*) AS orders
        FROM orders WHERE created_at >= ${historyStart} AND created_at < ${end} GROUP BY 1
      ), r AS (
        SELECT to_char(paid_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') AS m,
               SUM(amount_cents) AS received
        FROM (
          SELECT paid_at, amount_cents FROM installments WHERE paid_at >= ${historyStart} AND paid_at < ${end}
          UNION ALL
          SELECT paid_at, amount_cents FROM payment_receipts WHERE paid_at >= ${historyStart} AND paid_at < ${end}
        ) receipts
        GROUP BY 1
      )
      SELECT COALESCE(s.m, r.m) AS m, COALESCE(s.sales,0) AS sales, COALESCE(s.orders,0) AS orders,
             COALESCE(r.received,0) AS received
      FROM s FULL OUTER JOIN r ON r.m = s.m
      ORDER BY 1 DESC`),
    db.execute(sql`
      SELECT (SELECT COALESCE(SUM(amount_cents),0) FROM installments WHERE paid_at >= ${start} AND paid_at < ${end})
           + (SELECT COALESCE(SUM(amount_cents),0) FROM payment_receipts WHERE paid_at >= ${start} AND paid_at < ${end}) AS received`),
    db.execute(sql`
      ${ordersBase(today)}
      WHERE o.created_at >= ${start} AND o.created_at < ${end}
      ORDER BY o.created_at DESC LIMIT 500`),
  ]);

  const s = summary.rows[0] as Record<string, unknown>;
  const orders = orderRows.rows.map(mapOrderRow);
  const sales = n(s.sales);
  const count = n(s.orders);
  return {
    monthKey,
    sales,
    orders: count,
    customers: n(s.customers),
    avgTicket: count ? Math.round(sales / count) : 0,
    received: n((received.rows[0] as Record<string, unknown>).received),
    openFromMonth: orders.reduce((acc, o) => acc + o.openCents, 0),
    byType: Object.fromEntries(
      byType.rows.map((r) => [r.payment_type as string, { total: n(r.total), orders: n(r.orders) }]),
    ) as Partial<Record<PaymentType, { total: number; orders: number }>>,
    history: history.rows.map((r) => ({
      month: String(r.m),
      sales: n(r.sales),
      orders: n(r.orders),
      received: n(r.received),
    })),
    list: orders,
  };
}
