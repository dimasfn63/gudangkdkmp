"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { hariIniJakarta } from "@/lib/format";
import {
  MAKS_UKURAN, periksaBarang, periksaUmkm,
  type BarisHasil, type DataBarang, type DataUmkm, type JenisImpor,
} from "@/lib/impor";

export type ImporState = {
  error?: string;
  sukses?: string;
  jumlahOk?: number;
  baris?: { no: number; ok: boolean; pesan?: string; nama: string }[];
};

async function siapkan(jenis: string, formData: FormData) {
  if (jenis !== "barang" && jenis !== "umkm") return { error: "Jenis impor tidak valid." } as const;

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." } as const;

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." } as const;

  const peran = await ambilPeranSaya(supabase, koperasi.id, sesi.claims.sub);
  if (!adalahManajer(peran)) return { error: "Hanya manajer yang dapat mengimpor data." } as const;

  const berkas = formData.get("berkas");
  if (!(berkas instanceof File) || berkas.size === 0) return { error: "Pilih file Excel (.xlsx) dulu." } as const;
  if (!berkas.name.toLowerCase().endsWith(".xlsx")) return { error: "File harus berformat .xlsx." } as const;
  if (berkas.size > MAKS_UKURAN) return { error: "File terlalu besar (maksimal 800 KB)." } as const;

  return {
    supabase, koperasi, userId: sesi.claims.sub as string,
    jenis: jenis as JenisImpor, buf: await berkas.arrayBuffer(),
  } as const;
}

const namaBaris = (jenis: JenisImpor, b: BarisHasil<DataBarang | DataUmkm>) => {
  const d = b.data as (DataBarang & DataUmkm) | undefined;
  return d ? (jenis === "barang" ? d.name : `${d.business_name} (${d.owner_name})`) : "";
};

export async function periksaImpor(
  jenis: string,
  _prev: ImporState,
  formData: FormData
): Promise<ImporState> {
  const s = await siapkan(jenis, formData);
  if ("error" in s) return { error: s.error };

  const hasil = s.jenis === "barang" ? await periksaBarang(s.buf) : await periksaUmkm(s.buf);
  if (hasil.error) return { error: hasil.error };

  const baris = (hasil.baris as BarisHasil<DataBarang | DataUmkm>[]).map((b) => ({
    no: b.no, ok: b.ok, pesan: b.pesan, nama: namaBaris(s.jenis, b),
  }));
  return { baris, jumlahOk: baris.filter((b) => b.ok).length };
}

