"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Check, Loader2, MessageCircle } from "lucide-react";
import { toggleInstallmentAction } from "@/app/actions/orders";
import { useToast } from "./toast";
import { formatBRL } from "@/lib/money";
import { dueLabel } from "@/lib/dates";
import { installmentLabel } from "@/lib/payment";
import { firstName, whatsappLink } from "@/lib/phone";

export type AlertItemData = {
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

export function AlertItem({ a, today, tone }: { a: AlertItemData; today: string; tone: "late" | "soon" }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const label = installmentLabel(a.number, a.installmentCount);
  const msg =
    tone === "late"
      ? `Olá, ${firstName(a.customerName)}! Tudo bem? Passando para lembrar da ${label.toLowerCase()} de ${formatBRL(a.amountCents)} do seu pedido na Abatti, que está em aberto. Qualquer dúvida estou à disposição.`
      : `Olá, ${firstName(a.customerName)}! Tudo bem? Lembrete da ${label.toLowerCase()} de ${formatBRL(a.amountCents)} do seu pedido na Abatti, ${dueLabel(a.dueDate, today)}.`;
  const wa = whatsappLink(a.phone, msg);

  return (
    <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${tone === "late" ? "bg-alert" : "bg-warn"}`}
        aria-hidden
      />
      <Link href={`/pedidos/${a.orderId}`} className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-[15px] font-medium">{a.customerName}</p>
          <p className="money shrink-0 text-[17px] font-semibold">{formatBRL(a.amountCents)}</p>
        </div>
        <p className="truncate text-[13px] text-muted">
          {label} · <span className={tone === "late" ? "text-alert" : "text-warn"}>{dueLabel(a.dueDate, today)}</span>
        </p>
      </Link>
      <div className="flex shrink-0 items-center gap-1">
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Enviar mensagem para ${a.customerName}`}
            title="Lembrar pelo WhatsApp"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-mist hover:text-ink"
          >
            <MessageCircle className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </a>
        )}
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await toggleInstallmentAction(a.installmentId);
              toast(r.ok ? `${label} de ${firstName(a.customerName)} recebida` : r.error, r.ok ? "success" : "error");
            })
          }
          aria-label="Marcar como recebido"
          title="Marcar como recebido"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-neutral-600 transition-colors hover:border-ink hover:bg-ink hover:text-white"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2} />}
        </button>
      </div>
    </div>
  );
}
