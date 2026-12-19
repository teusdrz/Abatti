import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  date,
  bigserial,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

/**
 * Valores monetários são SEMPRE armazenados em centavos (integer),
 * evitando erros de arredondamento de ponto flutuante.
 */

export const paymentType = pgEnum("payment_type", [
  "A_VISTA",
  "ENTRADA_PARCELADO",
  "PARCELADO",
  "A_COMBINAR",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    ip: text("ip").notNull(),
    success: boolean("success").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_ip_created_idx").on(t.ip, t.createdAt)],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: integer("number").generatedAlwaysAsIdentity().notNull().unique(),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    seller: text("seller"),
    notes: text("notes"),
    totalCents: integer("total_cents").notNull(),
    paymentType: paymentType("payment_type").notNull(),
    installmentCount: integer("installment_count").notNull().default(1),
    downPaymentCents: integer("down_payment_cents").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("orders_created_at_idx").on(t.createdAt),
    index("orders_customer_name_idx").on(t.customerName),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productName: text("product_name").notNull(),
    amountCents: integer("amount_cents").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

/** number = 0 representa a entrada; números negativos preservam pagamentos anteriores ao reorganizar o saldo. */
export const installments = pgTable(
  "installments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    amountCents: integer("amount_cents").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("installments_order_number_uq").on(t.orderId, t.number),
    index("installments_due_paid_idx").on(t.dueDate, t.paidAt),
    index("installments_paid_at_idx").on(t.paidAt),
  ],
);

export const paymentReceipts = pgTable(
  "payment_receipts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_receipts_order_idx").on(t.orderId), index("payment_receipts_paid_at_idx").on(t.paidAt)],
);

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  installments: many(installments),
  paymentReceipts: many(paymentReceipts),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const installmentsRelations = relations(installments, ({ one }) => ({
  order: one(orders, { fields: [installments.orderId], references: [orders.id] }),
}));
export const paymentReceiptsRelations = relations(paymentReceipts, ({ one }) => ({
  order: one(orders, { fields: [paymentReceipts.orderId], references: [orders.id] }),
}));

export type PaymentType = (typeof paymentType.enumValues)[number];
