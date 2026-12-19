"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  StickyNote,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import { createOrderAction } from "@/app/actions/orders";
import { MoneyInput } from "@/components/money-input";
import { Portal } from "@/components/portal";
import { useToast } from "@/components/toast";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { addDaysYmd, addMonthsYmd, formatYmd, monthLabel, parseYmd, shiftMonthKey, ymd } from "@/lib/dates";
import { installmentLabel, planInstallments } from "@/lib/payment";
import { MAX_INSTALLMENTS, MAX_ITEMS, SELLERS } from "@/lib/validators";
import type { PaymentType } from "@/db/schema";

type Item = { key: number; productName: string; amountCents: number };

const PAYMENT_OPTIONS: { key: PaymentType; label: string; hint: string; icon: typeof Banknote }[] = [
  { key: "A_VISTA", label: "À vista", hint: "Pago hoje", icon: Banknote },
  { key: "ENTRADA_PARCELADO", label: "Com entrada", hint: "Entrada + parcelas", icon: WalletCards },
  { key: "PARCELADO", label: "Parcelado", hint: "Sem entrada", icon: CreditCard },
  { key: "A_COMBINAR", label: "A combinar", hint: "Definir data", icon: CalendarDays },
];

const ease = [0.22, 1, 0.36, 1] as const;

