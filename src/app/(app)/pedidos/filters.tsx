"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Loader2, Search, X } from "lucide-react";

const TABS = [
  { key: "todos", label: "Todos" },
  { key: "pendente", label: "Pendentes" },
  { key: "atrasado", label: "Atrasados" },
  { key: "pago", label: "Pagos" },
];

export function OrdersFilters({ q, status, date }: { q: string; status: string; date?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [value, setValue] = useState(q);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const go = (nextQ: string, nextStatus: string, nextDate = date) => {
    const u = new URLSearchParams();
    if (nextQ.trim()) u.set("q", nextQ.trim());
    if (nextStatus !== "todos") u.set("status", nextStatus);
    if (nextDate) u.set("date", nextDate);
    const s = u.toString();
    start(() => router.replace(`${pathname}${s ? `?${s}` : ""}`, { scroll: false }));
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-neutral-400" strokeWidth={1.6} />
        <input
          type="search"
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            setValue(v);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => go(v, status), 320);
          }}
          placeholder="Nome, telefone, produto ou nº"
          className="field h-[52px] rounded-2xl pl-11 pr-11"
          aria-label="Buscar pedidos"
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          {pending ? (
            <Loader2 className="h-[18px] w-[18px] animate-spin text-neutral-400" />
          ) : value ? (
            <button
              onClick={() => {
                setValue("");
                go("", status);
              }}
              aria-label="Limpar busca"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-[240px]">
          <label htmlFor="orders-date" className="field-label">Data dos pedidos</label>
          <input
            id="orders-date"
            type="date"
            value={date ?? ""}
            onChange={(e) => go(value, status, e.target.value || undefined)}
            className="field h-11"
          />
        </div>
        {date && (
          <button
            type="button"
            onClick={() => go(value, status, undefined)}
            className="btn-ghost btn-sm mb-0.5"
          >
            Limpar data
          </button>
        )}
      </div>

      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {TABS.map((t) => {
          const active = status === t.key;
          return (
            <button
              key={t.key}
              onClick={() => go(value, t.key)}
              className={`relative h-9 shrink-0 rounded-full px-4 text-[13px] transition-colors ${
                active ? "text-white" : "border border-line bg-white text-neutral-600 hover:border-neutral-400"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="orders-tab"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
