"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { koperasiBaruSchema } from "@/lib/validations/koperasi";

export type BuatKoperasiState = { error?: string; sukses?: string };

export async function buatKoperasi(
  _prev: BuatKoperasiState,
  formData: FormData
): Promise<BuatKoperasiState> {
  // 1. Pastikan pemanggil adalah Super Admin (diperiksa ulang di server).
  const supabase = await createClient();
  const { data: sesi } = await supabase.auth.getClaims();
  if (!sesi?.claims) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const { data: superAdmin } = await supabase.rpc("is_platform_admin");
  if (superAdmin !== true) {
    return { error: "Hanya Super Admin yang dapat membuat koperasi." };
  }

  // 2. Validasi isian.
  const parsed = koperasiBaruSchema.safeParse({
    name: formData.get("name"),
    village: formData.get("village"),
    district: formData.get("district"),
    regency: formData.get("regency"),
    province: formData.get("province"),
    manager_name: formData.get("manager_name"),
    manager_email: formData.get("manager_email"),
    manager_password: formData.get("manager_password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }
  const d = parsed.data;

  const admin = createAdminClient();

  // 3. Buat koperasi dulu (gagal cepat jika sudah ada yang sama).
  const { data: koperasi, error: errKoperasi } = await admin
    .from("cooperatives")
    .insert({
      name: d.name,
      village: d.village,
      district: d.district,
      regency: d.regency,
      province: d.province,
      status: "active",
      created_by: sesi.claims.sub,
    })
    .select("id")
    .single();

  if (errKoperasi || !koperasi) {
    if (errKoperasi?.code === "23505") {
      return {
        error: "Koperasi dengan nama dan wilayah yang sama sudah terdaftar.",
      };
    }
    console.error("buat koperasi gagal:", errKoperasi);
    return {
      error: `Gagal menyimpan koperasi. (kode: ${errKoperasi?.code ?? "?"})`,
    };
  }

  // 4. Buat akun manajer (email langsung terkonfirmasi).
  const { data: akun, error: errAkun } = await admin.auth.admin.createUser({
    email: d.manager_email,
    password: d.manager_password,
    email_confirm: true,
    user_metadata: { full_name: d.manager_name },
  });

  if (errAkun || !akun?.user) {
    await admin.from("cooperatives").delete().eq("id", koperasi.id);
    if (errAkun?.code === "email_exists") {
      return { error: "Email manajer sudah terdaftar di sistem." };
    }
    console.error("buat akun manajer gagal:", errAkun);
    return { error: "Gagal membuat akun manajer. Koperasi dibatalkan." };
  }

  // 5. Hubungkan manajer dengan koperasi.
  const { error: errAnggota } = await admin
    .from("cooperative_memberships")
    .insert({
      cooperative_id: koperasi.id,
      user_id: akun.user.id,
      role: "manager",
    });

  if (errAnggota) {
    console.error("hubungkan manajer gagal:", errAnggota);
    await admin.auth.admin.deleteUser(akun.user.id);
    await admin.from("cooperatives").delete().eq("id", koperasi.id);
    return { error: "Gagal menghubungkan manajer. Semua dibatalkan." };
  }

  // 6. Segarkan daftar di dashboard Super Admin.
  revalidatePath("/super-admin");

  return {
    sukses: `Koperasi "${d.name}" dibuat. Akun manajer: ${d.manager_email}. Sampaikan kata sandi awal secara pribadi.`,
  };
}
