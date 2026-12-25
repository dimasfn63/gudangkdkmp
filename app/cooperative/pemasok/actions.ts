"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { pesanDb } from "@/lib/pesan-db";
import { idSchema, pemasokSchema } from "@/lib/validations/gudang";

export type PemasokState = { error?: string; sukses?: string };

const kosong = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  return t === "" ? undefined : t;
};

export async function tambahPemasok(_prev: PemasokState, formData: FormData): Promise<PemasokState> {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = pemasokSchema.safeParse({
    name: formData.get("name"),
    phone: kosong(formData.get("phone")),
    address: kosong(formData.get("address")),
    notes: kosong(formData.get("notes")),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  const d = parsed.data;

  const { error } = await supabase.from("suppliers").insert({
    cooperative_id: koperasi.id,
    name: d.name,
    phone: d.phone ?? null,
    address: d.address ?? null,
    notes: d.notes ?? null,
    created_by: sesi.claims.sub,
  });
  if (error) {
    console.error("tambah pemasok gagal:", error);
    if (error.code === "23505") return { error: "Pemasok dengan nama yang sama sudah ada." };
    return { error: pesanDb(error.message, error.code) };
  }

  revalidatePath("/cooperative/pemasok");
  revalidatePath("/cooperative/penerimaan/baru");
  return { sukses: `Pemasok "${d.name}" ditambahkan.` };
}

export async function ubahStatusPemasok(
  id: string,
  status: "active" | "inactive",
  _prev: PemasokState
): Promise<PemasokState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const { data, error } = await supabase
    .from("suppliers")
    .update({ status })
    .eq("id", id)
    .eq("cooperative_id", koperasi.id)
    .select("id");
  if (error || !data || data.length === 0) {
    return { error: error ? pesanDb(error.message, error.code) : "Pemasok tidak ditemukan." };
  }
  revalidatePath("/cooperative/pemasok");
  revalidatePath("/cooperative/penerimaan/baru");
  return {};
}
