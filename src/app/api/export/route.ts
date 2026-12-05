import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getSession } from "@/lib/auth";
import { currentMonthKey, isValidMonthKey, monthRange } from "@/lib/dates";
import { PAYMENT_LABEL } from "@/lib/payment";
import type { PaymentType } from "@/db/schema";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // evita injeção de fórmulas no Excel
  return `"${s.replace(/"/g, '""')}"`;
};
const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Exporta os pedidos do mês em CSV (abre no Excel / Google Planilhas). */
export async function GET(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const mes = req.nextUrl.searchParams.get("mes");
  const key = isValidMonthKey(mes) ? mes : currentMonthKey();
  const { start, end } = monthRange(key);

  const res = await db.execute(sql`
    SELECT o.number, to_char(o.created_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') AS data,
           o.customer_name, o.phone, o.payment_type, o.installment_count, o.total_cents,
           COALESCE((SELECT SUM(i.amount_cents) FROM installments i WHERE i.order_id = o.id AND i.paid_at IS NOT NULL), 0)
             + COALESCE((SELECT SUM(r.amount_cents) FROM payment_receipts r WHERE r.order_id = o.id), 0) AS paid,
           (SELECT string_agg(oi.product_name, ' | ' ORDER BY oi.position) FROM order_items oi WHERE oi.order_id = o.id) AS produtos,
           o.notes
    FROM orders o
    WHERE o.created_at >= ${start} AND o.created_at < ${end}
    ORDER BY o.created_at`);

  const header = ["Pedido", "Data", "Cliente", "Telefone", "Produtos", "Pagamento", "Parcelas", "Total (R$)", "Pago (R$)", "Em aberto (R$)", "Observação"];
  const lines = res.rows.map((r) => {
    const total = Number(r.total_cents);
    const paid = Number(r.paid);
    return [
      r.number,
      r.data,
      r.customer_name,
      r.phone,
      r.produtos,
      PAYMENT_LABEL[r.payment_type as PaymentType],
      r.installment_count,
      money(total),
      money(paid),
      money(total - paid),
      r.notes ?? "",
    ]
      .map(cell)
      .join(";");
  });

  const csv = "﻿" + [header.map(cell).join(";"), ...lines].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="abatti-faturamento-${key}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
