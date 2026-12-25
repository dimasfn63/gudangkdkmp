"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { pesanDb } from "@/lib/pesan-db";
import { idSchema } from "@/lib/validations/kasir";

export type ShiftState = { error?: string; sukses?: string };

function bacaUang(v: FormDataEntryValue | null): number | null {
  const t = String(v ?? "").trim().replace(/[.\s]/g, "").replace(",", ".");
  if (t === "") return 0;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000_000 ? n : null;
}

export async function bukaShift(_prev: ShiftState, formData: FormData): Promise<ShiftState> {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." };

  const modal = bacaUang(formData.get("opening_cash"));
  if (modal === null) return { error: "Modal laci harus berupa angka 0 atau lebih." };

  const { error } = await supabase.rpc("open_shift", {
    p_cooperative_id: koperasi.id,
    p_opening_cash: modal,
  });
  if (error) {
    console.error("buka shift gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }

  revalidatePath("/cooperative/kasir");
  revalidatePath("/cooperative/shift");
  redirect("/cooperative/kasir");
}

export async function tutupShift(
  shiftId: string,
  _prev: ShiftState,
  formData: FormData
): Promise<ShiftState> {
  if (!idSchema.safeParse(shiftId).success) return { error: "Data tidak valid." };

  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const hitung = bacaUang(formData.get("counted_cash"));
  if (hitung === null) return { error: "Uang hasil hitung harus berupa angka 0 atau lebih." };
  const catatan = String(formData.get("note") ?? "").trim().slice(0, 200);

  const { error } = await supabase.rpc("close_shift", {
    p_shift_id: shiftId,
    p_counted_cash: hitung,
    p_note: catatan || null,
  });
  if (error) {
    console.error("tutup shift gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }

  revalidatePath("/cooperative/kasir");
  revalidatePath("/cooperative/shift");
  redirect("/cooperative/shift");
}
