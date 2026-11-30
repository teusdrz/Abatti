import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  CircleCheck,
  Clock3,
  Hourglass,
  ReceiptText,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { getDashboard } from "@/lib/queries";
import { formatBRL, percentDelta } from "@/lib/money";
import { formatShort, formatLongToday, hourInSaoPaulo, monthName, shiftMonthKey } from "@/lib/dates";
import { installmentLabel } from "@/lib/payment";
import { CountUp } from "@/components/count-up";
import { AlertItem } from "@/components/installment-quick";
import { EmptyState, OrderListItem, SectionTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

function greeting() {
  const h = hourInSaoPaulo();
  if (h < 5) return "Boa noite";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

export default async function DashboardPage() {
  const session = await requireSession();
  const d = await getDashboard();
  const delta = percentDelta(d.monthSales, d.prevSales);
  const avg = d.monthOrders ? Math.round(d.monthSales / d.monthOrders) : 0;
  const name = session.username.replace(/^Abatti/i, "") || session.username;
  const alertsCount = d.overdue.length + d.dueSoon.length;

  return (
    <div className="space-y-8 lg:space-y-10">
      <header>
        <p className="eyebrow mb-2 first-letter:uppercase">{formatLongToday()}</p>
        <h1 className="font-serif text-[34px] font-medium leading-[1.05] tracking-tight sm:text-[40px]">
          {greeting()}, {name}.
        </h1>
      </header>

      {/* Faturamento do mês — destaque */}
      <section className="grid gap-4 lg:grid-cols-[1.35fr_1fr] [&>*]:min-w-0">
        <Link
          href="/faturamento"
          className="group relative flex flex-col overflow-hidden rounded-[22px] bg-ink p-6 text-white shadow-lift sm:p-8"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-[0.08]"
            style={{ background: "radial-gradient(closest-side, #fff, transparent)" }}
          />
          <img
            src="/mark-white.svg"
            alt=""
            aria-hidden
            className="pointer-events-none absolute -bottom-10 right-4 h-48 w-auto opacity-[0.06] sm:right-8 sm:h-56"
          />
          <div className="relative flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-[0.24em] text-white/55">
              Faturamento de {monthName(d.monthKey)}
            </p>
            <span className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-white/55">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" />
              ao vivo
            </span>
          </div>
          <CountUp
            cents={d.monthSales}
            className="money relative mt-5 block text-[44px] font-medium leading-none sm:text-[60px]"
          />
          <div className="relative mt-6 space-y-1.5 text-[13px] text-white/60 lg:mt-auto lg:pt-8">
            <p>
              {d.monthOrders} {d.monthOrders === 1 ? "pedido" : "pedidos"}
              <span className="mx-2 text-white/25">·</span>
              Ticket médio {formatBRL(avg)}
            </p>
            {delta !== null && (
              <p className="flex items-center gap-1 text-white/80">
                {delta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {delta > 0 ? "+" : ""}
                {delta}% vs {monthName(shiftMonthKey(d.monthKey, -1))}
              </p>
            )}
          </div>
        </Link>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-4">
          <Stat icon={CircleCheck} label="Recebido no mês" cents={d.monthReceived} />
          <Stat icon={Hourglass} label="A receber" cents={d.openTotal} />
          <Stat
            icon={Clock3}
            label="Em atraso"
            cents={d.overdueTotal}
            note={d.overdueOrders ? `${d.overdueOrders} ${d.overdueOrders === 1 ? "cliente" : "clientes"}` : "tudo em dia"}
            alert={d.overdueTotal > 0}
            className="col-span-2 lg:col-span-1"
          />
        </div>
      </section>

      {/* Alertas */}
      <section>
        <SectionTitle title={`Atenção${alertsCount ? ` · ${alertsCount}` : ""}`} icon={BellRing} href="/pedidos?status=atrasado" hrefLabel="Atrasados" />
        <div className="card divide-y divide-line/70 overflow-hidden">
          {alertsCount === 0 ? (
            <EmptyState icon={Sparkles} title="Tudo em dia" text="Nenhuma parcela atrasada ou vencendo nos próximos dias." />
          ) : (
            <>
              {d.overdue.map((a) => (
                <AlertItem key={a.installmentId} a={a} today={d.today} tone="late" />
              ))}
              {d.dueSoon.map((a) => (
                <AlertItem key={a.installmentId} a={a} today={d.today} tone="soon" />
              ))}
            </>
          )}
        </div>
      </section>

      {/* Listas */}
      <section className="grid gap-8 xl:grid-cols-3 xl:gap-6 [&>*]:min-w-0">
        <div>
          <SectionTitle title="Últimos pagamentos" icon={CircleCheck} />
          <div className="card divide-y divide-line/70 overflow-hidden">
            {d.recentPaid.length === 0 ? (
              <EmptyState icon={CircleCheck} title="Nenhum pagamento ainda" />
            ) : (
              d.recentPaid.map((p) => (
                <Link
                  key={p.installmentId}
                  href={`/pedidos/${p.orderId}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-mist/70 sm:px-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ok/[0.08]">
                    <CircleCheck className="h-[18px] w-[18px] text-ok" strokeWidth={1.6} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{p.customerName}</p>
                    <p className="truncate text-[13px] text-muted">
                      {installmentLabel(p.number, p.installmentCount)} · {formatShort(p.paidAt)}
                    </p>
                  </div>
                  <p className="money shrink-0 text-[18px] font-semibold">{formatBRL(p.amountCents)}</p>
                </Link>
              ))
            )}
          </div>
        </div>

        <div>
          <SectionTitle title="Pendentes" icon={Hourglass} href="/pedidos?status=pendente" />
          <div className="card divide-y divide-line/70 overflow-hidden">
            {d.recentPending.length === 0 ? (
              <EmptyState icon={Hourglass} title="Nada pendente" />
            ) : (
              d.recentPending.map((o) => <OrderListItem key={o.id} order={o} showOpen />)
            )}
          </div>
        </div>

        <div>
          <SectionTitle title="Últimas vendas" icon={ShoppingBag} href="/pedidos" />
          <div className="card divide-y divide-line/70 overflow-hidden">
            {d.recentSales.length === 0 ? (
              <EmptyState icon={ReceiptText} title="Nenhuma venda ainda" text="Toque em + para cadastrar o primeiro pedido." />
            ) : (
              d.recentSales.map((o) => <OrderListItem key={o.id} order={o} />)
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  cents,
  note,
  alert,
  className = "",
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  cents: number;
  note?: string;
  alert?: boolean;
  className?: string;
}) {
  return (
    <div className={`card flex flex-col justify-between p-4 sm:p-5 ${className}`}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] uppercase tracking-[0.14em] text-muted sm:text-[11px] sm:tracking-[0.18em]">{label}</p>
        <Icon className={`h-4 w-4 ${alert ? "text-alert" : "text-neutral-400"}`} strokeWidth={1.6} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <CountUp cents={cents} className={`money text-[clamp(17px,5.6vw,24px)] font-semibold leading-none sm:text-[28px] ${alert ? "text-alert" : ""}`} />
        {note && <span className="text-[12px] text-muted">{note}</span>}
      </div>
    </div>
  );
}
