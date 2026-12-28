"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pesanDb } from "@/lib/pesan-db";
import { bacaUang, kosong, konteksAksi, type AksiState } from "@/lib/aksi";
import { idSchema, alasanSchema } from "@/lib/validations/gudang";

const TGL = /^\d{4}-\d{2}-\d{2}$/;

export async function tambahAnggota(_prev: AksiState, fd: FormData): Promise<AksiState> {
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const nama = String(fd.get("name") ?? "").trim();
  const tgl = String(fd.get("joined_at") ?? "");
  if (nama.length < 2 || nama.length > 120) return { error: "Nama anggota 2 sampai 120 karakter." };
  if (!TGL.test(tgl)) return { error: "Tanggal bergabung tidak valid." };
  const telp = kosong(fd.get("phone"));
  const alamat = kosong(fd.get("address"));
  if ((telp?.length ?? 0) > 20) return { error: "Telepon maksimal 20 karakter." };
  if ((alamat?.length ?? 0) > 200) return { error: "Alamat maksimal 200 karakter." };

  const { data, error } = await k.supabase.rpc("create_member", {
    p_cooperative_id: k.koperasiId,
    p_name: nama,
    p_phone: telp ?? null,
    p_address: alamat ?? null,
    p_joined_at: tgl,
  });
  if (error || !data) {
    console.error("tambah anggota gagal:", error);
    return { error: pesanDb(error?.message, error?.code) };
  }
  revalidatePath("/cooperative/anggota");
  redirect(`/cooperative/anggota/${data}`);
}

export async function ubahAnggota(id: string, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const nama = String(fd.get("name") ?? "").trim();
  const status = String(fd.get("status") ?? "");
  if (nama.length < 2 || nama.length > 120) return { error: "Nama anggota 2 sampai 120 karakter." };
  if (status !== "active" && status !== "inactive") return { error: "Status tidak valid." };

  const { error } = await k.supabase.rpc("update_member", {
    p_member_id: id,
    p_name: nama,
    p_phone: kosong(fd.get("phone")) ?? null,
    p_address: kosong(fd.get("address")) ?? null,
    p_status: status,
  });
  if (error) {
    console.error("ubah anggota gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath("/cooperative/anggota");
  revalidatePath(`/cooperative/anggota/${id}`);
  return { sukses: "Data anggota disimpan." };
}

export async function catatSimpanan(memberId: string, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (!idSchema.safeParse(memberId).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const jenis = String(fd.get("kind") ?? "");
  const arah = String(fd.get("direction") ?? "");
  const tgl = String(fd.get("tx_date") ?? "");
  const jumlah = bacaUang(fd.get("amount"));
  if (!["pokok", "wajib", "sukarela"].includes(jenis)) return { error: "Pilih jenis simpanan." };
  if (arah !== "setor" && arah !== "tarik") return { error: "Pilih setor atau tarik." };
  if (!TGL.test(tgl)) return { error: "Tanggal tidak valid." };
  if (jumlah === null || jumlah <= 0) return { error: "Jumlah harus lebih dari 0." };
  const catatan = String(fd.get("note") ?? "").trim().slice(0, 200);

  const { error } = await k.supabase.rpc("record_saving", {
    p_cooperative_id: k.koperasiId,
    p_member_id: memberId,
    p_kind: jenis,
    p_direction: arah,
    p_amount: jumlah,
    p_tx_date: tgl,
    p_note: catatan || null,
  });
  if (error) {
    console.error("catat simpanan gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath(`/cooperative/anggota/${memberId}`);
  revalidatePath("/cooperative/anggota");
  return { sukses: arah === "setor" ? "Setoran simpanan dicatat." : "Penarikan simpanan dicatat." };
}

export async function batalkanSimpanan(
  memberId: string,
  txId: string,
  _prev: AksiState,
  fd: FormData
): Promise<AksiState> {
  if (!idSchema.safeParse(memberId).success || !idSchema.safeParse(txId).success) {
    return { error: "Data tidak valid." };
  }
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const p = alasanSchema.safeParse({ reason: fd.get("reason") });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Alasan tidak valid." };

  const { error } = await k.supabase.rpc("void_saving", { p_id: txId, p_reason: p.data.reason });
  if (error) {
    console.error("batal simpanan gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath(`/cooperative/anggota/${memberId}`);
  revalidatePath("/cooperative/anggota");
  return { sukses: "Transaksi simpanan dibatalkan." };
}
