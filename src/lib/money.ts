const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 12345 -> "R$ 123,45" */
export function formatBRL(cents: number): string {
  return brl.format((cents ?? 0) / 100).replace(/ /g, " ");
}

/** 12345 -> "123,45" (sem símbolo) */
export function formatAmount(cents: number): string {
  return ((cents ?? 0) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Apenas dígitos digitados -> centavos ("12345" -> 12345) */
export function digitsToCents(input: string): number {
  const digits = input.replace(/\D/g, "").slice(0, 11);
  return digits ? parseInt(digits, 10) : 0;
}

/** Divide um valor em N partes inteiras (centavos que sobram vão para as primeiras). */
export function splitCents(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const rest = total - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < rest ? 1 : 0));
}

export function percentDelta(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}