export async function simpanImpor(
  jenis: string,
  _prev: ImporState,
  formData: FormData
): Promise<ImporState> {
  const s = await siapkan(jenis, formData);
  if ("error" in s) return { error: s.error };
  const { supabase, koperasi, userId } = s;

  if (s.jenis === "barang") {
    const hasil = await periksaBarang(s.buf);
    if (hasil.error) return { error: hasil.error };
    const valid = hasil.baris.filter((b) => b.ok && b.data).map((b) => b.data!);

    const { data: ada, error: errAda } = await supabase
      .from("items").select("name").eq("cooperative_id", koperasi.id).limit(20000);
    if (errAda) return { error: `Gagal memeriksa data lama. (kode: ${errAda.code ?? "?"})` };
    const sudah = new Set((ada ?? []).map((x) => String(x.name).toLowerCase()));
    const baru = valid.filter((d) => !sudah.has(d.name.toLowerCase()));
    const dilewati = hasil.baris.length - baru.length;
    if (baru.length === 0) return { error: "Tidak ada barang baru yang bisa diimpor (semua salah atau sudah ada)." };

    const peta = new Map<string, DataBarang>(baru.map((d) => [d.name.toLowerCase(), d]));
    const idPerNama = new Map<string, string>();
    for (let i = 0; i < baru.length; i += 200) {
      const potong = baru.slice(i, i + 200).map((d) => ({
        cooperative_id: koperasi.id, name: d.name, category: d.category ?? null, unit: d.unit,
        buy_price: d.buy_price, sell_price: d.sell_price, min_stock: d.min_stock,
        status: d.status, notes: null, created_by: userId, updated_by: userId,
      }));
      const { data: masuk, error } = await supabase.from("items").insert(potong).select("id, name");
      if (error) {
        console.error("impor barang gagal:", error);
        return { error: `Gagal menyimpan (kode: ${error.code ?? "?"}). ${i} barang pertama sudah masuk; jalankan impor lagi, yang sudah ada akan dilewati.` };
      }
      (masuk ?? []).forEach((m) => idPerNama.set(String(m.name).toLowerCase(), String(m.id)));
    }

    const hariIni = hariIniJakarta();
    const gerak = [...idPerNama.entries()]
      .map(([nama, id]) => ({ id, qty: peta.get(nama)?.stok_awal ?? 0 }))
      .filter((g) => g.qty > 0)
      .map((g) => ({
        cooperative_id: koperasi.id, item_id: g.id, movement_type: "in", quantity: g.qty,
        moved_at: hariIni, note: "Stok awal (impor Excel)", created_by: userId,
      }));
    for (let i = 0; i < gerak.length; i += 200) {
      const { error } = await supabase.from("stock_movements").insert(gerak.slice(i, i + 200));
      if (error) {
        console.error("impor stok awal gagal:", error);
        return { error: `Barang masuk, tetapi stok awal sebagian gagal (kode: ${error.code ?? "?"}). Catat stok awalnya manual di menu Stok.` };
      }
    }

    revalidatePath("/cooperative/stok");
    revalidatePath("/cooperative/dashboard");
    return { sukses: `${baru.length} barang dimasukkan, ${dilewati} baris dilewati (salah atau sudah ada).` };
  }

  // UMKM
  const hasil = await periksaUmkm(s.buf);
  if (hasil.error) return { error: hasil.error };
  const valid = hasil.baris.filter((b) => b.ok && b.data).map((b) => b.data!);

  const { data: ada, error: errAda } = await supabase
    .from("umkm").select("business_name, owner_name").eq("cooperative_id", koperasi.id).limit(20000);
  if (errAda) return { error: `Gagal memeriksa data lama. (kode: ${errAda.code ?? "?"})` };
  const sudah = new Set(
    (ada ?? []).map((x) => `${String(x.business_name).toLowerCase()}|${String(x.owner_name).toLowerCase()}`)
  );
  const baru = valid.filter((d) => !sudah.has(`${d.business_name.toLowerCase()}|${d.owner_name.toLowerCase()}`));
  const dilewati = hasil.baris.length - baru.length;
  if (baru.length === 0) return { error: "Tidak ada UMKM baru yang bisa diimpor (semua salah atau sudah ada)." };

  for (let i = 0; i < baru.length; i += 200) {
    const potong = baru.slice(i, i + 200).map((d) => ({
      cooperative_id: koperasi.id, business_name: d.business_name, business_type: d.business_type,
      description: null, owner_name: d.owner_name, phone: d.phone ?? null, address: d.address ?? null,
      rt: d.rt ?? null, rw: d.rw ?? null, village: d.village ?? null, status: d.status,
      notes: d.notes ?? null, created_by: userId, updated_by: userId,
    }));
    const { error } = await supabase.from("umkm").insert(potong);
    if (error) {
      console.error("impor umkm gagal:", error);
      return { error: `Gagal menyimpan (kode: ${error.code ?? "?"}). ${i} UMKM pertama sudah masuk; jalankan impor lagi, yang sudah ada akan dilewati.` };
    }
  }

  revalidatePath("/cooperative/umkm");
  revalidatePath("/cooperative/dashboard");
  return { sukses: `${baru.length} UMKM dimasukkan, ${dilewati} baris dilewati (salah atau sudah ada).` };
}
