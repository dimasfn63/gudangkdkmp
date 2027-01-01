import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sesiGudang } from "@/lib/auth/gudang";
import { idSchema } from "@/lib/validations/gudang";
import { adalahKertas, ambilKop } from "@/lib/dokumen";
import { StbKertas } from "@/components/dokumen/stb-kertas";
import { TombolCetak } from "@/components/dokumen/tombol-cetak";
import { BatalAlasan } from "@/components/layout/batal-alasan";
import { batalkanStb } from "../actions";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { supabase, koperasi } = await sesiGudang();
  const { data: n } = await supabase.from("delivery_notes").select("*").eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!n) notFound();
  const [{ data: it }, { kop, diatur }] = await Promise.all([
    supabase.from("delivery_note_items").select("item_name, spec, qty, unit, condition, remarks").eq("note_id", id).order("line_no"),
    ambilKop(supabase, koperasi.id, koperasi.name),
  ]);
  const batal = n.status === "void";

  return (
    <main className="mx-auto max-w-4xl space-y-3 p-4 sm:p-6">
      <div className="space-y-3 tanpa-cetak">
        <Link href="/cooperative/stb" className="text-sm text-[#C8102E] hover:underline">&larr; Riwayat STB</Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Pratinjau STB {batal && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-normal">Dibatalkan</span>}</h1>
          <div className="flex flex-wrap items-center gap-2">
            {!batal && <Link href={`/cooperative/stb/${id}/edit`} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">Ubah</Link>}
            <TombolCetak />
          </div>
        </div>
        {batal && <p className="rounded-md bg-slate-100 p-3 text-sm">Alasan batal: {n.void_reason}</p>}
        {!diatur && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            Kop surat belum diatur, jadi yang tampil hanya nama koperasi. Manajer bisa mengaturnya di menu Surat &rarr; Kop surat.
          </p>
        )}
        <p className="text-xs text-slate-500">Di jendela cetak pilih printer, atau pilih &ldquo;Simpan sebagai PDF&rdquo;. Atur skala 100% dan matikan header/footer browser.</p>
      </div>
      <StbKertas
        kop={kop}
        d={{
          do_number: n.do_number, po_number: n.po_number, note_date: n.note_date, note_time: n.note_time,
          sender_name: n.sender_name, sender_address: n.sender_address, receiver_name: n.receiver_name,
          paper: adalahKertas(n.paper) ? n.paper : "A4", copies: n.copies, table_rows: n.table_rows,
          items: (it ?? []).map((x) => ({ ...x, qty: Number(x.qty) })),
        }}
      />
      {!batal && (
        <div className="tanpa-cetak">
          <BatalAlasan aksi={batalkanStb.bind(null, id)} label="Batalkan STB ini" catatan="STB yang dibatalkan tidak bisa diubah lagi, tetapi tetap tercatat." konfirmasi="Batalkan STB ini?" />
        </div>
      )}
    </main>
  );
}

export default function Halaman({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi params={params} /></Suspense>;
}
