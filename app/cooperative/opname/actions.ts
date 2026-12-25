"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { pesanDb } from "@/lib/pesan-db";
import { opnameSchema, type OpnameInput } from "@/lib/validations/gudang";

export type OpnameState = { error?: string };

export async function simpanOpname(payload: OpnameInput): Promise<OpnameState> {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const parsed = opnameSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  const d = parsed.data;

  const { data: id, error } = await supabase.rpc("create_stock_count", {
    p_cooperative_id: koperasi.id,
    p_counted_at: d.counted_at,
    p_lines: d.baris,
    p_note: d.note ?? null,
  });
  if (error || !id) {
    console.error("simpan opname gagal:", error);
    return { error: pesanDb(error?.message, error?.code) };
  }

  revalidatePath("/cooperative/opname");
  revalidatePath("/cooperative/stok");
  revalidatePath("/cooperative/dashboard");
  redirect(`/cooperative/opname/${id}`);
}
