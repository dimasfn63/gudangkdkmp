import { z } from "zod";

export const idSchema = z.string().uuid();

export const petugasBaruSchema = z.object({
  full_name: z.string().trim().min(3, "Nama minimal 3 karakter.").max(100, "Nama terlalu panjang."),
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  password: z
    .string()
    .min(8, "Kata sandi awal minimal 8 karakter.")
    .max(72, "Kata sandi awal maksimal 72 karakter."),
  role: z.enum(["cashier", "warehouse"], { message: "Pilih peran petugas." }),
});

export const sandiBaruSchema = z.object({
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(72, "Kata sandi maksimal 72 karakter."),
});
