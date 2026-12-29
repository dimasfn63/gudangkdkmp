import type { SupabaseClient } from "@supabase/supabase-js";

export type Kop = {
  org_name: string;
  address: string | null;
  contact: string | null;
  logo_data: string | null;
  city: string | null;
  number_suffix: string;
  signer_name: string | null;
  signer_title: string | null;
};

export const KERTAS = {
  A4: { lebar: 210, tinggi: 297, nama: "A4 (210 x 297 mm)" },
  F4: { lebar: 215, tinggi: 330, nama: "F4 / Folio (215 x 330 mm)" },
  A5: { lebar: 148, tinggi: 210, nama: "A5 (148 x 210 mm)" },
} as const;
export type Kertas = keyof typeof KERTAS;
export const adalahKertas = (v: string): v is Kertas => v in KERTAS;

// Tanggal "yyyy-mm-dd" menjadi "21 Desember 2026" tanpa membaca jam sekarang.
export function tanggalIndo(s: string | null | undefined): string {
  if (!s) return "";
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// Banyak baris tabel STB yang muat dalam satu salinan (tinggi baris 7,4 mm = 21 pt).
export const TINGGI_BARIS_MM = 7.4;
const TINGGI_TETAP_MM = 86; // kepala + info + judul tabel + tanda tangan
export function salinanEfektif(kertas: Kertas, salinan: number) {
  return kertas === "A5" ? 1 : salinan;
}
export function barisOtomatis(kertas: Kertas, salinan: number): number {
  const n = salinanEfektif(kertas, salinan);
  const tinggiSalinan = (KERTAS[kertas].tinggi - 12) / n - (n === 2 ? 4 : 0);
  return Math.max(3, Math.floor((tinggiSalinan - TINGGI_TETAP_MM) / TINGGI_BARIS_MM));
}

// Kop surat koperasi; bila belum diatur, pakai nama koperasi saja.
export async function ambilKop(supabase: SupabaseClient, koperasiId: string, namaKoperasi: string): Promise<{ kop: Kop; diatur: boolean }> {
  const { data } = await supabase
    .from("letterheads")
    .select("org_name, address, contact, logo_data, city, number_suffix, signer_name, signer_title")
    .eq("cooperative_id", koperasiId)
    .maybeSingle();
  if (data) return { kop: data as Kop, diatur: true };
  return {
    diatur: false,
    kop: { org_name: namaKoperasi, address: null, contact: null, logo_data: null, city: null, number_suffix: "KDKMP", signer_name: null, signer_title: null },
  };
}

// Bersihkan kata kunci pencarian agar aman dipakai di filter PostgREST.
export const bersihkanCari = (q: string | undefined) => (q ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 60);
