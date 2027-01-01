import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { UmkmForm } from "../umkm-form";
import { tambahUmkm } from "../actions";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  return (
    <>
      <main className="mx-auto max-w-2xl p-4 sm:p-6">
        <Link href="/cooperative/umkm" className="text-sm text-[#C8102E] hover:underline">
          &larr; Kembali ke daftar
        </Link>
        <h1 className="mt-3 mb-4 text-2xl font-bold">Tambah UMKM</h1>
        <UmkmForm action={tambahUmkm} labelTombol="Simpan UMKM" />
      </main>
    </>
  );
}

export default function TambahUmkmPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
