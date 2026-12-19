"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  Minus,
  PencilLine,
  Phone,
  Plus,
  ShoppingBag,
  StickyNote,
  Trash2,
  Undo2,
  UserRound,
  WalletCards,
} from "lucide-react";
import {
  deleteOrderAction,
  payAllAction,
  toggleInstallmentAction,
  updateCustomerAction,
  updatePaymentAction,
  updateProductsAction,
} from "@/app/actions/orders";
import { useToast } from "@/components/toast";
import { Portal } from "@/components/portal";
import { StatusBadge, orderNumber } from "@/components/ui";
import { formatBRL } from "@/lib/money";
import { MoneyInput } from "@/components/money-input";
import { dueLabel, formatDateTime, formatYmd } from "@/lib/dates";
import { PAYMENT_LABEL, installmentLabel } from "@/lib/payment";
import { firstName, formatPhone, whatsappLink } from "@/lib/phone";
import type { PaymentType } from "@/db/schema";
import { MAX_INSTALLMENTS, MAX_ITEMS, SELLERS } from "@/lib/validators";

type Detail = {
  id: string;
  number: number;
  customerName: string;
  phone: string;
  seller: string | null;
  notes: string;
  totalCents: number;
  paymentType: PaymentType;
  installmentCount: number;
  createdAt: string;
  items: { id: string; productName: string; amountCents: number }[];
  installments: { id: string; number: number; amountCents: number; dueDate: string; paidAt: string | null }[];
  receipts: { id: string; amountCents: number; paidAt: string }[];
};

