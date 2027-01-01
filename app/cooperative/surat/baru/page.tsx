import { Suspense } from "react";
import Link from "next/link";
import { sesiManajer } from "@/lib/auth/manajer";
import { ambilKop } from "@/lib/dokumen";
import { hariIniJakarta } from "@/lib/format";
import { FormSurat } from "../form-surat";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const { supabase, koperasi } = await sesiManajer();
  const { kop } = await ambilKop(supabase, koperasi.id, koperasi.name);
  const hariIni = hariIniJakarta();
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/surat" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar surat</Link>
      <h1 className="text-2xl font-bold">Surat baru</h1>
      <FormSurat
        id={null}
        awal={{
          letter_number: "", attachment: "", subject: "", recipient: "", place: kop.city ?? "", letter_date: hariIni,
          body: "", signer_name: kop.signer_name ?? "", signer_title: kop.signer_title ?? "", cc: "",
        }}
      />
    </main>
  );
}

export default function Halaman() {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi /></Suspense>;
}
