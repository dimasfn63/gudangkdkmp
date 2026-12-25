import { z } from "zod";

export const idSchema = z.string().uuid();

const jenisDiskon = z.enum(["none", "percent", "amount"]);

export const penjualanSchema = z.object({
  umkm_id: z.string().uuid().nullable(),
  baris: z
    .array(
      z.object({
        item_id: z.string().uuid(),
        quantity: z.number().positive("Jumlah harus lebih dari 0.").max(1_000_000),
        discount_type: jenisDiskon,
        discount_value: z.number().min(0, "Diskon tidak boleh negatif.").max(1_000_000_000_000),
      })
    )
    .min(1, "Keranjang masih kosong.")
    .max(100, "Maksimal 100 baris barang."),
  discount_type: jenisDiskon,
  discount_value: z.number().min(0, "Diskon tidak boleh negatif.").max(1_000_000_000_000),
  pakai_ppn: z.boolean(),
  payment_method: z.enum(["cash", "transfer", "qris"]),
  paid_amount: z.number().min(0).max(1_000_000_000_000),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter.").optional(),
});

export type PenjualanInput = z.infer<typeof penjualanSchema>;

export const batalSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Alasan pembatalan minimal 3 karakter.")
    .max(200, "Alasan maksimal 200 karakter."),
});

export const returSchema = z.object({
  baris: z
    .array(
      z.object({
        sale_item_id: z.string().uuid(),
        quantity: z.number().positive("Jumlah retur harus lebih dari 0."),
      })
    )
    .min(1, "Pilih barang yang diretur.")
    .max(100),
  reason: z.string().trim().min(3, "Alasan minimal 3 karakter.").max(200, "Alasan maksimal 200 karakter."),
  refund_method: z.enum(["cash", "transfer", "qris"]),
});

export type ReturInput = z.infer<typeof returSchema>;
