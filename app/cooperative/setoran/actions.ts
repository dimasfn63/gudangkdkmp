"use server";

import { revalidatePath } from "next/cache";
import { pesanDb } from "@/lib/pesan-db";
import { bacaUang, kosong, konteksAksi, type AksiState } from "@/lib/aksi";
import { idSchema } from "@/lib/validations/gudang";

const TGL = /^\d{4}-\d{2}-\d{2}$/;

export async function catatSetoran(_prev: AksiState, fd: FormData): Promise<AksiState> {
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const jumlah = bacaUang(fd.get("amount"));
  const tgl = String(fd.get("remitted_at") ?? "");
  const metode = String(fd.get("method") ?? "");
  const rujukan = kosong(fd.get("reference"));
  const catatan = kosong(fd.get("note"));
  if (jumlah === null || jumlah <= 0) return { error: "Jumlah setoran harus lebih dari 0." };
  if (!TGL.test(tgl)) return { error: "Tanggal tidak valid." };
  if (metode !== "transfer" && metode !== "tunai") return { error: "Pilih transfer atau tunai." };
  if ((rujukan?.length ?? 0) > 60) return { error: "Nomor bukti maksimal 60 karakter." };
  if ((catatan?.length ?? 0) > 200) return { error: "Catatan maksimal 200 karakter." };

  const { error } = await k.supabase.rpc("create_remittance", {
    p_cooperative_id: k.koperasiId,
    p_amount: jumlah,
    p_remitted_at: tgl,
    p_method: metode,
    p_reference: rujukan ?? null,
    p_note: catatan ?? null,
  });
  if (error) {
    console.error("catat setoran gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath("/cooperative/setoran");
  return { sukses: "Setoran dicatat." };
}

export async function ubahStatusSetoran(
  id: string,
  status: "dikonfirmasi" | "dibatalkan",
  _prev: AksiState,
  fd: FormData
): Promise<AksiState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const catatan = String(fd.get("reason") ?? fd.get("note") ?? "").trim().slice(0, 200);

  const { error } = await k.supabase.rpc("set_remittance_status", {
    p_id: id,
    p_status: status,
    p_note: catatan || null,
  });
  if (error) {
    console.error("ubah status setoran gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath("/cooperative/setoran");
  return { sukses: status === "dikonfirmasi" ? "Setoran dikonfirmasi." : "Setoran dibatalkan." };
}
