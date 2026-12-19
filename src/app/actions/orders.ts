"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireSession } from "@/lib/auth";
import { todayYmd } from "@/lib/dates";
import { planInstallments, planOutstandingInstallments } from "@/lib/payment";
import {
  customerUpdateSchema,
  MAX_INSTALLMENTS,
  orderSchema,
  paymentUpdateSchema,
  productItemsUpdateSchema,
  uuidSchema,
  type OrderInput,
  type ProductItemsUpdateInput,
} from "@/lib/validators";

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
          seller: v.seller,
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

export async function updatePaymentAction(
  orderId: string,
  input: { paymentType: string; installmentCount: number; paidCents: number; firstDueDate: string },
): Promise<ActionResult> {
  await requireSession();
  if (!uuidSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido" };

  const parsed = paymentUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const v = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [order] = await tx
        .select({ id: schema.orders.id, totalCents: schema.orders.totalCents })
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .for("update");
      if (!order) return { ok: false as const, error: "Pedido não encontrado" };

      const installments = await tx
        .select({
          id: schema.installments.id,
          number: schema.installments.number,
          amountCents: schema.installments.amountCents,
          paidAt: schema.installments.paidAt,
        })
        .from(schema.installments)
        .where(eq(schema.installments.orderId, orderId))
        .orderBy(asc(schema.installments.paidAt), asc(schema.installments.id))
        .for("update");
      const [receiptTotal] = await tx
        .select({ total: sql<number>`COALESCE(SUM(${schema.paymentReceipts.amountCents}), 0)` })
        .from(schema.paymentReceipts)
        .where(eq(schema.paymentReceipts.orderId, orderId));

      const paidSoFar =
        installments.reduce((sum, i) => sum + (i.paidAt ? i.amountCents : 0), 0) + Number(receiptTotal.total);
      if (v.paidCents < paidSoFar)
        return { ok: false as const, error: "O valor recebido não pode ser menor que o total já registrado" };
      if (v.paidCents > order.totalCents)
        return { ok: false as const, error: "O valor recebido não pode ultrapassar o total do pedido" };

      const balance = order.totalCents - v.paidCents;
      const count = v.paymentType === "A_VISTA" || v.paymentType === "A_COMBINAR" ? 1 : v.installmentCount;
      if (balance > 0 && balance < count)
        return { ok: false as const, error: "Há parcelas demais para o saldo restante" };

      const additionalPayment = v.paidCents - paidSoFar;
      if (additionalPayment > 0) {
        await tx.insert(schema.paymentReceipts).values({
          orderId,
          amountCents: additionalPayment,
        });
      }

      const paidInstallments = installments.filter((i) => i.paidAt);
      for (const [index, installment] of paidInstallments.entries()) {
        await tx
          .update(schema.installments)
          .set({ number: -1_000_000_000 + index })
          .where(eq(schema.installments.id, installment.id));
      }
      for (const [index, installment] of paidInstallments.entries()) {
        await tx
          .update(schema.installments)
          .set({ number: -(index + 1) })
          .where(eq(schema.installments.id, installment.id));
      }

      await tx
        .delete(schema.installments)
        .where(and(eq(schema.installments.orderId, orderId), isNull(schema.installments.paidAt)));

      const plan = planOutstandingInstallments({
        type: v.paymentType,
        totalCents: balance,
        installmentCount: count,
        firstDueDate: v.firstDueDate,
        today: todayYmd(),
      });
      if (plan.length > 0) {
        await tx.insert(schema.installments).values(
          plan.map((p) => ({
            orderId,
            number: p.number,
            amountCents: p.amountCents,
            dueDate: p.dueDate,
            paidAt: null,
          })),
        );
      }

      await tx
        .update(schema.orders)
        .set({
          paymentType: v.paymentType,
          installmentCount: count,
          updatedAt: new Date(),
        })
        .where(eq(schema.orders.id, orderId));

      return { ok: true as const };
    });

    if (!result.ok) return result;
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[updatePayment]", err);
    return { ok: false, error: "Não foi possível atualizar o pagamento. Tente novamente." };
  }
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
  input: { customerName: string; phone: string; seller: string | null; notes?: string },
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
      seller: parsed.data.seller,
      notes: parsed.data.notes || null,
      updatedAt: new Date(),
    })
    .where(eq(schema.orders.id, orderId));
  refresh();
  return { ok: true };
}

