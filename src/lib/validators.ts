import { z } from "zod";

export const MAX_ITEMS = 50;
export const MAX_INSTALLMENTS = 36;
const MAX_CENTS = 100_000_000_00; // R$ 100 milhões por item (limite de sanidade)

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Informe o usuário").max(64),
  password: z.string().min(1, "Informe a senha").max(128),
});

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

const customerName = z.string().trim().min(2, "Informe o nome do cliente").max(120);
const phone = z
  .string()
  .trim()
  .refine((v) => !v || v.replace(/\D/g, "").length >= 10, "Telefone incompleto")
  .refine((v) => !v || v.replace(/\D/g, "").length <= 13, "Telefone inválido");

export const orderSchema = z
  .object({
    customerName,
    phone,
    notes: z.string().trim().max(2000).optional().default(""),
    items: z
      .array(
        z.object({
          productName: z.string().trim().min(1, "Informe o produto").max(160),
          amountCents: z.number().int().positive("Informe o valor").max(MAX_CENTS),
        }),
      )
      .min(1, "Adicione ao menos um produto")
      .max(MAX_ITEMS, `Máximo de ${MAX_ITEMS} produtos por pedido`),
    paymentType: z.enum(["A_VISTA", "ENTRADA_PARCELADO", "PARCELADO", "A_COMBINAR"]),
    installmentCount: z.number().int().min(1).max(MAX_INSTALLMENTS),
    downPaymentCents: z.number().int().min(0),
    firstDueDate: ymd,
    firstPaidNow: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const total = v.items.reduce((a, i) => a + i.amountCents, 0);
    if (v.paymentType === "ENTRADA_PARCELADO") {
      if (v.downPaymentCents <= 0)
        ctx.addIssue({ code: "custom", path: ["downPaymentCents"], message: "Informe o valor da entrada" });
      else if (v.downPaymentCents >= total)
        ctx.addIssue({
          code: "custom",
          path: ["downPaymentCents"],
          message: "A entrada precisa ser menor que o total",
        });
    }
    if (v.paymentType !== "A_VISTA" && total < v.installmentCount)
      ctx.addIssue({ code: "custom", path: ["installmentCount"], message: "Parcelas demais para o valor" });
  });

export type OrderInput = z.input<typeof orderSchema>;

export const customerUpdateSchema = z.object({
  customerName,
  phone,
  notes: z.string().trim().max(2000).optional().default(""),
});

export const paymentUpdateSchema = z
  .object({
    paymentType: z.enum(["A_VISTA", "ENTRADA_PARCELADO", "PARCELADO", "A_COMBINAR"]),
    installmentCount: z.number().int().min(1).max(MAX_INSTALLMENTS),
    paidCents: z.number().int().min(0).max(2_147_483_647),
    firstDueDate: ymd,
  });

export const uuidSchema = z.string().uuid();

export const productItemsUpdateSchema = z
  .array(
    z.object({
      id: uuidSchema,
      productName: z.string().trim().min(1, "Informe o produto").max(160),
      amountCents: z.number().int().positive("Informe o valor").max(2_147_483_647),
    }),
  )
  .min(1, "O pedido precisa ter ao menos um produto")
  .max(MAX_ITEMS, `Máximo de ${MAX_ITEMS} produtos por pedido`)
  .superRefine((items, ctx) => {
    if (new Set(items.map((item) => item.id)).size !== items.length) {
      ctx.addIssue({ code: "custom", message: "Produto duplicado" });
    }
    if (items.reduce((sum, item) => sum + item.amountCents, 0) > 2_147_483_647) {
      ctx.addIssue({ code: "custom", message: "O total dos produtos excede o limite permitido" });
    }
  });

export type ProductItemsUpdateInput = z.input<typeof productItemsUpdateSchema>;
