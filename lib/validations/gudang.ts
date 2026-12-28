import { z } from "zod";

export const idSchema = z.string().uuid();
const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid.");

export const pemasokSchema = z.object({
  name: z.string().trim().min(2, "Nama pemasok minimal 2 karakter.").max(120, "Nama pemasok terlalu panjang."),
  phone: z.string().trim().max(20, "Telepon maksimal 20 karakter.").optional(),
  address: z.string().trim().max(200, "Alamat maksimal 200 karakter.").optional(),
  notes: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export const penerimaanSchema = z.object({
  supplier_id: z.string().uuid().nullable(),
  invoice_number: z.string().trim().max(60, "Nomor faktur maksimal 60 karakter.").optional(),
  received_at: tanggal,
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter.").optional(),
  update_buy_price: z.boolean(),
  baris: z
    .array(
      z.object({
        item_id: z.string().uuid(),
        quantity: z.number().positive("Jumlah harus lebih dari 0.").max(1_000_000_000),
        unit_cost: z.number().min(0, "Harga tidak boleh negatif.").max(1_000_000_000),
        expiry_date: tanggal.optional(),
      })
    )
    .min(1, "Belum ada barang yang diterima.")
    .max(100, "Maksimal 100 baris."),
});
export type PenerimaanInput = z.infer<typeof penerimaanSchema>;

export const opnameSchema = z.object({
  counted_at: tanggal,
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter.").optional(),
  baris: z
    .array(
      z.object({
        item_id: z.string().uuid(),
        counted_qty: z.number().min(0, "Jumlah hitung tidak boleh negatif.").max(1_000_000_000),
      })
    )
    .min(1, "Isi jumlah hitung minimal satu barang.")
    .max(2000),
});
export type OpnameInput = z.infer<typeof opnameSchema>;

export const alasanSchema = z.object({
  reason: z.string().trim().min(3, "Alasan minimal 3 karakter.").max(200, "Alasan maksimal 200 karakter."),
});