export async function updateProductsAction(
  orderId: string,
  input: ProductItemsUpdateInput,
): Promise<ActionResult> {
  await requireSession();
  if (!uuidSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido" };

  const parsed = productItemsUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { items, originalItemIds } = parsed.data;
  const totalCents = items.reduce((sum, item) => sum + item.amountCents, 0);

  try {
    const result = await db.transaction(async (tx) => {
      const [order] = await tx
        .select({
          id: schema.orders.id,
          totalCents: schema.orders.totalCents,
          paymentType: schema.orders.paymentType,
          installmentCount: schema.orders.installmentCount,
        })
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .for("update");
      if (!order) return { ok: false as const, error: "Pedido não encontrado" };

      const existingItems = await tx
        .select({ id: schema.orderItems.id })
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, orderId))
        .orderBy(asc(schema.orderItems.position))
        .for("update");
      if (
        existingItems.length !== originalItemIds.length ||
        existingItems.some((item, index) => item.id !== originalItemIds[index])
      ) {
        return { ok: false as const, error: "A lista de produtos foi alterada. Atualize a página e tente novamente." };
      }
      const existingIds = new Set(existingItems.map((item) => item.id));
      if (items.some((item) => item.id && !existingIds.has(item.id))) {
        return { ok: false as const, error: "A lista de produtos foi alterada. Atualize a página e tente novamente." };
      }
      const submittedIds = new Set(items.flatMap((item) => item.id ? [item.id] : []));

      const paidInstallments = await tx
        .select({
          id: schema.installments.id,
          paidAt: schema.installments.paidAt,
          amountCents: schema.installments.amountCents,
        })
        .from(schema.installments)
        .where(and(eq(schema.installments.orderId, orderId), sql`${schema.installments.paidAt} IS NOT NULL`))
        .orderBy(asc(schema.installments.paidAt), asc(schema.installments.id))
        .for("update");
      const openInstallments = await tx
        .select({
          id: schema.installments.id,
          dueDate: schema.installments.dueDate,
        })
        .from(schema.installments)
        .where(and(eq(schema.installments.orderId, orderId), isNull(schema.installments.paidAt)))
        .orderBy(asc(schema.installments.dueDate), asc(schema.installments.number))
        .for("update");
      const [receiptTotal] = await tx
        .select({ total: sql<number>`COALESCE(SUM(${schema.paymentReceipts.amountCents}), 0)` })
        .from(schema.paymentReceipts)
        .where(eq(schema.paymentReceipts.orderId, orderId));
      const paidCents =
        paidInstallments.reduce((sum, installment) => sum + installment.amountCents, 0) + Number(receiptTotal.total);
      if (totalCents < paidCents) {
        return { ok: false as const, error: "O total dos produtos não pode ser menor que o valor já recebido" };
      }

      const balance = totalCents - paidCents;
      const count = Math.min(
        MAX_INSTALLMENTS,
        balance,
        Math.max(1, openInstallments.length || order.installmentCount),
      );

      for (const item of existingItems) {
        if (!submittedIds.has(item.id)) {
          await tx.delete(schema.orderItems).where(eq(schema.orderItems.id, item.id));
        }
      }

      for (const [position, item] of items.entries()) {
        if (item.id) {
          await tx
            .update(schema.orderItems)
            .set({ productName: item.productName, amountCents: item.amountCents, position })
            .where(and(eq(schema.orderItems.id, item.id), eq(schema.orderItems.orderId, orderId)));
        } else {
          await tx.insert(schema.orderItems).values({
            orderId,
            productName: item.productName,
            amountCents: item.amountCents,
            position,
          });
        }
      }

      if (totalCents !== order.totalCents) {
        if (balance > 0) {
          for (const [index, installment] of paidInstallments.entries()) {
            await tx
              .update(schema.installments)
              .set({ number: -1_000_000_000 + index })
              .where(eq(schema.installments.id, installment.id));
          }
          for (const [index, installment] of paidInstallments.entries()) {
            await tx
              .update(schema.installments)
              .set({ number: -(index + 1) })
              .where(eq(schema.installments.id, installment.id));
          }
        }

        await tx
          .delete(schema.installments)
          .where(and(eq(schema.installments.orderId, orderId), isNull(schema.installments.paidAt)));

        if (balance > 0) {
          const today = todayYmd();
          const plan = planOutstandingInstallments({
            type: order.paymentType,
            totalCents: balance,
            installmentCount: count,
            firstDueDate: openInstallments[0]?.dueDate ?? today,
            today,
          });
          await tx.insert(schema.installments).values(
            plan.map((installment) => ({
              orderId,
              number: installment.number,
              amountCents: installment.amountCents,
              dueDate: installment.dueDate,
              paidAt: null,
            })),
          );
          await tx
            .update(schema.orders)
            .set({ totalCents, installmentCount: count, updatedAt: new Date() })
            .where(eq(schema.orders.id, orderId));
        } else {
          await tx
            .update(schema.orders)
            .set({ totalCents, updatedAt: new Date() })
            .where(eq(schema.orders.id, orderId));
        }
      } else {
        await tx
          .update(schema.orders)
          .set({ updatedAt: new Date() })
          .where(eq(schema.orders.id, orderId));
      }

      return { ok: true as const };
    });

    if (!result.ok) return result;
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[updateProducts]", err);
    return { ok: false, error: "Não foi possível atualizar os produtos. Tente novamente." };
  }
}

export async function deleteOrderAction(orderId: string): Promise<ActionResult> {
  await requireSession();
  if (!uuidSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido" };
  await db.delete(schema.orders).where(eq(schema.orders.id, orderId));
  refresh();
  return { ok: true };
}
