"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { idSchema, umkmSchema, type UmkmInput } from "@/lib/validations/umkm";

export type UmkmState = { error?: string };

function bacaForm(fd: FormData) {
  return umkmSchema.safeParse({
    business_name: fd.get("business_name"),
    business_type: fd.get("business_type"),
    description: fd.get("description"),
    owner_name: fd.get("owner_name"),
    phone: fd.get("phone"),
    address: fd.get("address"),
    rt: fd.get("rt"),
    rw: fd.get("rw"),
    village: fd.get("village"),
    status: fd.get("status"),
    notes: fd.get("notes"),
  });
}

// Isian opsional yang kosong disimpan sebagai NULL.
function kolom(d: UmkmInput) {
  return {
    business_name: d.business_name,
    business_type: d.business_type,
    description: d.description ?? null,
    owner_name: d.owner_name,
    phone: d.phone ?? null,
    address: d.address ?? null,
    rt: d.rt ?? null,
    rw: d.rw ?? null,
    village: d.village ?? null,
    status: d.status,
    notes: d.notes ?? null,
  };
}

function pesanError(kode?: string) {
  if (kode === "23505") {
    return "UMKM dengan nama usaha dan pemilik yang sama sudah ada.";
  }
  if (kode === "42501") return "Anda tidak berhak menyimpan data ini.";
  return `Gagal menyimpan data. (kode: ${kode ?? "?"})`;
}

export async function tambahUmkm(
  _prev: UmkmState,
  formData: FormData
): Promise<UmkmState> {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = bacaForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const { error } = await supabase.from("umkm").insert({
    cooperative_id: koperasi.id,
    ...kolom(parsed.data),
    created_by: sesi.claims.sub,
    updated_by: sesi.claims.sub,
  });

  if (error) {
    console.error("tambah umkm gagal:", error);
    return { error: pesanError(error.code) };
  }

  revalidatePath("/cooperative/umkm");
  revalidatePath("/cooperative/dashboard");
  redirect("/cooperative/umkm");
}

export async function ubahUmkm(
  id: string,
  _prev: UmkmState,
  formData: FormData
): Promise<UmkmState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = bacaForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const { data, error } = await supabase
    .from("umkm")
    .update({ ...kolom(parsed.data), updated_by: sesi.claims.sub })
    .eq("id", id)
    .eq("cooperative_id", koperasi.id)
    .select("id");

  if (error) {
    console.error("ubah umkm gagal:", error);
    return { error: pesanError(error.code) };
  }
  if (!data || data.length === 0) {
    return { error: "Data tidak ditemukan atau Anda tidak berhak mengubahnya." };
  }

  revalidatePath("/cooperative/umkm");
  revalidatePath("/cooperative/dashboard");
  redirect("/cooperative/umkm");
}
