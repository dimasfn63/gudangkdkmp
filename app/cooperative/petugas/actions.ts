"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { idSchema, petugasBaruSchema, sandiBaruSchema } from "@/lib/validations/petugas";

export type PetugasState = { error?: string; sukses?: string };

// Memastikan pemanggil adalah manajer/admin koperasi (diperiksa di server).
async function pastikanManajer() {
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." } as const;

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return { error: "Koperasi Anda tidak ditemukan." } as const;

  const { data: boleh } = await supabase.rpc("has_cooperative_role", {
    p_cooperative_id: koperasi.id,
    p_roles: ["cooperative_admin", "manager"],
  });
  if (boleh !== true) {
    return { error: "Hanya manajer yang dapat mengelola petugas." } as const;
  }
  return { supabase, koperasi } as const;
}

export async function tambahPetugas(
  _prev: PetugasState,
  formData: FormData
): Promise<PetugasState> {
  const cek = await pastikanManajer();
  if ("error" in cek) return { error: cek.error };

  const parsed = petugasBaruSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const d = parsed.data;

  const admin = createAdminClient();
  const { data: akun, error: errAkun } = await admin.auth.admin.createUser({
    email: d.email,
    password: d.password,
    email_confirm: true,
    user_metadata: { full_name: d.full_name },
  });
  if (errAkun || !akun?.user) {
    if (errAkun?.code === "email_exists") {
      return { error: "Email ini sudah terdaftar di sistem." };
    }
    console.error("buat akun petugas gagal:", errAkun);
    return { error: "Gagal membuat akun petugas." };
  }

  const { error: errAnggota } = await admin.from("cooperative_memberships").insert({
    cooperative_id: cek.koperasi.id,
    user_id: akun.user.id,
    role: d.role,
  });
  if (errAnggota) {
    console.error("hubungkan petugas gagal:", errAnggota);
    await admin.auth.admin.deleteUser(akun.user.id);
    return { error: "Gagal menghubungkan petugas ke koperasi. Dibatalkan." };
  }

  revalidatePath("/cooperative/petugas");
  return {
    sukses: `Akun ${d.email} dibuat. Sampaikan kata sandi awal secara pribadi dan minta petugas menggantinya.`,
  };
}

export async function ubahStatusPetugas(
  userId: string,
  status: "active" | "inactive",
  _prev: PetugasState
): Promise<PetugasState> {
  if (!idSchema.safeParse(userId).success) return { error: "Data tidak valid." };

  const cek = await pastikanManajer();
  if ("error" in cek) return { error: cek.error };

  const { error } = await cek.supabase.rpc("set_staff_status", {
    p_cooperative_id: cek.koperasi.id,
    p_user_id: userId,
    p_status: status,
  });
  if (error) {
    console.error("ubah status petugas gagal:", error);
    if (error.message.includes("PERAN_TIDAK_BOLEH_DIUBAH")) {
      return { error: "Hanya kasir dan petugas gudang yang bisa diubah." };
    }
    return { error: `Gagal mengubah status. (kode: ${error.code ?? "?"})` };
  }

  revalidatePath("/cooperative/petugas");
  return {};
}

export async function resetSandiPetugas(
  userId: string,
  _prev: PetugasState,
  formData: FormData
): Promise<PetugasState> {
  if (!idSchema.safeParse(userId).success) return { error: "Data tidak valid." };

  const cek = await pastikanManajer();
  if ("error" in cek) return { error: cek.error };

  const parsed = sandiBaruSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  // Pastikan targetnya kasir/petugas gudang di koperasi ini (daftar sudah
  // dibatasi database untuk koperasi pemanggil).
  const { data: staf, error: errStaf } = await cek.supabase.rpc("list_staff", {
    p_cooperative_id: cek.koperasi.id,
  });
  if (errStaf) return { error: "Gagal memeriksa petugas." };
  const target = (staf ?? []).find(
    (s: { user_id: string; role: string }) => s.user_id === userId
  );
  if (!target || (target.role !== "cashier" && target.role !== "warehouse")) {
    return { error: "Petugas tidak ditemukan." };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, {
    password: parsed.data.password,
  });
  if (error) {
    console.error("reset sandi gagal:", error);
    return { error: "Gagal mengganti kata sandi." };
  }
  return { sukses: "Kata sandi diganti. Sampaikan secara pribadi." };
}
