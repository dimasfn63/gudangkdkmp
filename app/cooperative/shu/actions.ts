"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pesanDb } from "@/lib/pesan-db";
import { bacaAngka, bacaUang, konteksAksi, type AksiState } from "@/lib/aksi";
import { idSchema, alasanSchema } from "@/lib/validations/gudang";
import { BAGIAN_SHU } from "@/lib/shu";

export async function hitungShu(_prev: AksiState, fd: FormData): Promise<AksiState> {
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const tahun = Number(fd.get("year"));
  const total = bacaUang(fd.get("total_shu"));
  if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) return { error: "Tahun buku tidak valid." };
  if (total === null || total <= 0) return { error: "Total SHU harus lebih dari 0." };

  const pct: Record<string, number> = {};
  let jumlah = 0;
  for (const b of BAGIAN_SHU) {
    const v = bacaAngka(fd.get(`pct_${b.k}`));
    if (v === null || v > 100) return { error: `Persentase "${b.t}" tidak valid.` };
    pct[b.k] = v;
    jumlah += v;
  }
  if (Math.abs(jumlah - 100) > 0.005) {
    return { error: `Jumlah persentase harus tepat 100 (sekarang ${Math.round(jumlah * 100) / 100}).` };
  }
  const catatan = String(fd.get("note") ?? "").trim().slice(0, 200);

  const { data, error } = await k.supabase.rpc("calculate_shu", {
    p_cooperative_id: k.koperasiId,
    p_year: tahun,
    p_total_shu: total,
    p_pct: pct,
    p_note: catatan || null,
  });
  if (error || !data) {
    console.error("hitung SHU gagal:", error);
    return { error: pesanDb(error?.message, error?.code) };
  }
  revalidatePath("/cooperative/shu");
  redirect(`/cooperative/shu/${data}`);
}

export async function batalkanShu(runId: string, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (!idSchema.safeParse(runId).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const p = alasanSchema.safeParse({ reason: fd.get("reason") });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Alasan tidak valid." };

  const { error } = await k.supabase.rpc("void_shu_run", { p_run_id: runId, p_reason: p.data.reason });
  if (error) {
    console.error("batal SHU gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath("/cooperative/shu");
  revalidatePath(`/cooperative/shu/${runId}`);
  redirect("/cooperative/shu");
}
