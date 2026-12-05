import { addMonthsYmd, parseYmd } from "./dates";
import { splitCents } from "./money";
import type { PaymentType } from "@/db/schema";

export const PAYMENT_LABEL: Record<PaymentType, string> = {
  A_VISTA: "À vista",
  ENTRADA_PARCELADO: "Entrada + parcelas",
  PARCELADO: "Parcelado",
  A_COMBINAR: "A combinar",
};

export type PlannedInstallment = {
  number: number; // 0 = entrada
  amountCents: number;
  dueDate: string; // YYYY-MM-DD
  paidNow: boolean;
};

export type PaymentInput = {
  type: PaymentType;
  totalCents: number;
  installmentCount: number;
  downPaymentCents: number;
  firstDueDate: string; // YYYY-MM-DD
  firstPaidNow: boolean;
  today: string;
};

/**
 * Gera o plano de pagamento. Funciona igual no navegador (pré-visualização)
 * e no servidor (fonte da verdade).
 */
export function planInstallments(p: PaymentInput): PlannedInstallment[] {
  if (p.type === "A_VISTA") {
    return [{ number: 1, amountCents: p.totalCents, dueDate: p.today, paidNow: true }];
  }

  if (p.type === "A_COMBINAR") {
    return [{ number: 1, amountCents: p.totalCents, dueDate: p.firstDueDate, paidNow: false }];
  }

  const plan: PlannedInstallment[] = [];
  let remaining = p.totalCents;

  if (p.type === "ENTRADA_PARCELADO") {
    plan.push({ number: 0, amountCents: p.downPaymentCents, dueDate: p.today, paidNow: true });
    remaining -= p.downPaymentCents;
  }

  const anchorDay = parseYmd(p.firstDueDate).d;
  splitCents(remaining, p.installmentCount).forEach((amount, i) => {
    plan.push({
      number: i + 1,
      amountCents: amount,
      dueDate: addMonthsYmd(p.firstDueDate, i, anchorDay),
      paidNow: p.type === "PARCELADO" && i === 0 && p.firstPaidNow,
    });
  });

  return plan;
}

export function planOutstandingInstallments(p: {
  type: PaymentType;
  totalCents: number;
  installmentCount: number;
  firstDueDate: string;
  today: string;
}): PlannedInstallment[] {
  if (p.totalCents <= 0) return [];

  const count = p.type === "A_VISTA" || p.type === "A_COMBINAR" ? 1 : p.installmentCount;
  const firstDueDate = p.firstDueDate < p.today && p.type !== "A_VISTA" ? p.today : p.firstDueDate;
  const anchorDay = parseYmd(firstDueDate).d;

  return splitCents(p.totalCents, count).map((amountCents, index) => ({
    number: index + 1,
    amountCents,
    dueDate: p.type === "A_VISTA" ? p.today : addMonthsYmd(firstDueDate, index, anchorDay),
    paidNow: false,
  }));
}

export function installmentLabel(n: number, count: number) {
  if (n < 0) return "Pagamento registrado";
  return n === 0 ? "Entrada" : count === 1 && n === 1 ? "Pagamento" : `Parcela ${n}/${count}`;
}
