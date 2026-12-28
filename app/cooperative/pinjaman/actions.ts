"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pesanDb } from "@/lib/pesan-db";
import { bacaAngka, bacaUang, konteksAksi, type AksiState } from "@/lib/aksi";
import { idSchema, alasanSchema } from "@/lib/validations/gudang";

const TGL = /^\d{4}-\d{2}-\d{2}$/;

export async function buatPinjaman(_prev: AksiState, fd: FormData): Promise<AksiState> {
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const anggota = String(fd.get("member_id") ?? "");
  const pokok = bacaUang(fd.get("principal"));
  const jasa = bacaAngka(fd.get("rate_percent"));
  const tenor = Number(fd.get("tenor_months"));
  const tgl = String(fd.get("start_date") ?? "");
  if (!idSchema.safeParse(anggota).success) return { error: "Pilih anggota." };
  if (pokok === null || pokok <= 0) return { error: "Jumlah pinjaman harus lebih dari 0." };
  if (jasa === null || jasa > 10) return { error: "Jasa per bulan 0 sampai 10 persen." };
  if (!Number.isInteger(tenor) || tenor < 1 || tenor > 60) return { error: "Tenor 1 sampai 60 bulan." };
  if (!TGL.test(tgl)) return { error: "Tanggal tidak valid." };
  const catatan = String(fd.get("note") ?? "").trim().slice(0, 200);

  const { data, error } = await k.supabase.rpc("create_loan", {
    p_cooperative_id: k.koperasiId,
    p_member_id: anggota,
    p_principal: pokok,
    p_rate_percent: jasa,
    p_tenor_months: tenor,
    p_start_date: tgl,
    p_note: catatan || null,
  });
  if (error || !data) {
    console.error("buat pinjaman gagal:", error);
    return { error: pesanDb(error?.message, error?.code) };
  }
  revalidatePath("/cooperative/pinjaman");
  revalidatePath(`/cooperative/anggota/${anggota}`);
  redirect(`/cooperative/pinjaman/${data}`);
}

export async function bayarAngsuran(loanId: string, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (!idSchema.safeParse(loanId).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const jumlah = bacaUang(fd.get("amount"));
  const tgl = String(fd.get("paid_at") ?? "");
  if (jumlah === null || jumlah <= 0) return { error: "Jumlah bayar harus lebih dari 0." };
  if (!TGL.test(tgl)) return { error: "Tanggal tidak valid." };
  const catatan = String(fd.get("note") ?? "").trim().slice(0, 200);

  const { error } = await k.supabase.rpc("record_loan_payment", {
    p_loan_id: loanId,
    p_amount: jumlah,
    p_paid_at: tgl,
    p_note: catatan || null,
  });
  if (error) {
    console.error("bayar angsuran gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath(`/cooperative/pinjaman/${loanId}`);
  revalidatePath("/cooperative/pinjaman");
  return { sukses: "Pembayaran dicatat." };
}

export async function batalkanPembayaran(
  loanId: string, payId: string, _prev: AksiState, fd: FormData
): Promise<AksiState> {
  if (!idSchema.safeParse(loanId).success || !idSchema.safeParse(payId).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const p = alasanSchema.safeParse({ reason: fd.get("reason") });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Alasan tidak valid." };

  const { error } = await k.supabase.rpc("void_loan_payment", { p_payment_id: payId, p_reason: p.data.reason });
  if (error) {
    console.error("batal pembayaran gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath(`/cooperative/pinjaman/${loanId}`);
  revalidatePath("/cooperative/pinjaman");
  return { sukses: "Pembayaran dibatalkan." };
}

export async function batalkanPinjaman(loanId: string, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (!idSchema.safeParse(loanId).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const p = alasanSchema.safeParse({ reason: fd.get("reason") });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Alasan tidak valid." };

  const { error } = await k.supabase.rpc("void_loan", { p_loan_id: loanId, p_reason: p.data.reason });
  if (error) {
    console.error("batal pinjaman gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath(`/cooperative/pinjaman/${loanId}`);
  revalidatePath("/cooperative/pinjaman");
  return { sukses: "Pinjaman dibatalkan." };
}
