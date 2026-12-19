import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, SearchX } from "lucide-react";
import { listOrders } from "@/lib/queries";
import { EmptyState, OrderListItem, PageHeader } from "@/components/ui";
import { isValidYmd } from "@/lib/dates";
import { OrdersFilters } from "./filters";

export const metadata: Metadata = { title: "Pedidos" };
export const dynamic = "force-dynamic";

type SP = Promise<{ q?: string; status?: string; date?: string; page?: string }>;

export default async function OrdersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const status = ["pendente", "atrasado", "pago"].includes(sp.status ?? "") ? sp.status : undefined;
  const date = isValidYmd(sp.date) ? sp.date : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, hasMore } = await listOrders({ q: sp.q, status, date, page });

  const link = (p: number) => {
    const u = new URLSearchParams();
    if (sp.q) u.set("q", sp.q);
    if (status) u.set("status", status);
    if (date) u.set("date", date);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/pedidos${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <PageHeader eyebrow="Vendas" title="Pedidos">
        <Link href="/pedidos/novo" className="btn-primary hidden sm:inline-flex">
          <Plus className="h-[18px] w-[18px]" strokeWidth={1.75} />
          Novo pedido
        </Link>
      </PageHeader>

      <OrdersFilters q={sp.q ?? ""} status={status ?? "todos"} date={date} />

      <div className="card mt-5 divide-y divide-line/70 overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={sp.q || status || date ? "Nenhum pedido encontrado" : "Nenhum pedido ainda"}
            text={sp.q || status || date ? "Tente outro nome, telefone, data ou filtro." : "Cadastre o primeiro pedido para começar."}
          />
        ) : (
          rows.map((o) => <OrderListItem key={o.id} order={o} showOpen={status === "pendente" || status === "atrasado"} />)
        )}
      </div>

      {(page > 1 || hasMore) && (
        <div className="mt-5 flex items-center justify-between">
          {page > 1 ? (
            <Link href={link(page - 1)} className="btn-outline btn-sm">
              <ChevronLeft className="h-4 w-4" /> Anteriores
            </Link>
          ) : (
            <span />
          )}
          <span className="text-[13px] text-muted">Página {page}</span>
          {hasMore ? (
            <Link href={link(page + 1)} className="btn-outline btn-sm">
              Próximos <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
