import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { OrderRow, OrderStatus } from "@/lib/queries";
import { formatBRL } from "@/lib/money";
import { formatShort } from "@/lib/dates";

const STATUS: Record<OrderStatus, { label: string; dot: string; text: string; bg: string }> = {
  pago: { label: "Pago", dot: "bg-ok", text: "text-ok", bg: "bg-ok/[0.07]" },
  pendente: { label: "Pendente", dot: "bg-neutral-400", text: "text-neutral-600", bg: "bg-black/[0.04]" },
  atrasado: { label: "Atrasado", dot: "bg-alert", text: "text-alert", bg: "bg-alert/[0.07]" },
};

export function StatusBadge({ status, className = "" }: { status: OrderStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium uppercase tracking-[0.08em] ${s.bg} ${s.text} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-9">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-serif text-[34px] font-medium leading-[1.05] tracking-tight sm:text-[40px]">
          {title}
        </h1>
      </div>
      {children}
    </div>
  );
}

export function SectionTitle({
  title,
  href,
  hrefLabel = "Ver todos",
  icon: Icon,
}: {
  title: string;
  href?: string;
  hrefLabel?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-3 flex items-center justify-between px-1">
      <h2 className="flex items-center gap-2 text-[13px] font-medium uppercase tracking-[0.16em] text-neutral-700">
        {Icon && <Icon className="h-4 w-4 text-neutral-400" strokeWidth={1.6} />}
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className="flex items-center gap-0.5 text-[13px] text-muted transition-colors hover:text-ink"
        >
          {hrefLabel}
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-mist">
        <Icon className="h-5 w-5 text-neutral-400" strokeWidth={1.5} />
      </div>
      <p className="text-[14px] font-medium text-neutral-700">{title}</p>
      {text && <p className="mt-1 max-w-[260px] text-[13px] text-muted">{text}</p>}
    </div>
  );
}

export function orderNumber(n: number) {
  return `#${String(n).padStart(4, "0")}`;
}

export function productSummary(o: Pick<OrderRow, "firstProduct" | "itemCount">) {
  if (!o.firstProduct) return "—";
  return o.itemCount > 1 ? `${o.firstProduct} + ${o.itemCount - 1}` : o.firstProduct;
}

export function OrderListItem({ order, showOpen = false }: { order: OrderRow; showOpen?: boolean }) {
  return (
    <Link
      href={`/pedidos/${order.id}`}
      className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-mist/70 sm:px-5"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white font-serif text-[16px] text-neutral-700">
        {order.customerName.trim().charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[15px] font-medium">{order.customerName}</p>
        </div>
        <p className="truncate text-[13px] text-muted">
          {orderNumber(order.number)} · {productSummary(order)} · {formatShort(order.createdAt)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <p className="money text-[18px] font-semibold leading-none">
          {formatBRL(showOpen ? order.openCents : order.totalCents)}
        </p>
        <StatusBadge status={order.status} className="!h-5 !px-2 !text-[10px]" />
      </div>
    </Link>
  );
}
