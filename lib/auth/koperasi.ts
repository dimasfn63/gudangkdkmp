import type { SupabaseClient } from "@supabase/supabase-js";

export type KoperasiSaya = { id: string; name: string; regency: string };

// Koperasi aktif milik pengguna yang sedang login. Berkat RLS, pengguna biasa
// hanya melihat koperasinya sendiri. Super Admin sengaja dianggap "tidak punya"
// karena ia memakai halaman /super-admin.
export async function ambilKoperasiSaya(
  supabase: SupabaseClient
): Promise<KoperasiSaya | null> {
  const { data: superAdmin } = await supabase.rpc("is_platform_admin");
  if (superAdmin === true) return null;

  const { data } = await supabase
    .from("cooperatives")
    .select("id, name, regency")
    .eq("status", "active")
    .limit(1);

  return (data?.[0] as KoperasiSaya | undefined) ?? null;
}
