"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { TARIF_PPN } from "@/lib/kasir";
import {
  batalSchema,
  idSchema,
  penjualanSchema,
  type PenjualanInput,
} from "@/lib/validations/kasir";

export type KasirState = { error?: string };

function pesanDb(message?: string, code?: string): string {
  const m = message ?? "";
  if (m.includes("STOK_TIDAK_CUKUP")) {
    const nama = m.split("STOK_TIDAK_CUKUP:")[1]?.split("\n")[0]?.trim();
    return `Stok tidak cukup${nama ? ` untuk "${nama}"` : ""}. Kurangi jumlahnya.`;
  }
  if (m.includes("BARANG_NONAKTIF")) {
    const nama = m.split("BARANG_NONAKTIF:")[1]?.split("\n")[0]?.trim();
    return `Barang${nama ? ` "${nama}"` : ""} sudah nonaktif.`;
  }
  if (m.includes("UANG_KURANG")) return "Uang yang dibayarkan kurang dari total.";
  if (m.includes("DISKON_TIDAK_VALID")) return "Diskon tidak valid (melebihi total atau persen lebih dari 100).";
  if (m.includes("TARIF_TIDAK_VALID")) return "Tarif PPN tidak valid.";
  if (m.includes("JUMLAH_TIDAK_VALID")) return "Jumlah barang tidak valid.";
  if (m.includes("BARANG_TIDAK_DITEMUKAN")) return "Ada barang yang tidak ditemukan.";
  if (m.includes("PELANGGAN_TIDAK_DITEMUKAN")) return "UMKM pelanggan tidak ditemukan.";
  if (m.includes("TIDAK_BERHAK")) return "Anda tidak berhak melakukan transaksi ini.";
  if (m.includes("KERANJANG_TIDAK_VALID")) return "Keranjang tidak valid.";
  if (m.includes("METODE_TIDAK_VALID")) return "Metode pembayaran tidak valid.";
  if (m.includes("TRANSAKSI_TIDAK_DITEMUKAN")) return "Transaksi tidak ditemukan.";
  if (m.includes("SUDAH_DIBATALKAN")) return "Transaksi ini sudah dibatalkan.";
  if (m.includes("ALASAN_TIDAK_VALID")) return "Alasan pembatalan minimal 3 karakter.";
  if (code === "42501") return "Anda tidak berhak melakukan tindakan ini.";
  return `Gagal menyimpan. (kode: ${code ?? "?"})`;
}

export async function simpanPenjualan(
  payload: PenjualanInput
): Promise<KasirState> {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = penjualanSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const d = parsed.data;

  const { data: id, error } = await supabase.rpc("create_sale", {
    p_cooperative_id: koperasi.id,
    p_umkm_id: d.umkm_id,
    p_lines: d.baris,
    p_discount_type: d.discount_type,
    p_discount_value: d.discount_type === "none" ? 0 : d.discount_value,
    p_tax_rate: d.pakai_ppn ? TARIF_PPN : 0,
    p_payment_method: d.payment_method,
    p_paid_amount: d.payment_method === "cash" ? d.paid_amount : 0,
    p_note: d.note ?? null,
  });

  if (error || !id) {
    console.error("simpan penjualan gagal:", error);
    return { error: pesanDb(error?.message, error?.code) };
  }

  revalidatePath("/cooperative/kasir");
  revalidatePath("/cooperative/penjualan");
  revalidatePath("/cooperative/stok");
  revalidatePath("/cooperative/dashboard");
  redirect(`/cooperative/penjualan/${id}`);
}

export async function batalkanPenjualan(
  id: string,
  _prev: KasirState,
  formData: FormData
): Promise<KasirState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const parsed = batalSchema.safeParse({ reason: formData.get("reason") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const { error } = await supabase.rpc("void_sale", {
    p_sale_id: id,
    p_reason: parsed.data.reason,
  });
  if (error) {
    console.error("batal penjualan gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }

  revalidatePath("/cooperative/penjualan");
  revalidatePath(`/cooperative/penjualan/${id}`);
  revalidatePath("/cooperative/stok");
  revalidatePath("/cooperative/dashboard");
  redirect(`/cooperative/penjualan/${id}`);
}
