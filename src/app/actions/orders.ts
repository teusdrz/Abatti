"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireSession } from "@/lib/auth";
import { todayYmd } from "@/lib/dates";
import { planInstallments } from "@/lib/payment";
import { customerUpdateSchema, orderSchema, uuidSchema, type OrderInput } from "@/lib/validators";

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string; field?: string };

function refresh() {
  revalidatePath("/", "layout");
}

export async function createOrderAction(input: OrderInput): Promise<ActionResult<{ id: string }>> {
  await requireSession();

  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue?.message ?? "Dados inválidos", field: issue?.path.join(".") };
  }
  const v = parsed.data;
  const today = todayYmd();
  const totalCents = v.items.reduce((a, i) => a + i.amountCents, 0);
  const installmentCount = v.paymentType === "A_VISTA" || v.paymentType === "A_COMBINAR" ? 1 : v.installmentCount;
  const downPaymentCents = v.paymentType === "ENTRADA_PARCELADO" ? v.downPaymentCents : 0;
  const firstDueDate = v.firstDueDate < today && v.paymentType !== "A_VISTA" ? today : v.firstDueDate;

  const plan = planInstallments({
    type: v.paymentType,
    totalCents,
    installmentCount,
    downPaymentCents,
    firstDueDate,
    firstPaidNow: v.firstPaidNow,
    today,
  });

  try {
    const id = await db.transaction(async (tx) => {
      const now = new Date();
      const [order] = await tx
        .insert(schema.orders)
        .values({
          customerName: v.customerName,
          phone: v.phone,
          notes: v.notes || null,
          totalCents,
          paymentType: v.paymentType,
          installmentCount,
          downPaymentCents,
        })
        .returning({ id: schema.orders.id });

      await tx.insert(schema.orderItems).values(
        v.items.map((it, idx) => ({
          orderId: order.id,
          productName: it.productName,
          amountCents: it.amountCents,
          position: idx,
        })),
      );

      await tx.insert(schema.installments).values(
        plan.map((p) => ({
          orderId: order.id,
          number: p.number,
          amountCents: p.amountCents,
          dueDate: p.dueDate,
          paidAt: p.paidNow ? now : null,
        })),
      );
      return order.id;
    });

    refresh();
    return { ok: true, data: { id } };
  } catch (err) {
    console.error("[createOrder]", err);
    return { ok: false, error: "Não foi possível salvar o pedido. Tente novamente." };
  }
}

export async function toggleInstallmentAction(installmentId: string): Promise<ActionResult> {
  await requireSession();
  if (!uuidSchema.safeParse(installmentId).success) return { ok: false, error: "Parcela inválida" };

  const [row] = await db
    .update(schema.installments)
    .set({
      paidAt: sql`CASE WHEN ${schema.installments.paidAt} IS NULL THEN now() ELSE NULL END`,
    })
    .where(eq(schema.installments.id, installmentId))
    .returning({ orderId: schema.installments.orderId });

  if (!row) return { ok: false, error: "Parcela não encontrada" };
  await db
    .update(schema.orders)
    .set({ updatedAt: new Date() })
    .where(eq(schema.orders.id, row.orderId));
  refresh();
  return { ok: true };
}

export async function payAllAction(orderId: string): Promise<ActionResult> {
  await requireSession();
  if (!uuidSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido" };
  await db
    .update(schema.installments)
    .set({ paidAt: new Date() })
    .where(and(eq(schema.installments.orderId, orderId), isNull(schema.installments.paidAt)));
  refresh();
  return { ok: true };
}

export async function updateCustomerAction(
  orderId: string,
  input: { customerName: string; phone: string; notes?: string },
): Promise<ActionResult> {
  await requireSession();
  if (!uuidSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido" };
  const parsed = customerUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  await db
    .update(schema.orders)
    .set({
      customerName: parsed.data.customerName,
      phone: parsed.data.phone,
      notes: parsed.data.notes || null,
      updatedAt: new Date(),
    })
    .where(eq(schema.orders.id, orderId));
  refresh();
  return { ok: true };
}

export async function deleteOrderAction(orderId: string): Promise<ActionResult> {
  await requireSession();
  if (!uuidSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido" };
  await db.delete(schema.orders).where(eq(schema.orders.id, orderId));
  refresh();
  return { ok: true };
}
