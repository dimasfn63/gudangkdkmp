"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pesanDb } from "@/lib/pesan-db";
import { konteksAksi, kosong, type AksiState } from "@/lib/aksi";
import { idSchema } from "@/lib/validations/gudang";

const TGL = /^\d{4}-\d{2}-\d{2}$/;
const teks = (fd: FormData, n: string) => String(fd.get(n) ?? "").replace(/\r\n/g, "\n").trim();

export async function simpanSurat(id: string | null, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (id !== null && !idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  const tanggal = teks(fd, "letter_date");
  if (!TGL.test(tanggal)) return { error: "Tanggal surat tidak valid." };
  if (teks(fd, "subject").length < 3) return { error: "Perihal minimal 3 karakter." };
  if (teks(fd, "recipient").length < 2) return { error: "Tujuan surat belum diisi." };
  if (teks(fd, "body").length < 3) return { error: "Isi surat belum diisi." };

  const data = {
    letter_number: teks(fd, "letter_number"),
    attachment: teks(fd, "attachment"),
    subject: teks(fd, "subject"),
    recipient: teks(fd, "recipient"),
    place: teks(fd, "place"),
    letter_date: tanggal,
    body: teks(fd, "body"),
    signer_name: teks(fd, "signer_name"),
    signer_title: teks(fd, "signer_title"),
    cc: teks(fd, "cc"),
  };
  const { data: hasil, error } = await k.supabase.rpc("save_letter", { p_cooperative_id: k.koperasiId, p_id: id, p_data: data });
  if (error || !hasil) {
    console.error("simpan surat gagal:", error);
    if (error?.code === "23505") return { error: "Nomor surat bentrok. Coba simpan lagi." };
    return { error: pesanDb(error?.message, error?.code) };
  }
  revalidatePath("/cooperative/surat");
  redirect(`/cooperative/surat/${hasil}`);
}

export async function ubahStatusSurat(id: string, status: "draft" | "final" | "archived", _prev: AksiState): Promise<AksiState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const { error } = await k.supabase.rpc("set_letter_status", { p_id: id, p_status: status });
  if (error) {
    console.error("ubah status surat gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath("/cooperative/surat");
  revalidatePath(`/cooperative/surat/${id}`);
  return {};
}

export async function simpanKop(_prev: AksiState, fd: FormData): Promise<AksiState> {
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const logo = String(fd.get("logo") ?? "");
  if (logo && (!logo.startsWith("data:image/") || logo.length > 400000)) return { error: "Logo tidak valid atau terlalu besar." };
  const { error } = await k.supabase.rpc("save_letterhead", {
    p_cooperative_id: k.koperasiId,
    p_org_name: teks(fd, "org_name"),
    p_address: teks(fd, "address"),
    p_contact: teks(fd, "contact"),
    p_logo: logo || null,
    p_clear_logo: String(fd.get("hapus_logo") ?? "") === "1" && !logo,
    p_city: teks(fd, "city"),
    p_suffix: teks(fd, "number_suffix"),
    p_signer_name: teks(fd, "signer_name"),
    p_signer_title: teks(fd, "signer_title"),
  });
  if (error) {
    console.error("simpan kop gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath("/cooperative/surat", "layout");
  revalidatePath("/cooperative/stb", "layout");
  return { sukses: "Kop surat disimpan." };
}
