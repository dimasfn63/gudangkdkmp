import { z } from "zod";

export const SATUAN_UMUM = [
  "pcs", "kg", "gram", "liter", "ml", "pak", "dus", "karung",
  "botol", "bungkus", "lusin", "sak", "ikat",
];

// Isian kosong dianggap tidak diisi.
const kosongJadiUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

const opsional = <T extends z.ZodType>(skema: T) =>
  z.preprocess(kosongJadiUndefined, skema.optional());

// Angka kosong dianggap 0.
const kosongJadiNol = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? "0" : v;

const angkaBoleh0 = (nama: string) =>
  z.preprocess(
    kosongJadiNol,
    z.coerce
      .number({ message: `${nama} harus berupa angka.` })
      .min(0, `${nama} tidak boleh negatif.`)
      .max(1_000_000_000_000, `${nama} terlalu besar.`)
  );

export const barangSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama barang minimal 2 karakter.")
    .max(120, "Nama barang terlalu panjang."),
  category: opsional(z.string().trim().max(50, "Kategori maksimal 50 karakter.")),
  unit: z
    .string()
    .trim()
    .min(1, "Satuan wajib diisi.")
    .max(20, "Satuan maksimal 20 karakter."),
  buy_price: angkaBoleh0("Harga beli"),
  sell_price: angkaBoleh0("Harga jual"),
  min_stock: angkaBoleh0("Stok minimum"),
  status: z.enum(["active", "inactive"], { message: "Pilih status." }),
  notes: opsional(z.string().trim().max(500, "Catatan maksimal 500 karakter.")),
  expiry_date: opsional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal kedaluwarsa tidak valid.")),
});

export type BarangInput = z.infer<typeof barangSchema>;

export const pergerakanSchema = z.object({
  movement_type: z.enum(["in", "out"], { message: "Pilih jenis pergerakan." }),
  quantity: z.coerce
    .number({ message: "Jumlah harus berupa angka." })
    .positive("Jumlah harus lebih dari 0.")
    .max(1_000_000_000, "Jumlah terlalu besar."),
  moved_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid."),
  note: opsional(z.string().trim().max(200, "Catatan maksimal 200 karakter.")),
});

export const idSchema = z.string().uuid();
