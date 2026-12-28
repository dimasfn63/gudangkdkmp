"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { TARIF_PPN } from "@/lib/kasir";
import { pesanDb } from "@/lib/pesan-db";
import {
  batalSchema,
  idSchema,
  penjualanSchema,
  returSchema,
  type PenjualanInput,
  type ReturInput,
} from "@/lib/validations/kasir";

export type KasirState = { error?: string };

export async function simpanPenjualan(payload: PenjualanInput): Promise<KasirState> {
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
    p_lines: d.baris.map((b) => ({
      item_id: b.item_id,
      quantity: b.quantity,
      discount_type: b.discount_type,
      discount_value: b.discount_type === "none" ? 0 : b.discount_value,
    })),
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
  revalidatePath("/cooperative/shift");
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

export async function batalkanRetur(
  saleId: string,
  returId: string,
  _prev: KasirState,
  formData: FormData
): Promise<KasirState> {
  if (!idSchema.safeParse(saleId).success || !idSchema.safeParse(returId).success) {
    return { error: "Data tidak valid." };
  }

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const parsed = batalSchema.safeParse({ reason: formData.get("reason") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const { error } = await supabase.rpc("void_return", {
    p_return_id: returId,
    p_reason: parsed.data.reason,
  });
  if (error) {
    console.error("batal retur gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }

  revalidatePath("/cooperative/penjualan");
  revalidatePath(`/cooperative/penjualan/${saleId}`);
  revalidatePath("/cooperative/shift");
  revalidatePath("/cooperative/stok");
  revalidatePath("/cooperative/laporan");
  redirect(`/cooperative/penjualan/${saleId}`);
}

export async function buatRetur(
  saleId: string,
  payload: ReturInput
): Promise<KasirState> {
  if (!idSchema.safeParse(saleId).success) return { error: "Data tidak valid." };

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const parsed = returSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const d = parsed.data;

  const { error } = await supabase.rpc("create_return", {
    p_sale_id: saleId,
    p_lines: d.baris,
    p_reason: d.reason,
    p_refund_method: d.refund_method,
  });
  if (error) {
    console.error("retur gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }

  revalidatePath("/cooperative/penjualan");
  revalidatePath(`/cooperative/penjualan/${saleId}`);
  revalidatePath("/cooperative/shift");
  revalidatePath("/cooperative/stok");
  revalidatePath("/cooperative/laporan");
  redirect(`/cooperative/penjualan/${saleId}`);
}
