import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { idSchema } from "@/lib/validations/umkm";
import { UmkmForm } from "../umkm-form";
import { ubahUmkm } from "../actions";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const { data: umkm } = await supabase
    .from("umkm")
    .select(
      "id, business_name, business_type, description, owner_name, phone, address, rt, rw, village, status, notes"
    )
    .eq("id", id)
    .eq("cooperative_id", koperasi.id)
    .maybeSingle();

  if (!umkm) notFound();

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="umkm" />
      <main className="mx-auto max-w-2xl p-4 sm:p-6">
        <Link href="/cooperative/umkm" className="text-sm text-[#C8102E] hover:underline">
          &larr; Kembali ke daftar
        </Link>
        <h1 className="mt-3 mb-4 text-2xl font-bold">Ubah data UMKM</h1>
        <UmkmForm
          action={ubahUmkm.bind(null, id)}
          awal={umkm}
          labelTombol="Simpan perubahan"
        />
      </main>
    </>
  );
}

export default function UbahUmkmPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi params={params} />
    </Suspense>
  );
}
