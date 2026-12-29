"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pesanDb } from "@/lib/pesan-db";
import { konteksAksi, kosong, type AksiState } from "@/lib/aksi";
import { idSchema } from "@/lib/validations/gudang";
import { adalahKertas } from "@/lib/dokumen";

export async function simpanStb(id: string | null, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (id !== null && !idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };

  let items: unknown;
  try {
    items = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return { error: "Daftar barang tidak valid." };
  }
  if (!Array.isArray(items)) return { error: "Daftar barang tidak valid." };
  const bersih = items
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((x) => ({
      item_name: String(x.item_name ?? "").trim(),
      spec: String(x.spec ?? "").trim(),
      qty: String(x.qty ?? "").trim().replace(/\./g, "").replace(",", "."),
      unit: String(x.unit ?? "").trim(),
      condition: String(x.condition ?? "").trim(),
      remarks: String(x.remarks ?? "").trim(),
    }))
    .filter((x) => x.item_name !== "" || x.qty !== "");
  if (bersih.length === 0) return { error: "Isi minimal satu barang." };
  for (const [i, x] of bersih.entries()) {
    if (x.item_name === "") return { error: `Baris ${i + 1}: nama barang belum diisi.` };
    const n = Number(x.qty);
    if (!Number.isFinite(n) || n <= 0) return { error: `Baris ${i + 1}: jumlah harus lebih dari 0.` };
  }

  const kertas = String(fd.get("paper") ?? "A4");
  if (!adalahKertas(kertas)) return { error: "Ukuran kertas tidak valid." };
  const baris = kosong(fd.get("table_rows"));
  const header = {
    do_number: kosong(fd.get("do_number")) ?? "",
    po_number: kosong(fd.get("po_number")) ?? "",
    note_date: String(fd.get("note_date") ?? ""),
    note_time: kosong(fd.get("note_time")) ?? "",
    sender_name: kosong(fd.get("sender_name")) ?? "",
    sender_address: kosong(fd.get("sender_address")) ?? "",
    receiver_name: kosong(fd.get("receiver_name")) ?? "",
    paper: kertas,
    copies: String(fd.get("copies") ?? "2") === "1" ? 1 : 2,
    table_rows: baris ?? "",
  };

  const { data, error } = await k.supabase.rpc("save_delivery_note", {
    p_cooperative_id: k.koperasiId,
    p_id: id,
    p_header: header,
    p_items: bersih,
  });
  if (error || !data) {
    console.error("simpan STB gagal:", error);
    return { error: pesanDb(error?.message, error?.code) };
  }
  revalidatePath("/cooperative/stb");
  redirect(`/cooperative/stb/${data}`);
}

export async function batalkanStb(id: string, _prev: AksiState, fd: FormData): Promise<AksiState> {
  if (!idSchema.safeParse(id).success) return { error: "Data tidak valid." };
  const k = await konteksAksi();
  if ("error" in k) return { error: k.error };
  const alasan = String(fd.get("reason") ?? "").trim();
  if (alasan.length < 3) return { error: "Alasan minimal 3 karakter." };
  const { error } = await k.supabase.rpc("void_delivery_note", { p_id: id, p_reason: alasan });
  if (error) {
    console.error("batal STB gagal:", error);
    return { error: pesanDb(error.message, error.code) };
  }
  revalidatePath("/cooperative/stb");
  revalidatePath(`/cooperative/stb/${id}`);
  return {};
}
