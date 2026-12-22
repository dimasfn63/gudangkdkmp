import { z } from "zod";

export const koperasiBaruSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama koperasi minimal 3 karakter.")
    .max(120, "Nama koperasi terlalu panjang."),
  village: z.string().trim().min(2, "Desa/kelurahan wajib diisi.").max(80),
  district: z.string().trim().min(2, "Kecamatan wajib diisi.").max(80),
  regency: z.string().trim().min(2, "Kabupaten/kota wajib diisi.").max(80),
  province: z.string().trim().min(2, "Provinsi wajib diisi.").max(80),
  manager_name: z
    .string()
    .trim()
    .min(3, "Nama manajer minimal 3 karakter.")
    .max(100),
  manager_email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email manajer tidak valid."),
  manager_password: z
    .string()
    .min(8, "Kata sandi awal minimal 8 karakter.")
    .max(72, "Kata sandi awal maksimal 72 karakter."),
});

export type KoperasiBaruInput = z.infer<typeof koperasiBaruSchema>;
