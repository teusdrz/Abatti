"use client";

import { forwardRef } from "react";
import { digitsToCents, formatAmount } from "@/lib/money";

type Props = {
  value: number; // centavos
  onChange: (cents: number) => void;
  invalid?: boolean;
  className?: string;
  id?: string;
  placeholder?: string;
  "aria-label"?: string;
};

/** Campo de valor em reais: digita só números, formata sozinho (1.234,56). */
export const MoneyInput = forwardRef<HTMLInputElement, Props>(function MoneyInput(
  { value, onChange, invalid, className = "", id, placeholder = "0,00", ...rest },
  ref,
) {
  return (
    <div className={`relative ${className}`}>
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-neutral-400">
        R$
      </span>
      <input
        ref={ref}
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value ? formatAmount(value) : ""}
        placeholder={placeholder}
        onChange={(e) => onChange(digitsToCents(e.target.value))}
        className={`field pl-10 text-right font-medium tabular-nums ${invalid ? "field-error" : ""}`}
        aria-label={rest["aria-label"]}
      />
    </div>
  );
});
