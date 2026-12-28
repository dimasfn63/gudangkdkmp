"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import {
  barangSchema,
  idSchema,
  pergerakanSchema,
  type BarangInput,
} from "@/lib/validations/stok";

export type StokState = { error?: string; sukses?: string };

function bacaBarang(fd: FormData) {
  return barangSchema.safeParse({
    name: fd.get("name"),
    category: fd.get("category"),
    unit: fd.get("unit"),
    buy_price: fd.get("buy_price"),
    sell_price: fd.get("sell_price"),
    min_stock: fd.get("min_stock"),
    status: fd.get("status"),
    notes: fd.get("notes"),
    expiry_date: fd.get("expiry_date"),
  });
}

function kolom(d: BarangInput) {
  return {
    name: d.name,
    category: d.category ?? null,
    unit: d.unit,
    buy_price: d.buy_price,
    sell_price: d.sell_price,
    min_stock: d.min_stock,
    status: d.status,
    notes: d.notes ?? null,
    expiry_date: d.expiry_date ?? null,
  };
}

function pesanError(kode?: string) {
  if (kode === "23505") return "Barang dengan nama yang sama sudah ada.";
  if (kode === "42501") return "Anda tidak berhak menyimpan data ini.";
  return `Gagal menyimpan data. (kode: ${kode ?? "?"})`;
}

export async function tambahBarang(
  _prev: StokState,
  formData: FormData
): Promise<StokState> {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = bacaBarang(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const { error } = await supabase.from("items").insert({
    cooperative_id: koperasi.id,
    ...kolom(parsed.data),
    created_by: sesi.claims.sub,
    updated_by: sesi.claims.sub,
  });

  if (error) {
    console.error("tambah barang gagal:", error);
    return { error: pesanError(error.code) };
  }

  revalidatePath("/cooperative/stok");
  revalidatePath("/cooperative/dashboard");
  redirect("/cooperative/stok");
}

export async function ubahBarang(
  id: string,
  _prev: StokState,
  formData: FormData
): Promise<StokState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = bacaBarang(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const { data, error } = await supabase
    .from("items")
    .update({ ...kolom(parsed.data), updated_by: sesi.claims.sub })
    .eq("id", id)
    .eq("cooperative_id", koperasi.id)
    .select("id");

  if (error) {
    console.error("ubah barang gagal:", error);
    return { error: pesanError(error.code) };
  }
  if (!data || data.length === 0) {
    return { error: "Barang tidak ditemukan atau Anda tidak berhak mengubahnya." };
  }

  revalidatePath("/cooperative/stok");
  revalidatePath(`/cooperative/stok/barang/${id}`);
  revalidatePath("/cooperative/dashboard");
  redirect(`/cooperative/stok/barang/${id}`);
}

export async function catatPergerakan(
  itemId: string,
  _prev: StokState,
  formData: FormData
): Promise<StokState> {
  if (!idSchema.safeParse(itemId).success) return { error: "Data tidak valid." };

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = pergerakanSchema.safeParse({
    movement_type: formData.get("movement_type"),
    quantity: formData.get("quantity"),
    moved_at: formData.get("moved_at"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const d = parsed.data;

  const { error } = await supabase.from("stock_movements").insert({
    cooperative_id: koperasi.id,
    item_id: itemId,
    movement_type: d.movement_type,
    quantity: d.quantity,
    moved_at: d.moved_at,
    note: d.note ?? null,
    created_by: sesi.claims.sub,
  });

  if (error) {
    if (error.message?.includes("STOK_TIDAK_CUKUP")) {
      return { error: "Stok tidak mencukupi untuk barang keluar sebanyak itu." };
    }
    if (error.message?.includes("BARANG_TIDAK_DITEMUKAN")) {
      return { error: "Barang tidak ditemukan." };
    }
    console.error("catat pergerakan gagal:", error);
    return { error: pesanError(error.code) };
  }

  revalidatePath("/cooperative/stok");
  revalidatePath(`/cooperative/stok/barang/${itemId}`);
  revalidatePath("/cooperative/dashboard");
  return {
    sukses:
      d.movement_type === "in"
        ? "Barang masuk dicatat."
        : "Barang keluar dicatat.",
  };
}
