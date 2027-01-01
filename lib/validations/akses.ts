import { z } from "zod";
import { normalWa } from "@/lib/akses";

const teks = (min: number, pesan: string, maks = 100) =>
  z.string().trim().min(min, pesan).max(maks, "Isian terlalu panjang.");

export const pengajuanSchema = z.object({
  full_name: teks(3, "Nama lengkap minimal 3 karakter."),
  cooperative_name: teks(3, "Nama koperasi minimal 3 karakter.", 120),
  village: teks(2, "Desa/kelurahan wajib diisi.", 80),
  district: teks(2, "Kecamatan wajib diisi.", 80),
  regency: teks(2, "Kabupaten/kota wajib diisi.", 80),
  province: teks(2, "Provinsi wajib diisi.", 80),
  whatsapp: z
    .string()
    .transform(normalWa)
    .refine((v) => /^62\d{8,13}$/.test(v), "Nomor WhatsApp tidak valid (contoh 081234567890)."),
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(120),
});

export const terimaUndanganSchema = z
  .object({
    full_name: teks(3, "Nama lengkap minimal 3 karakter."),
    password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(72, "Kata sandi maksimal 72 karakter."),
    konfirmasi: z.string(),
  })
  .refine((d) => d.password === d.konfirmasi, { message: "Konfirmasi kata sandi tidak sama.", path: ["konfirmasi"] });

export const undanganLangsungSchema = z.object({
  cooperative_id: z.string().uuid("Pilih koperasi."),
  role: z.enum(["cooperative_admin", "manager", "cashier", "warehouse"], { message: "Peran tidak valid." }),
  full_name: teks(3, "Nama minimal 3 karakter."),
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(120),
  whatsapp: z
    .string()
    .transform(normalWa)
    .refine((v) => v === "" || /^62\d{8,13}$/.test(v), "Nomor WhatsApp tidak valid."),
});
