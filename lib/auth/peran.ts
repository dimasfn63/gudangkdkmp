import type { SupabaseClient } from "@supabase/supabase-js";

export type PeranKoperasi = "cooperative_admin" | "manager" | "cashier" | "warehouse";

// Peran aktif pengguna pada sebuah koperasi (null jika bukan anggota aktif).
export async function ambilPeranSaya(
  supabase: SupabaseClient,
  koperasiId: string,
  userId: string
): Promise<PeranKoperasi | null> {
  const { data } = await supabase
    .from("cooperative_memberships")
    .select("role")
    .eq("cooperative_id", koperasiId)
    .eq("user_id", userId)
    .eq("status", "active")
    .limit(1);
  return (data?.[0]?.role as PeranKoperasi | undefined) ?? null;
}

export const adalahManajer = (p: PeranKoperasi | null) =>
  p === "manager" || p === "cooperative_admin";
