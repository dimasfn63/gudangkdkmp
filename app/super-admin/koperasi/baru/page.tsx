import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";
import { KoperasiForm } from "./koperasi-form";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: superAdmin } = await supabase.rpc("is_platform_admin");
  if (superAdmin !== true) redirect("/dashboard");

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-2xl p-4 sm:p-6">
        <Link href="/super-admin" className="text-sm text-[#C8102E] hover:underline">
          &larr; Kembali ke daftar koperasi
        </Link>
        <h1 className="mt-3 mb-4 text-2xl font-bold">Tambah koperasi</h1>
        <KoperasiForm />
      </main>
    </>
  );
}

export default function TambahKoperasiPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