export function NewOrderForm({ today }: { today: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const keyRef = useRef(1);
  const lastInput = useRef<HTMLInputElement | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [seller, setSeller] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Item[]>([{ key: 0, productName: "", amountCents: 0 }]);
  const [paymentType, setPaymentType] = useState<PaymentType>("A_VISTA");
  const [installmentCount, setInstallmentCount] = useState(3);
  const [downPaymentCents, setDownPaymentCents] = useState(0);
  const [firstDueDate, setFirstDueDate] = useState(addMonthsYmd(today, 1));
  const [firstPaidNow, setFirstPaidNow] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const total = items.reduce((a, i) => a + i.amountCents, 0);

  const plan = useMemo(() => {
    if (total <= 0) return [];
    if (paymentType === "ENTRADA_PARCELADO" && (downPaymentCents <= 0 || downPaymentCents >= total)) return [];
    return planInstallments({
      type: paymentType,
      totalCents: total,
      installmentCount: paymentType === "A_VISTA" || paymentType === "A_COMBINAR" ? 1 : installmentCount,
      downPaymentCents: paymentType === "ENTRADA_PARCELADO" ? downPaymentCents : 0,
      firstDueDate,
      firstPaidNow,
      today,
    });
  }, [total, paymentType, installmentCount, downPaymentCents, firstDueDate, firstPaidNow, today]);

  const addItem = () => {
    if (items.length >= MAX_ITEMS) return;
    setItems((list) => [...list, { key: keyRef.current++, productName: "", amountCents: 0 }]);
    setTimeout(() => lastInput.current?.focus(), 60);
  };
  const updateItem = (key: number, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const removeItem = (key: number) => setItems((list) => list.filter((i) => i.key !== key));

  const fieldErr = (f: string) => error?.field === f || error?.field?.startsWith(`${f}.`);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const filled = items.filter((i) => i.productName.trim() || i.amountCents > 0);
    start(async () => {
      const res = await createOrderAction({
        customerName,
        phone,
        seller: SELLERS.find((name) => name === seller) ?? null,
        notes,
        items: filled.map(({ productName, amountCents }) => ({ productName, amountCents })),
        paymentType,
        installmentCount: paymentType === "A_VISTA" || paymentType === "A_COMBINAR" ? 1 : installmentCount,
        downPaymentCents: paymentType === "ENTRADA_PARCELADO" ? downPaymentCents : 0,
        firstDueDate,
        firstPaidNow,
      });
      if (res.ok && res.data) {
        toast("Pedido salvo com sucesso");
        router.push(`/pedidos/${res.data.id}`);
      } else if (!res.ok) {
        setError({ message: res.error, field: res.field });
        toast(res.error, "error");
      }
    });
  };

  return (
    <form id="new-order" onSubmit={submit} noValidate className="grid items-start gap-5 lg:grid-cols-[1fr_360px] lg:gap-8 [&>*]:min-w-0">
      <div className="space-y-5">
        {/* Cliente */}
        <Section icon={UserRound} title="Cliente">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customerName" className="field-label">Nome</label>
              <input
                id="customerName"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nome da cliente"
                autoComplete="off"
                autoCapitalize="words"
                maxLength={120}
                className={`field ${fieldErr("customerName") ? "field-error" : ""}`}
              />
            </div>
            <div>
              <label htmlFor="phone" className="field-label">Telefone (opcional)</label>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="(00) 00000-0000"
                autoComplete="off"
                className={`field ${fieldErr("phone") ? "field-error" : ""}`}
              />
            </div>
            <div>
              <label htmlFor="seller" className="field-label">Vendedor (opcional)</label>
              <select
                id="seller"
                value={seller}
                onChange={(e) => setSeller(e.target.value)}
                className="field"
              >
                <option value="">Selecione</option>
                {SELLERS.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
          </div>
        </Section>

        {/* Produtos */}
        <Section icon={ShoppingBag} title="Produtos" aside={`${items.length} ${items.length === 1 ? "item" : "itens"}`}>
          <div className="hidden grid-cols-[1fr_150px_36px] gap-2 px-1 pb-2 sm:grid">
            <span className="field-label !mb-0">Produto</span>
            <span className="field-label !mb-0 text-right">Valor</span>
            <span />
          </div>
          <div className="space-y-2.5">
            <AnimatePresence initial={false}>
              {items.map((item, idx) => (
                <motion.div
                  key={item.key}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease }}
                >
                  <div className="grid grid-cols-[1fr_128px_32px] items-center gap-2 sm:grid-cols-[1fr_150px_36px]">
                    <input
                      ref={idx === items.length - 1 ? lastInput : undefined}
                      value={item.productName}
                      onChange={(e) => updateItem(item.key, { productName: e.target.value })}
                      placeholder={idx === 0 ? "Nome do produto" : `Produto ${idx + 1}`}
                      aria-label={`Nome do produto ${idx + 1}`}
                      maxLength={160}
                      className={`field ${fieldErr(`items.${idx}.productName`) ? "field-error" : ""}`}
                    />
                    <MoneyInput
                      value={item.amountCents}
                      onChange={(v) => updateItem(item.key, { amountCents: v })}
                      invalid={fieldErr(`items.${idx}.amountCents`)}
                      aria-label={`Valor do produto ${idx + 1}`}
                    />
                    {items.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        aria-label={`Remover produto ${idx + 1}`}
                        className="flex h-9 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-mist hover:text-ink sm:w-9"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {items.length < MAX_ITEMS && (
            <button
              type="button"
              onClick={addItem}
              className="group mt-3 flex h-12 w-full items-center gap-2.5 rounded-xl border border-dashed border-line px-4 text-[14px] text-neutral-400 transition-all hover:border-neutral-400 hover:text-ink"
            >
              <Plus className="h-4 w-4 transition-transform group-hover:rotate-90" strokeWidth={1.75} />
              Adicionar mais produto
            </button>
          )}

          <div className="mt-5 flex items-baseline justify-between border-t border-line/80 pt-4">
            <span className="text-[13px] uppercase tracking-[0.16em] text-muted">Total</span>
            <span className="money text-[30px] font-semibold leading-none">{formatBRL(total)}</span>
          </div>
        </Section>

        {/* Pagamento */}
        <Section icon={WalletCards} title="Pagamento">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PAYMENT_OPTIONS.map(({ key, label, hint, icon: Icon }) => {
              const active = paymentType === key;
              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => setPaymentType(key)}
                  aria-pressed={active}
                  className={`relative flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all sm:p-4 ${
                    active ? "border-ink bg-ink text-white shadow-lift" : "border-line bg-white hover:border-neutral-400"
                  }`}
                >
                  <Icon className={`h-[18px] w-[18px] ${active ? "text-white" : "text-neutral-500"}`} strokeWidth={1.5} />
                  <span className="text-[14px] font-medium leading-tight">{label}</span>
                  <span className={`hidden text-[12px] sm:block ${active ? "text-white/60" : "text-muted"}`}>{hint}</span>
                  {active && <Check className="absolute right-2.5 top-2.5 h-3.5 w-3.5" strokeWidth={2.2} />}
                </button>
              );
            })}
          </div>

          <AnimatePresence initial={false} mode="wait">
            {paymentType !== "A_VISTA" && (
              <motion.div
                key="installments"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease }}
                className="overflow-hidden"
              >
                <div className="grid gap-4 pt-5 sm:grid-cols-2">
                  {paymentType === "ENTRADA_PARCELADO" && (
                    <div className="sm:col-span-2">
                      <label className="field-label" htmlFor="down">Valor da entrada</label>
                      <MoneyInput
                        id="down"
                        value={downPaymentCents}
                        onChange={setDownPaymentCents}
                        invalid={fieldErr("downPaymentCents")}
                      />
                      {total > 0 && downPaymentCents > 0 && downPaymentCents < total && (
                        <p className="mt-2 text-[13px] text-muted">
                          Restante a parcelar: <span className="text-ink">{formatBRL(total - downPaymentCents)}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {paymentType !== "A_COMBINAR" && (
                  <div>
                    <span className="field-label">Quantidade de parcelas</span>
                    <div className="flex h-12 items-center justify-between rounded-xl border border-line bg-white px-1.5">
                      <button
                        type="button"
                        onClick={() => setInstallmentCount((c) => Math.max(1, c - 1))}
                        aria-label="Menos parcelas"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 hover:bg-mist"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="money text-[24px] font-semibold">{installmentCount}x</span>
                      <button
                        type="button"
                        onClick={() => setInstallmentCount((c) => Math.min(MAX_INSTALLMENTS, c + 1))}
                        aria-label="Mais parcelas"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 hover:bg-mist"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  )}

                  <div className="sm:col-span-2">
                    <label className="field-label" htmlFor="firstDue">
                      {paymentType === "A_COMBINAR" ? "Data combinada" : "1º vencimento"}
                    </label>
                    <CalendarPicker value={firstDueDate} today={today} onChange={setFirstDueDate} />
                  </div>

                  {paymentType === "PARCELADO" && (
                    <label className="flex cursor-pointer items-center gap-3 sm:col-span-2">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                          firstPaidNow ? "border-ink bg-ink text-white" : "border-line bg-white"
                        }`}
                      >
                        {firstPaidNow && <Check className="h-3.5 w-3.5" strokeWidth={2.4} />}
                      </span>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={firstPaidNow}
                        onChange={(e) => setFirstPaidNow(e.target.checked)}
                      />
                      <span className="text-[14px] text-neutral-700">A 1ª parcela já foi paga</span>
                    </label>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Section>

        {/* Observação */}
        <Section icon={StickyNote} title="Observação">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Tamanho, cor, combinados, prazo de entrega…"
            maxLength={2000}
            rows={3}
            className="field"
            aria-label="Observação"
          />
        </Section>
      </div>

      {/* Resumo — fixo ao lado no notebook */}
      <aside className="lg:sticky lg:top-10">
        <div className="card overflow-hidden">
          <div className="bg-ink px-5 py-5 text-white">
            <p className="text-[11px] uppercase tracking-[0.22em] text-white/55">Total do pedido</p>
            <p className="money mt-2 text-[40px] font-medium leading-none">{formatBRL(total)}</p>
            <p className="mt-2 text-[13px] text-white/55">
              {PAYMENT_OPTIONS.find((p) => p.key === paymentType)?.label}
              {paymentType !== "A_VISTA" && paymentType !== "A_COMBINAR" && ` · ${installmentCount}x`}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="eyebrow mb-3">Plano de pagamento</p>
            {plan.length === 0 ? (
              <p className="py-2 text-[13px] text-muted">
                {paymentType === "ENTRADA_PARCELADO" && total > 0
                  ? "Informe a entrada (menor que o total)."
                  : "Preencha os valores para ver as parcelas."}
              </p>
            ) : (
              <ul className="max-h-[280px] space-y-0 overflow-y-auto pr-1">
                {plan.map((p) => (
                  <li key={p.number} className="flex items-center justify-between border-b border-line/60 py-2.5 text-[14px] last:border-0">
                    <span className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${p.paidNow ? "bg-ok" : "bg-neutral-300"}`} />
                      <span className="text-neutral-700">{installmentLabel(p.number, paymentType === "A_VISTA" ? 1 : installmentCount)}</span>
                      <span className="text-muted">· {p.paidNow ? "pago hoje" : formatYmd(p.dueDate)}</span>
                    </span>
                    <span className="font-medium tabular-nums">{formatBRL(p.amountCents)}</span>
                  </li>
                ))}
              </ul>
            )}

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-3 rounded-lg bg-alert/[0.06] px-3 py-2 text-[13px] text-alert"
                >
                  {error.message}
                </motion.p>
              )}
            </AnimatePresence>

            <button type="submit" disabled={pending} className="btn-primary mt-4 hidden w-full lg:flex">
              {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-[18px] w-[18px]" strokeWidth={1.75} />}
              Salvar pedido
            </button>
          </div>
        </div>
      </aside>

      {/* Barra inferior — celular */}
      <Portal>
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line/80 bg-white/90 px-4 pt-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-[640px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Total</p>
            <p className="money truncate text-[24px] font-semibold leading-tight">{formatBRL(total)}</p>
          </div>
          <button type="submit" form="new-order" disabled={pending} className="btn-primary h-12 px-6">
            {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-[18px] w-[18px]" strokeWidth={1.75} />}
            Salvar
          </button>
        </div>
      </div>
      </Portal>
    </form>
  );
}

function Section({
  icon: Icon,
  title,
  aside,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 text-[13px] font-medium uppercase tracking-[0.16em] text-neutral-700">
          <Icon className="h-4 w-4 text-neutral-400" strokeWidth={1.6} />
          {title}
        </h2>
        {aside && <span className="text-[12px] text-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function CalendarPicker({
  value,
  today,
  onChange,
}: {
  value: string;
  today: string;
  onChange: (date: string) => void;
}) {
  const [visibleMonth, setVisibleMonth] = useState(value.slice(0, 7));
  const { y, m } = parseYmd(`${visibleMonth}-01`);
  const leadingDays = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cellCount = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const day = index - leadingDays + 1;
    return day > 0 && day <= daysInMonth ? ymd(y, m, day) : null;
  });
  const todayMonth = today.slice(0, 7);
  const shortcuts = [
    { label: "Hoje", date: today },
    { label: "Amanhã", date: addDaysYmd(today, 1) },
    { label: "Em 7 dias", date: addDaysYmd(today, 7) },
  ];

  const selectDate = (date: string) => {
    onChange(date);
    setVisibleMonth(date.slice(0, 7));
  };

  return (
    <div className="rounded-2xl border border-line bg-white p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Data selecionada</p>
          <p className="mt-1 truncate text-[17px] font-medium tabular-nums">{formatYmd(value)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Mês anterior"
            disabled={visibleMonth <= todayMonth}
            onClick={() => setVisibleMonth((month) => shiftMonthKey(month, -1))}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-600 transition-colors hover:bg-mist disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => setVisibleMonth((month) => shiftMonthKey(month, 1))}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-600 transition-colors hover:bg-mist"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {shortcuts.map(({ label, date }) => (
          <button
            key={label}
            type="button"
            onClick={() => selectDate(date)}
            aria-pressed={value === date}
            className={`min-h-10 rounded-xl border px-2 text-[13px] font-medium transition-colors ${
              value === date ? "border-ink bg-ink text-white" : "border-line text-neutral-600 hover:bg-mist"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between px-1">
        <h3 className="text-[15px] font-medium capitalize">{monthLabel(visibleMonth)}</h3>
        {visibleMonth !== todayMonth && (
          <button
            type="button"
            onClick={() => setVisibleMonth(todayMonth)}
            className="min-h-9 rounded-lg px-2 text-[12px] font-medium text-neutral-500 transition-colors hover:bg-mist hover:text-ink"
          >
            Este mês
          </button>
        )}
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1 text-center">
        {["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map((day) => (
          <span key={day} className="py-2 text-[11px] font-medium uppercase text-neutral-400">
            {day}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`empty-${index}`} aria-hidden="true" />;
          const day = parseYmd(date).d;
          const selected = date === value;
          const isToday = date === today;
          const disabled = date < today;
          return (
            <button
              key={date}
              type="button"
              disabled={disabled}
              aria-label={`Selecionar ${formatYmd(date)}`}
              aria-pressed={selected}
              onClick={() => selectDate(date)}
              className={`relative mx-auto flex aspect-square w-full max-w-12 items-center justify-center rounded-xl text-[14px] tabular-nums transition-colors disabled:cursor-not-allowed disabled:text-neutral-300 ${
                selected
                  ? "bg-ink font-semibold text-white shadow-lift"
                  : "text-neutral-700 hover:bg-mist"
              }`}
            >
              {day}
              {isToday && !selected && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-ink" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
