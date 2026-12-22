import { z } from "zod";

export const JENIS_USAHA = [
  { value: "kuliner", label: "Kuliner" },
  { value: "pertanian", label: "Pertanian" },
  { value: "kerajinan", label: "Kerajinan" },
  { value: "perdagangan", label: "Perdagangan" },
  { value: "jasa", label: "Jasa" },
  { value: "lainnya", label: "Lainnya" },
] as const;

export const STATUS_UMKM = [
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
] as const;

// Isian kosong dianggap tidak diisi.
const kosongJadiUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

const opsional = <T extends z.ZodType>(skema: T) =>
  z.preprocess(kosongJadiUndefined, skema.optional());

export const umkmSchema = z.object({
  business_name: z
    .string()
    .trim()
    .min(2, "Nama usaha minimal 2 karakter.")
    .max(120, "Nama usaha terlalu panjang."),
  business_type: z.enum(
    JENIS_USAHA.map((j) => j.value) as [string, ...string[]],
    { message: "Pilih jenis usaha." }
  ),
  description: opsional(
    z.string().trim().max(500, "Deskripsi maksimal 500 karakter.")
  ),
  owner_name: z
    .string()
    .trim()
    .min(2, "Nama pemilik minimal 2 karakter.")
    .max(100, "Nama pemilik terlalu panjang."),
  phone: opsional(
    z
      .string()
      .trim()
      .regex(/^[0-9+() -]{8,20}$/, "Nomor telepon tidak valid (8-20 karakter).")
  ),
  address: opsional(z.string().trim().max(200, "Alamat maksimal 200 karakter.")),
  rt: opsional(z.string().trim().regex(/^[0-9]{1,3}$/, "RT berupa angka (maks 3 digit).")),
  rw: opsional(z.string().trim().regex(/^[0-9]{1,3}$/, "RW berupa angka (maks 3 digit).")),
  village: opsional(z.string().trim().max(80, "Desa/kelurahan terlalu panjang.")),
  status: z.enum(["active", "inactive"], { message: "Pilih status." }),
  notes: opsional(z.string().trim().max(500, "Catatan maksimal 500 karakter.")),
});

export type UmkmInput = z.infer<typeof umkmSchema>;

export const idSchema = z.string().uuid();
