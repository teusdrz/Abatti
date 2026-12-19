import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOrder } from "@/lib/queries";
import { todayYmd } from "@/lib/dates";
import { OrderDetail } from "./order-detail";

export const metadata: Metadata = { title: "Pedido" };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();

  return (
    <OrderDetail
      today={todayYmd()}
      order={{
        id: order.id,
        number: order.number,
        customerName: order.customerName,
        phone: order.phone,
        seller: order.seller,
        notes: order.notes ?? "",
        totalCents: order.totalCents,
        paymentType: order.paymentType,
        installmentCount: order.installmentCount,
        createdAt: order.createdAt.toISOString(),
        items: order.items.map((i) => ({ id: i.id, productName: i.productName, amountCents: i.amountCents })),
        installments: order.installments.map((i) => ({
          id: i.id,
          number: i.number,
          amountCents: i.amountCents,
          dueDate: i.dueDate,
          paidAt: i.paidAt ? i.paidAt.toISOString() : null,
        })),
        receipts: order.paymentReceipts.map((r) => ({
          id: r.id,
          amountCents: r.amountCents,
          paidAt: r.paidAt.toISOString(),
        })),
      }}
    />
  );
}
