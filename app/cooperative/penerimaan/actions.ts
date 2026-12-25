"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { pesanDb } from "@/lib/pesan-db";
import { alasanSchema, idSchema, penerimaanSchema, type PenerimaanInput } from "@/lib/validations/gudang";

export type PenerimaanState = { error?: string };

export async function simpanPenerimaan(payload: PenerimaanInput): Promise<PenerimaanState> {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = penerimaanSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  const d = parsed.data;

  const { data: id, error } = await supabase.rpc("create_receipt", {
    p_cooperative_id: koperasi.id,
    p_supplier_id: d.supplier_id,
    p_invoice: d.invoice_number ?? null,
    p_received_at: d.received_at,
    p_lines: d.baris,
    p_note: d.note ?? null,
    p_update_buy_price: d.update_buy_price,
  });
  if (error || !id) {
    console.error("simpan penerimaan gagal:", error);
    return { error: pesanDb(error?.message, error?.code) };
  }

  revalidatePath("/cooperative/penerimaan");
  revalidatePath("/cooperative/stok");
  revalidatePath("/cooperative/dashboard");
  redirect(`/cooperative/penerimaan/${id}`);
}

export async function batalkanPenerimaan(
  id: string,
  _prev: PenerimaanState,
  formData: FormData
): Promise<PenerimaanState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const parsed = alasanSchema.safeParse({ reason: formData.get("reason") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };

  const { error } = await supabase.rpc("void_receipt", {
    p_receipt_id: id,
    p_reason: parsed.data.reason,
  });
  if (error) {
    console.error("batal penerimaan gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }

  revalidatePath("/cooperative/penerimaan");
  revalidatePath(`/cooperative/penerimaan/${id}`);
  revalidatePath("/cooperative/stok");
  redirect(`/cooperative/penerimaan/${id}`);
}
