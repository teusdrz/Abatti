import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Lock, ReceiptText, CircleDot } from "lucide-react";
import { getMonthReport } from "@/lib/queries";
import { currentMonthKey, isValidMonthKey, monthLabel, monthName, shiftMonthKey } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { PAYMENT_LABEL } from "@/lib/payment";
import { CountUp } from "@/components/count-up";
import { EmptyState, OrderListItem, SectionTitle } from "@/components/ui";
import type { PaymentType } from "@/db/schema";

export const metadata: Metadata = { title: "Faturamento" };
export const dynamic = "force-dynamic";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  const current = currentMonthKey();
  const key = isValidMonthKey(sp.mes) && sp.mes <= current ? sp.mes : current;
  const r = await getMonthReport(key);
  const closed = key < current;
  const prevKey = shiftMonthKey(key, -1);
  const nextKey = shiftMonthKey(key, 1);

  return (
    <div className="space-y-8">
      {/* Cabeçalho com seletor de mês */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">Faturamento</p>
          <h1 className="font-serif text-[34px] font-medium capitalize leading-[1.05] tracking-tight sm:text-[40px]">
            {monthLabel(key)}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/faturamento?mes=${prevKey}`} aria-label="Mês anterior" className="btn-outline h-11 w-11 !px-0">
            <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </Link>
          {key < current ? (
            <Link href={`/faturamento?mes=${nextKey}`} aria-label="Próximo mês" className="btn-outline h-11 w-11 !px-0">
              <ChevronRight className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </Link>
          ) : (
            <span className="btn-outline pointer-events-none h-11 w-11 !px-0 opacity-30">
              <ChevronRight className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </span>
          )}
          <a href={`/api/export?mes=${key}`} className="btn-outline h-11 text-[14px]">
            <Download className="h-4 w-4" strokeWidth={1.6} />
            Exportar
          </a>
        </div>
      </div>

      {/* Fechamento */}
      <section className="relative overflow-hidden rounded-[22px] bg-ink p-6 text-white shadow-lift sm:p-8">
        <img
          src="/mark-white.svg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute -bottom-10 right-4 h-52 w-auto opacity-[0.06] sm:right-10 sm:h-64"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] uppercase tracking-[0.24em] text-white/55">Total vendido em {monthName(key)}</p>
          <span className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-white/70">
            {closed ? <Lock className="h-3 w-3" /> : <CircleDot className="h-3 w-3" />}
            {closed ? "Mês fechado" : "Em andamento"}
          </span>
        </div>
        <CountUp cents={r.sales} className="money relative mt-5 block text-[44px] font-medium leading-none sm:text-[60px]" />

        <div className="relative mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-4">
          <Mini label="Pedidos" value={String(r.orders)} />
          <Mini label="Ticket médio" value={formatBRL(r.avgTicket)} />
          <Mini label="Recebido no mês" value={formatBRL(r.received)} />
          <Mini label="A receber (do mês)" value={formatBRL(r.openFromMonth)} />
        </div>
      </section>

      {/* Por forma de pagamento */}
      <section>
        <SectionTitle title="Por forma de pagamento" />
        <div className="card divide-y divide-line/70">
          {(Object.keys(PAYMENT_LABEL) as PaymentType[]).map((t) => {
            const v = r.byType[t] ?? { total: 0, orders: 0 };
            const pct = r.sales ? Math.round((v.total / r.sales) * 100) : 0;
            return (
              <div key={t} className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
                <div>
                  <p className="text-[15px] font-medium">{PAYMENT_LABEL[t]}</p>
                  <p className="text-[13px] text-muted">
                    {v.orders} {v.orders === 1 ? "pedido" : "pedidos"} · {pct}%
                  </p>
                </div>
                <p className="money text-[22px] font-semibold">{formatBRL(v.total)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-8 xl:grid-cols-[1.2fr_1fr] xl:gap-6 [&>*]:min-w-0">
        {/* Pedidos do mês */}
        <section>
          <SectionTitle title={`Pedidos de ${monthName(key)} · ${r.orders}`} />
          <div className="card divide-y divide-line/70 overflow-hidden">
            {r.list.length === 0 ? (
              <EmptyState icon={ReceiptText} title="Nenhum pedido neste mês" />
            ) : (
              r.list.map((o) => <OrderListItem key={o.id} order={o} />)
            )}
          </div>
        </section>

        {/* Histórico */}
        <section>
          <SectionTitle title="Últimos 12 meses" />
          <div className="card overflow-hidden">
            <div className="grid grid-cols-[1.2fr_0.6fr_1fr_1fr] gap-2 border-b border-line/70 px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-muted sm:px-5 sm:text-[11px]">
              <span>Mês</span>
              <span className="text-right">Ped.</span>
              <span className="text-right">Vendido</span>
              <span className="text-right">Recebido</span>
            </div>
            {r.history.length === 0 ? (
              <EmptyState icon={ReceiptText} title="Sem histórico ainda" />
            ) : (
              r.history.map((h) => (
                <Link
                  key={h.month}
                  href={`/faturamento?mes=${h.month}`}
                  className={`grid grid-cols-[1.2fr_0.6fr_1fr_1fr] gap-2 border-b border-line/50 px-4 py-3.5 text-[13px] transition-colors last:border-0 hover:bg-mist/70 sm:px-5 sm:text-[14px] ${
                    h.month === key ? "bg-mist/80 font-medium" : ""
                  }`}
                >
                  <span className="capitalize">{monthName(h.month).slice(0, 3)}/{h.month.slice(2, 4)}</span>
                  <span className="text-right tabular-nums text-neutral-600">{h.orders}</span>
                  <span className="text-right tabular-nums">{formatBRL(h.sales)}</span>
                  <span className="text-right tabular-nums text-neutral-600">{formatBRL(h.received)}</span>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.2em] text-white/45">{label}</p>
      <p className="money mt-1.5 text-[20px] font-medium leading-tight sm:text-[24px]">{value}</p>
    </div>
  );
}