export function OrderDetail({ order, today }: { order: Detail; today: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [editingPayment, setEditingPayment] = useState(false);
  const [editingProducts, setEditingProducts] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const paid =
    order.installments.filter((i) => i.paidAt).reduce((a, i) => a + i.amountCents, 0) +
    order.receipts.reduce((a, receipt) => a + receipt.amountCents, 0);
  const open = order.totalCents - paid;
  const late = order.installments.some((i) => !i.paidAt && i.dueDate < today);
  const status = open <= 0 ? "pago" : late ? "atrasado" : "pendente";
  const pct = order.totalCents ? Math.round((paid / order.totalCents) * 100) : 0;
  const wa = whatsappLink(order.phone, `Olá, ${firstName(order.customerName)}! Tudo bem? Aqui é da Abatti.`);

  const run = (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void) => {
    setBusy(key);
    start(async () => {
      const r = await fn();
      setBusy(null);
      if (r.ok) {
        toast(success);
        after?.();
      } else toast(r.error ?? "Algo deu errado", "error");
    });
  };

  return (
    <div className="space-y-5">
      <Link href="/pedidos" className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Pedidos
      </Link>

      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Pedido {orderNumber(order.number)} · {formatDateTime(order.createdAt)}</p>
          <h1 className="font-serif text-[34px] font-medium leading-[1.05] tracking-tight sm:text-[40px]">
            {order.customerName}
          </h1>
        </div>
        <StatusBadge status={status} />
      </div>

      {/* Resumo financeiro */}
      <div className="card overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-line/70">
          <Figure label="Total" value={formatBRL(order.totalCents)} />
          <Figure label="Pago" value={formatBRL(paid)} tone="ok" />
          <Figure label="Em aberto" value={formatBRL(Math.max(0, open))} tone={late ? "alert" : undefined} />
        </div>
        <div className="h-1 w-full bg-mist">
          <motion.div
            className="h-full bg-ink"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
        <div className="space-y-5">
          {/* Cliente */}
          <Card
            icon={UserRound}
            title="Cliente"
            action={
              !editing && (
                <button onClick={() => setEditing(true)} className="btn-ghost btn-sm -mr-2">
                  <PencilLine className="h-4 w-4" strokeWidth={1.6} /> Editar
                </button>
              )
            }
          >
            <AnimatePresence mode="wait" initial={false}>
              {editing ? (
                <EditCustomer
                  key="edit"
                  order={order}
                  onCancel={() => setEditing(false)}
                  onSaved={() => {
                    setEditing(false);
                    toast("Dados atualizados");
                    router.refresh();
                  }}
                />
              ) : (
                <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {order.phone && (
                      <a href={`tel:${order.phone.replace(/\D/g, "")}`} className="btn-outline btn-sm">
                        <Phone className="h-4 w-4" strokeWidth={1.6} /> {formatPhone(order.phone)}
                      </a>
                    )}
                    {wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                        <MessageCircle className="h-4 w-4" strokeWidth={1.6} /> WhatsApp
                      </a>
                    )}
                    {!order.phone && <span className="text-[13px] text-muted">Sem telefone cadastrado</span>}
                  </div>
                  <p className="text-[13px] text-muted">
                    Vendedor: <span className="text-neutral-700">{order.seller ?? "Não informado"}</span>
                  </p>
                  {order.notes ? (
                    <div className="rounded-xl bg-mist px-4 py-3">
                      <p className="mb-1 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-muted">
                        <StickyNote className="h-3.5 w-3.5" strokeWidth={1.6} /> Observação
                      </p>
                      <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-neutral-700">{order.notes}</p>
                    </div>
                  ) : (
                    <p className="text-[13px] text-muted">Sem observações.</p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </Card>

          {/* Produtos */}
          <Card
            icon={ShoppingBag}
            title="Produtos"
            action={
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-muted">{order.items.length} {order.items.length === 1 ? "item" : "itens"}</span>
                {!editingProducts && (
                  <button onClick={() => setEditingProducts(true)} className="btn-ghost btn-sm -mr-2">
                    <PencilLine className="h-4 w-4" strokeWidth={1.6} /> Editar
                  </button>
                )}
              </div>
            }
          >
            {editingProducts ? (
              <EditProducts
                key="products-edit"
                order={order}
                onCancel={() => setEditingProducts(false)}
                onSaved={() => {
                  setEditingProducts(false);
                  toast("Produtos atualizados");
                  router.refresh();
                }}
              />
            ) : (
              <>
                <ul className="-my-1">
                  {order.items.map((it, idx) => (
                    <li key={it.id} className="flex items-center justify-between gap-4 border-b border-line/60 py-3 last:border-0">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="w-5 shrink-0 text-[12px] tabular-nums text-neutral-400">{String(idx + 1).padStart(2, "0")}</span>
                        <span className="truncate text-[15px]">{it.productName}</span>
                      </span>
                      <span className="shrink-0 text-[15px] font-medium tabular-nums">{formatBRL(it.amountCents)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-baseline justify-between border-t border-line/80 pt-3">
                  <span className="text-[12px] uppercase tracking-[0.16em] text-muted">Total</span>
                  <span className="money text-[26px] font-semibold">{formatBRL(order.totalCents)}</span>
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Pagamento */}
        <Card
          icon={WalletCards}
          title="Pagamento"
          action={
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-muted">
                {PAYMENT_LABEL[order.paymentType]}
                {order.paymentType !== "A_VISTA" && order.paymentType !== "A_COMBINAR" ? ` · ${order.installmentCount}x` : ""}
              </span>
              {!editingPayment && (
                <button onClick={() => setEditingPayment(true)} className="btn-ghost btn-sm -mr-2">
                  <PencilLine className="h-4 w-4" strokeWidth={1.6} /> Editar
                </button>
              )}
            </div>
          }
        >
          {editingPayment ? (
            <EditPayment
              key="payment-edit"
              order={order}
              paidCents={paid}
              today={today}
              onCancel={() => setEditingPayment(false)}
              onSaved={() => {
                setEditingPayment(false);
                toast("Pagamento atualizado");
                router.refresh();
              }}
            />
          ) : (
            <>
              <ul className="space-y-2">
                {order.installments.map((i) => {
                  const isLate = !i.paidAt && i.dueDate < today;
                  const key = `i-${i.id}`;
                  return (
                    <motion.li
                      layout
                      key={i.id}
                      className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                        i.paidAt ? "border-line/60 bg-mist/60" : isLate ? "border-alert/25 bg-alert/[0.03]" : "border-line bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          i.paidAt ? "bg-ok/10 text-ok" : isLate ? "bg-alert/10 text-alert" : "bg-mist text-neutral-400"
                        }`}
                      >
                        {i.paidAt ? <Check className="h-4 w-4" strokeWidth={2} /> : <span className="text-[12px] font-medium">{Math.abs(i.number) || "E"}</span>}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-medium">{installmentLabel(i.number, order.installmentCount)}</p>
                        <p className={`truncate text-[12px] ${isLate ? "text-alert" : "text-muted"}`}>
                          {i.paidAt ? `Pago em ${formatDateTime(i.paidAt)}` : `${formatYmd(i.dueDate, false)} · ${dueLabel(i.dueDate, today)}`}
                        </p>
                      </div>
                      <span className="shrink-0 text-[15px] font-medium tabular-nums">{formatBRL(i.amountCents)}</span>
                      <button
                        disabled={busy === key}
                        onClick={() =>
                          run(key, () => toggleInstallmentAction(i.id), i.paidAt ? "Pagamento desfeito" : "Pagamento registrado", () => router.refresh())
                        }
                        title={i.paidAt ? "Desfazer pagamento" : "Marcar como pago"}
                        aria-label={i.paidAt ? "Desfazer pagamento" : "Marcar como pago"}
                        className={`flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] transition-colors ${
                          i.paidAt ? "text-neutral-500 hover:bg-white hover:text-ink" : "bg-ink text-white hover:bg-ink-soft"
                        }`}
                      >
                        {busy === key ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : i.paidAt ? (
                          <Undo2 className="h-4 w-4" strokeWidth={1.6} />
                        ) : (
                          <>
                            <Check className="h-4 w-4" strokeWidth={2} />
                            <span className="hidden sm:inline">Pago</span>
                          </>
                        )}
                      </button>
                    </motion.li>
                  );
                })}
              </ul>

              {order.receipts.length > 0 && (
                <div className="mt-4 border-t border-line/70 pt-3">
                  <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-muted">Pagamentos recebidos</p>
                  <ul className="space-y-2">
                    {order.receipts.map((receipt) => (
                      <li key={receipt.id} className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="text-muted">{formatDateTime(receipt.paidAt)}</span>
                        <span className="font-medium tabular-nums text-ok">{formatBRL(receipt.amountCents)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {open > 0 && order.installments.filter((i) => !i.paidAt).length > 1 && (
                <button
                  disabled={busy === "all"}
                  onClick={() => run("all", () => payAllAction(order.id), "Pedido quitado", () => router.refresh())}
                  className="btn-outline mt-4 w-full"
                >
                  {busy === "all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                  Quitar todas as parcelas
                </button>
              )}
            </>
          )}
        </Card>
      </div>

      <div className="flex justify-end pt-2">
        <button onClick={() => setConfirmDelete(true)} className="btn-ghost btn-sm text-neutral-500 hover:text-alert">
          <Trash2 className="h-4 w-4" strokeWidth={1.6} /> Excluir pedido
        </button>
      </div>

      <Portal>
      <AnimatePresence>
        {confirmDelete && (
          <ConfirmDialog
            title={`Excluir pedido ${orderNumber(order.number)}?`}
            text="O pedido, seus produtos e parcelas serão removidos do faturamento. Essa ação não pode ser desfeita."
            confirmLabel="Excluir"
            busy={busy === "delete"}
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() =>
              run("delete", () => deleteOrderAction(order.id), "Pedido excluído", () => {
                setConfirmDelete(false);
                router.replace("/pedidos");
              })
            }
          />
        )}
      </AnimatePresence>
      </Portal>
    </div>
  );
}

function EditProducts({
  order,
  onCancel,
  onSaved,
}: {
  order: Detail;
  onCancel: () => void;
  onSaved: () => void;
}) {
  type EditableProduct = { key: string; id?: string; productName: string; amountCents: number };
  const [items, setItems] = useState<EditableProduct[]>(() =>
    order.items.map((item) => ({ ...item, key: item.id })),
  );
  const nextKey = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const totalCents = items.reduce((sum, item) => sum + item.amountCents, 0);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          const result = await updateProductsAction(order.id, {
            originalItemIds: order.items.map((item) => item.id),
            items: items.map(({ id, productName, amountCents }) => ({
              ...(id ? { id } : {}),
              productName,
              amountCents,
            })),
          });
          if (result.ok) onSaved();
          else setError(result.error);
        });
      }}
    >
      <p className="text-[12px] leading-relaxed text-muted">
        Adicione ou remova produtos sem alterar os dados salvos até tocar em Salvar. O total e as parcelas em aberto serão recalculados, mantendo os pagamentos registrados. Limite de {MAX_ITEMS} produtos.
      </p>
      <ul className="space-y-3">
        {items.map((item, index) => (
          <li key={item.key} className="grid grid-cols-[1fr_8.5rem_auto] items-end gap-2">
            <div className="min-w-0">
              <label className="field-label" htmlFor={`product-name-${item.key}`}>Produto {index + 1}</label>
              <input
                id={`product-name-${item.key}`}
                value={item.productName}
                maxLength={160}
                onChange={(event) =>
                  setItems((current) =>
                    current.map((entry) => entry.key === item.key ? { ...entry, productName: event.target.value } : entry),
                  )
                }
                className="field"
              />
            </div>
            <div>
              <label className="field-label" htmlFor={`product-value-${item.key}`}>Valor</label>
              <MoneyInput
                id={`product-value-${item.key}`}
                value={item.amountCents}
                onChange={(amountCents) =>
                  setItems((current) =>
                    current.map((entry) => entry.key === item.key ? { ...entry, amountCents } : entry),
                  )
                }
              />
            </div>
            <button
              type="button"
              disabled={items.length === 1}
              onClick={() => setItems((current) => current.filter((entry) => entry.key !== item.key))}
              title={items.length === 1 ? "O pedido precisa ter ao menos um produto" : "Excluir produto"}
              aria-label={`Excluir produto ${index + 1}`}
              className="btn-ghost btn-sm mb-0.5 h-12 w-10 justify-center px-0 text-neutral-500 hover:text-alert disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </li>
        ))}
      </ul>
      {items.length < MAX_ITEMS && (
        <button
          type="button"
          onClick={() => setItems((current) => current.length >= MAX_ITEMS ? current : [
            ...current,
            { key: `new-${nextKey.current++}`, productName: "", amountCents: 0 },
          ])}
          className="btn-outline w-full"
        >
          <Plus className="h-4 w-4" /> Adicionar produto
        </button>
      )}
      <div className="flex items-baseline justify-between border-t border-line/80 pt-3">
        <span className="text-[12px] uppercase tracking-[0.16em] text-muted">Novo total</span>
        <span className="money text-[24px] font-semibold">{formatBRL(totalCents)}</span>
      </div>
      {error && <p className="text-[13px] text-alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn-ghost btn-sm">Cancelar</button>
        <button type="submit" disabled={pending} className="btn-primary btn-sm">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Salvar produtos
        </button>
      </div>
    </form>
  );
}

function EditPayment({
  order,
  paidCents,
  today,
  onCancel,
  onSaved,
}: {
  order: Detail;
  paidCents: number;
  today: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [paymentType, setPaymentType] = useState<PaymentType>(order.paymentType);
  const [installmentCount, setInstallmentCount] = useState(
    Math.max(1, order.installments.filter((i) => !i.paidAt).length),
  );
  const [receivedCents, setReceivedCents] = useState(paidCents);
  const [firstDueDate, setFirstDueDate] = useState(
    order.installments.find((i) => !i.paidAt)?.dueDate ?? today,
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const balance = order.totalCents - receivedCents;
  const count = paymentType === "A_VISTA" || paymentType === "A_COMBINAR" ? 1 : installmentCount;
  const invalidCount = balance > 0 && balance < count;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          const result = await updatePaymentAction(order.id, {
            paymentType,
            installmentCount,
            paidCents: receivedCents,
            firstDueDate,
          });
          if (result.ok) onSaved();
          else setError(result.error);
        });
      }}
    >
      <div>
        <label className="field-label" htmlFor="paymentType">Forma de pagamento</label>
        <select
          id="paymentType"
          value={paymentType}
          onChange={(event) => setPaymentType(event.target.value as PaymentType)}
          className="field"
        >
          {(Object.keys(PAYMENT_LABEL) as PaymentType[]).map((type) => (
            <option key={type} value={type}>{PAYMENT_LABEL[type]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="receivedAmount">Total já recebido</label>
        <MoneyInput id="receivedAmount" value={receivedCents} onChange={setReceivedCents} />
        <p className="mt-1.5 text-[12px] text-muted">Não é possível reduzir o valor já registrado: {formatBRL(paidCents)}.</p>
      </div>
      <p className="rounded-lg bg-mist px-3 py-2 text-[13px] text-neutral-700">
        Saldo restante: <strong>{formatBRL(Math.max(0, balance))}</strong>
      </p>
      {paymentType !== "A_VISTA" && paymentType !== "A_COMBINAR" && (
        <div>
          <span className="field-label">Parcelas restantes</span>
          <div className="flex h-12 items-center justify-between rounded-xl border border-line bg-white px-1.5">
            <button type="button" onClick={() => setInstallmentCount((n) => Math.max(1, n - 1))} aria-label="Menos parcelas" className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 hover:bg-mist">
              <Minus className="h-4 w-4" />
            </button>
            <span className="money text-[22px] font-semibold">{installmentCount}x</span>
            <button type="button" onClick={() => setInstallmentCount((n) => Math.min(MAX_INSTALLMENTS, n + 1))} aria-label="Mais parcelas" className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 hover:bg-mist">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      {balance > 0 && paymentType !== "A_VISTA" && (
        <div>
          <label className="field-label" htmlFor="firstDueDate">Próximo vencimento</label>
          <input id="firstDueDate" type="date" value={firstDueDate} onChange={(event) => setFirstDueDate(event.target.value)} className="field" />
        </div>
      )}
      {invalidCount && <p className="text-[13px] text-alert">O saldo não comporta essa quantidade de parcelas.</p>}
      {error && <p className="text-[13px] text-alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn-ghost btn-sm">Cancelar</button>
        <button type="submit" disabled={pending || invalidCount} className="btn-primary btn-sm">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Salvar pagamento
        </button>
      </div>
    </form>
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: "ok" | "alert" }) {
  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5">
      <p className="text-[10px] uppercase tracking-[0.18em] text-muted sm:text-[11px]">{label}</p>
      <p
        className={`money mt-1.5 truncate text-[19px] font-semibold leading-none sm:text-[28px] ${
          tone === "ok" ? "text-ok" : tone === "alert" ? "text-alert" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-4 sm:p-6">
      <div className="mb-4 flex min-h-9 items-center justify-between">
        <h2 className="flex items-center gap-2.5 text-[13px] font-medium uppercase tracking-[0.16em] text-neutral-700">
          <Icon className="h-4 w-4 text-neutral-400" strokeWidth={1.6} />
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function EditCustomer({ order, onCancel, onSaved }: { order: Detail; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(order.customerName);
  const [phone, setPhone] = useState(formatPhone(order.phone));
  const [seller, setSeller] = useState(order.seller ?? "");
  const [notes, setNotes] = useState(order.notes);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <motion.form
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateCustomerAction(order.id, { customerName: name, phone, seller: seller || null, notes });
          if (r.ok) onSaved();
          else setError(r.error);
        });
      }}
      className="space-y-3"
    >
      <input value={name} onChange={(e) => setName(e.target.value)} className="field" placeholder="Nome" aria-label="Nome" />
      <input value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} className="field" type="tel" inputMode="tel" placeholder="Telefone (opcional)" aria-label="Telefone (opcional)" />
      <label className="block">
        <span className="field-label">Vendedor (opcional)</span>
        <select value={seller} onChange={(e) => setSeller(e.target.value)} className="field">
          <option value="">Selecione</option>
          {SELLERS.map((person) => <option key={person} value={person}>{person}</option>)}
        </select>
      </label>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="field" rows={3} placeholder="Observação" aria-label="Observação" />
      {error && <p className="text-[13px] text-alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn-ghost btn-sm">Cancelar</button>
        <button type="submit" disabled={pending} className="btn-primary btn-sm">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Salvar
        </button>
      </div>
    </motion.form>
  );
}

function ConfirmDialog({
  title,
  text,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/35 p-4 backdrop-blur-[2px] sm:items-center"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
    >
      <motion.div
        initial={{ y: 30, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 20, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] rounded-2xl bg-white p-6 shadow-lift"
      >
        <h3 className="font-serif text-[24px] font-medium leading-tight">{title}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-neutral-600">{text}</p>
        <div className="mt-6 flex gap-2">
          <button onClick={onCancel} className="btn-outline flex-1">Cancelar</button>
          <button onClick={onConfirm} disabled={busy} className="btn flex-1 bg-alert text-white hover:bg-alert/90">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" strokeWidth={1.6} />}
            {confirmLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
