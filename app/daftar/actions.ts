"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { pesanDb } from "@/lib/pesan-db";
import { hashIp } from "@/lib/akses";
import { pengajuanSchema } from "@/lib/validations/akses";

export type DaftarState = { error?: string; sukses?: boolean; nilai?: Record<string, string> };

export async function ajukanAkses(_prev: DaftarState, formData: FormData): Promise<DaftarState> {
  // Kolom jebakan: manusia tidak mengisinya. Bot dibuat seolah berhasil.
  if (String(formData.get("website") ?? "").trim() !== "") return { sukses: true };

  const nilai: Record<string, string> = {};
  for (const k of ["full_name", "cooperative_name", "village", "district", "regency", "province", "whatsapp", "email"]) {
    nilai[k] = String(formData.get(k) ?? "");
  }
  const parsed = pengajuanSchema.safeParse({
    full_name: formData.get("full_name"),
    cooperative_name: formData.get("cooperative_name"),
    village: formData.get("village"),
    district: formData.get("district"),
    regency: formData.get("regency"),
    province: formData.get("province"),
    whatsapp: formData.get("whatsapp"),
    email: formData.get("email"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid.", nilai };
  const d = parsed.data;

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "tidak-diketahui";

  const admin = createAdminClient();
  const { error } = await admin.rpc("submit_access_request", {
    p_full_name: d.full_name,
    p_coop_name: d.cooperative_name,
    p_village: d.village,
    p_district: d.district,
    p_regency: d.regency,
    p_province: d.province,
    p_whatsapp: d.whatsapp,
    p_email: d.email,
    p_ip_hash: hashIp(ip),
  });
  if (error) {
    if (!/TERLALU_BANYAK|ANTRIAN_PENUH|SUDAH_DIAJUKAN|DATA_TIDAK_VALID/.test(error.message)) {
      console.error("ajukan akses gagal:", error);
    }
    return { error: pesanDb(error.message, error.code), nilai };
  }
  return { sukses: true };
}
