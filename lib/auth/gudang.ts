import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";

// Untuk halaman manajer/admin atau petugas gudang (mis. Surat Terima Barang).
export async function sesiGudang() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");
  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran) && peran !== "warehouse") redirect("/cooperative/dashboard");
  return { supabase, koperasi: koperasi as { id: string; name: string }, userId: data.claims.sub as string };
}
