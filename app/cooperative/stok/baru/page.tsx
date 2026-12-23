import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { BarangForm } from "../barang-form";
import { tambahBarang } from "../actions";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="stok" />
      <main className="mx-auto max-w-2xl p-4 sm:p-6">
        <Link href="/cooperative/stok" className="text-sm text-[#C8102E] hover:underline">
          &larr; Kembali ke daftar
        </Link>
        <h1 className="mt-3 mb-4 text-2xl font-bold">Tambah barang</h1>
        <BarangForm
          action={tambahBarang}
          labelTombol="Simpan barang"
          batalHref="/cooperative/stok"
        />
      </main>
    </>
  );
}

export default function TambahBarangPage() {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi />
    </Suspense>
  );
}
