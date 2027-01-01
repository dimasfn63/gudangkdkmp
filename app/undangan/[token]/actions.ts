"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { pesanDb } from "@/lib/pesan-db";
import { hashToken } from "@/lib/akses";
import { terimaUndanganSchema } from "@/lib/validations/akses";

export type UndanganState = { error?: string; sukses?: boolean };

export async function terimaUndangan(token: string, _prev: UndanganState, formData: FormData): Promise<UndanganState> {
  const parsed = terimaUndanganSchema.safeParse({
    full_name: formData.get("full_name"),
    password: formData.get("password"),
    konfirmasi: formData.get("konfirmasi"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  const d = parsed.data;

  const hash = hashToken(token);
  const admin = createAdminClient();

  const { data: undangan } = await admin.rpc("get_invitation", { p_token_hash: hash });
  const u = undangan as { email: string } | null;
  if (!u) return { error: pesanDb("UNDANGAN_TIDAK_VALID") };

  const { data: akun, error: errAkun } = await admin.auth.admin.createUser({
    email: u.email,
    password: d.password,
    email_confirm: true,
    user_metadata: { full_name: d.full_name },
  });
  if (errAkun || !akun?.user) {
    if (errAkun?.code === "email_exists") return { error: "Email ini sudah terdaftar. Silakan masuk, atau hubungi admin." };
    console.error("buat akun undangan gagal:", errAkun);
    return { error: "Gagal membuat akun. Coba lagi." };
  }

  const { error: errTerima } = await admin.rpc("accept_invitation", { p_token_hash: hash, p_user_id: akun.user.id });
  if (errTerima) {
    // Batalkan akun agar tautan masih bisa dicoba ulang.
    await admin.auth.admin.deleteUser(akun.user.id);
    console.error("terima undangan gagal:", errTerima);
    return { error: pesanDb(errTerima.message, errTerima.code) };
  }
  return { sukses: true };
}
