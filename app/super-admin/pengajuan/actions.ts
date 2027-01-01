"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { pesanDb } from "@/lib/pesan-db";
import { buatToken, tanggalKedaluwarsa, tautanWa } from "@/lib/akses";
import { undanganLangsungSchema } from "@/lib/validations/akses";

export type HasilTautan = {
  error?: string;
  tautan?: string;
  wa?: string;
  selesai?: string;
};

async function pangkalUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function pastikanAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { supabase, ok: false as const, pesan: "Sesi berakhir. Silakan masuk lagi." };
  const { data: sa } = await supabase.rpc("is_platform_admin");
  if (sa !== true) return { supabase, ok: false as const, pesan: "Hanya Super Admin yang dapat melakukan ini." };
  return { supabase, ok: true as const, pesan: "" };
}

function teksUndangan(nama: string, koperasi: string, tautan: string) {
  return (
    `Assalamualaikum ${nama}. Pengajuan akses Gudang-KDKMP untuk ${koperasi} sudah disetujui. ` +
    `Silakan buat kata sandi lewat tautan berikut (berlaku 7 hari, hanya sekali pakai): ${tautan}`
  );
}

export async function setujuiPengajuan(_prev: HasilTautan, formData: FormData): Promise<HasilTautan> {
  const { supabase, ok, pesan } = await pastikanAdmin();
  if (!ok) return { error: pesan };
  const id = String(formData.get("id") ?? "");
  const nama = String(formData.get("nama") ?? "");
  const koperasi = String(formData.get("koperasi") ?? "");
  const wa = String(formData.get("wa") ?? "");

  const { token, hash } = buatToken();
  const { error } = await supabase.rpc("approve_access_request", {
    p_request_id: id,
    p_token_hash: hash,
    p_expires_at: tanggalKedaluwarsa(),
  });
  if (error) return { error: pesanDb(error.message, error.code) };

  const tautan = `${await pangkalUrl()}/undangan/${token}`;
  return { selesai: "Pengajuan disetujui, koperasi dibuat.", tautan, wa: tautanWa(wa, teksUndangan(nama, koperasi, tautan)) };
}

export async function tolakPengajuan(_prev: HasilTautan, formData: FormData): Promise<HasilTautan> {
  const { supabase, ok, pesan } = await pastikanAdmin();
  if (!ok) return { error: pesan };
  const { error } = await supabase.rpc("reject_access_request", {
    p_request_id: String(formData.get("id") ?? ""),
    p_reason: String(formData.get("alasan") ?? "").trim(),
  });
  if (error) return { error: pesanDb(error.message, error.code) };
  revalidatePath("/super-admin/pengajuan");
  return { selesai: "Pengajuan ditolak." };
}

// Tautan baru untuk undangan yang sudah ada (tautan lama dicabut otomatis).
export async function tautanBaru(_prev: HasilTautan, formData: FormData): Promise<HasilTautan> {
  const { supabase, ok, pesan } = await pastikanAdmin();
  if (!ok) return { error: pesan };
  const id = String(formData.get("id") ?? "");

  const { data: u } = await supabase
    .from("invitations")
    .select("cooperative_id, role, email, full_name, whatsapp, cooperatives(name)")
    .eq("id", id)
    .single();
  if (!u) return { error: "Undangan tidak ditemukan." };
  const koperasi = (u.cooperatives as unknown as { name: string } | null)?.name ?? "";

  const { token, hash } = buatToken();
  const { error } = await supabase.rpc("create_invitation", {
    p_cooperative_id: u.cooperative_id,
    p_role: u.role,
    p_email: u.email,
    p_full_name: u.full_name,
    p_whatsapp: u.whatsapp,
    p_token_hash: hash,
    p_expires_at: tanggalKedaluwarsa(),
  });
  if (error) return { error: pesanDb(error.message, error.code) };

  const tautan = `${await pangkalUrl()}/undangan/${token}`;
  return { selesai: "Tautan baru dibuat. Tautan lama tidak berlaku lagi.", tautan, wa: tautanWa(u.whatsapp, teksUndangan(u.full_name, koperasi, tautan)) };
}

export async function cabutUndangan(_prev: HasilTautan, formData: FormData): Promise<HasilTautan> {
  const { supabase, ok, pesan } = await pastikanAdmin();
  if (!ok) return { error: pesan };
  const { error } = await supabase.rpc("revoke_invitation", { p_id: String(formData.get("id") ?? "") });
  if (error) return { error: pesanDb(error.message, error.code) };
  revalidatePath("/super-admin/undangan");
  return { selesai: "Undangan dicabut." };
}

export async function undanganLangsung(_prev: HasilTautan, formData: FormData): Promise<HasilTautan> {
  const { supabase, ok, pesan } = await pastikanAdmin();
  if (!ok) return { error: pesan };
  const parsed = undanganLangsungSchema.safeParse({
    cooperative_id: formData.get("cooperative_id"),
    role: formData.get("role"),
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    whatsapp: formData.get("whatsapp") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  const d = parsed.data;

  const { data: k } = await supabase.from("cooperatives").select("name").eq("id", d.cooperative_id).single();
  const { token, hash } = buatToken();
  const { error } = await supabase.rpc("create_invitation", {
    p_cooperative_id: d.cooperative_id,
    p_role: d.role,
    p_email: d.email,
    p_full_name: d.full_name,
    p_whatsapp: d.whatsapp || null,
    p_token_hash: hash,
    p_expires_at: tanggalKedaluwarsa(),
  });
  if (error) return { error: pesanDb(error.message, error.code) };

  const tautan = `${await pangkalUrl()}/undangan/${token}`;
  return { selesai: "Undangan dibuat.", tautan, wa: tautanWa(d.whatsapp || null, teksUndangan(d.full_name, k?.name ?? "", tautan)) };
}
