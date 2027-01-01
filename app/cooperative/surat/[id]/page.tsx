import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sesiManajer } from "@/lib/auth/manajer";
import { idSchema } from "@/lib/validations/gudang";
import { ambilKop } from "@/lib/dokumen";
import { SuratKertas } from "@/components/dokumen/surat-kertas";
import { TombolCetak } from "@/components/dokumen/tombol-cetak";
import { TombolStatusSurat } from "./aksi-surat";
import { Memuat } from "@/components/layout/memuat";

const NAMA = { draft: "Draf", final: "Final", archived: "Arsip" } as const;

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { supabase, koperasi } = await sesiManajer();
  const { data: s } = await supabase.from("letters").select("*").eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!s) notFound();
  const { kop, diatur } = await ambilKop(supabase, koperasi.id, koperasi.name);
  const status = s.status as keyof typeof NAMA;

  return (
    <main className="mx-auto max-w-4xl space-y-3 p-4 sm:p-6">
      <div className="space-y-3 tanpa-cetak">
        <Link href="/cooperative/surat" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar surat</Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Pratinjau surat <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-normal">{NAMA[status]}</span></h1>
          <div className="flex flex-wrap items-center gap-2">
            {status === "draft" && <Link href={`/cooperative/surat/${id}/edit`} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">Ubah</Link>}
            {status === "draft" && <TombolStatusSurat id={id} ke="final" label="Tandai final" />}
            {status === "final" && <TombolStatusSurat id={id} ke="draft" label="Kembalikan ke draf" />}
            {status !== "archived" ? <TombolStatusSurat id={id} ke="archived" label="Arsipkan" /> : <TombolStatusSurat id={id} ke="draft" label="Keluarkan dari arsip" />}
            <TombolCetak />
          </div>
        </div>
        {!diatur && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            Kop surat belum diatur. <Link href="/cooperative/surat/kop" className="underline">Atur kop surat</Link> agar nama, alamat, dan logo tampil.
          </p>
        )}
        <p className="text-xs text-slate-500">Di jendela cetak pilih printer, atau &ldquo;Simpan sebagai PDF&rdquo;. Atur skala 100% dan matikan header/footer browser.</p>
      </div>
      <SuratKertas
        kop={kop}
        d={{
          letter_number: s.letter_number, attachment: s.attachment, subject: s.subject, recipient: s.recipient,
          place: s.place, letter_date: s.letter_date, body: s.body, signer_name: s.signer_name,
          signer_title: s.signer_title, cc: s.cc,
        }}
      />
    </main>
  );
}

export default function Halaman({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi params={params} /></Suspense>;
}
