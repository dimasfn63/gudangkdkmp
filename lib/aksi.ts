import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";

export type AksiState = { error?: string; sukses?: string };

export const kosong = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  return t === "" ? undefined : t;
};

// Uang bulat >= 0. Mengembalikan null bila bukan angka yang valid.
export function bacaUang(v: FormDataEntryValue | null): number | null {
  const t = String(v ?? "").trim().replace(/[.\s]/g, "").replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 100_000_000_000 ? n : null;
}

// Angka desimal (persen) >= 0.
export function bacaAngka(v: FormDataEntryValue | null): number | null {
  const t = String(v ?? "").trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// Sesi + koperasi untuk server action. Hak akses sebenarnya dijaga oleh fungsi database.
export async function konteksAksi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." } as const;
  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." } as const;
  return { supabase, koperasiId: koperasi.id as string, userId: data.claims.sub as string } as const;
}
