import type { Metadata } from "next";
import { todayYmd } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { NewOrderForm } from "./new-order-form";

export const metadata: Metadata = { title: "Novo pedido" };
export const dynamic = "force-dynamic";

export default function NewOrderPage() {
  return (
    <div>
      <PageHeader eyebrow="Cadastro" title="Novo pedido" />
      <NewOrderForm today={todayYmd()} />
    </div>
  );
}
