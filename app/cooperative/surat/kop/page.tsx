import { Suspense } from "react";
import Link from "next/link";
import { sesiManajer } from "@/lib/auth/manajer";
import { ambilKop } from "@/lib/dokumen";
import { FormKop } from "./form-kop";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const { supabase, koperasi } = await sesiManajer();
  const { kop } = await ambilKop(supabase, koperasi.id, koperasi.name);
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Kop surat</h1>
      </div>
      <div className="flex gap-2 text-sm">
        <Link href="/cooperative/surat" className="rounded-full border px-4 py-1.5 hover:bg-slate-50">Daftar surat</Link>
        <span className="rounded-full bg-[#C8102E] px-4 py-1.5 font-medium text-white">Kop surat</span>
      </div>
      <p className="text-sm text-slate-600">Dipakai pada Surat Terima Barang dan semua surat.</p>
      <FormKop kop={kop} />
    </main>
  );
}

export default function Halaman() {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi /></Suspense>;
}
