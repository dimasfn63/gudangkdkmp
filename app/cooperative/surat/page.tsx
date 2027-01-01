import { Suspense } from "react";
import Link from "next/link";
import { sesiManajer } from "@/lib/auth/manajer";
import { bersihkanCari, tanggalIndo } from "@/lib/dokumen";
import { Memuat } from "@/components/layout/memuat";

const NAMA: Record<string, string> = { draft: "Draf", final: "Final", archived: "Arsip" };
type SP = { q?: string; status?: string; dari?: string; sampai?: string };
const TGL = /^\d{4}-\d{2}-\d{2}$/;

async function Isi({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, koperasi } = await sesiManajer();
  const q = bersihkanCari(sp.q);
  const status = ["draft", "final", "archived"].includes(sp.status ?? "") ? sp.status! : "";
  const dari = TGL.test(sp.dari ?? "") ? sp.dari! : "";
  const sampai = TGL.test(sp.sampai ?? "") ? sp.sampai! : "";

  let kueri = supabase.from("letters")
    .select("id, letter_number, subject, recipient, letter_date, status")
    .eq("cooperative_id", koperasi.id)
    .order("letter_date", { ascending: false }).order("created_at", { ascending: false }).limit(200);
  if (status) kueri = kueri.eq("status", status);
  else kueri = kueri.neq("status", "archived");
  if (dari) kueri = kueri.gte("letter_date", dari);
  if (sampai) kueri = kueri.lte("letter_date", sampai);
  if (q) kueri = kueri.or(`letter_number.ilike.%${q}%,subject.ilike.%${q}%,recipient.ilike.%${q}%`);
  const { data: daftar, error } = await kueri;

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Generator Surat</h1>
        <Link href="/cooperative/surat/baru" className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]">+ Surat baru</Link>
      </div>
      <div className="flex gap-2 text-sm">
        <span className="rounded-full bg-[#C8102E] px-4 py-1.5 font-medium text-white">Daftar surat</span>
        <Link href="/cooperative/surat/kop" className="rounded-full border px-4 py-1.5 hover:bg-slate-50">Kop surat</Link>
      </div>
      <form method="get" className="grid gap-2 rounded-lg border bg-white p-3 sm:grid-cols-4">
        <input name="q" defaultValue={q} placeholder="Cari nomor, perihal, atau tujuan" className="rounded-md border border-slate-300 px-3 py-2 text-sm sm:col-span-2" />
        <select name="status" defaultValue={status} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
          <option value="">Draf dan final</option><option value="draft">Draf</option><option value="final">Final</option><option value="archived">Arsip</option>
        </select>
        <button className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">Cari</button>
        <label className="text-xs text-slate-600">Dari <input name="dari" type="date" defaultValue={dari} className="ml-1 rounded-md border border-slate-300 px-2 py-1 text-sm" /></label>
        <label className="text-xs text-slate-600">Sampai <input name="sampai" type="date" defaultValue={sampai} className="ml-1 rounded-md border border-slate-300 px-2 py-1 text-sm" /></label>
      </form>
      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL Paket C sudah dijalankan.</p>}
      {!error && (daftar ?? []).length === 0 && <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Belum ada surat. Klik + Surat baru.</p>}
      <div className="space-y-2">
        {(daftar ?? []).map((s) => (
          <Link key={s.id} href={`/cooperative/surat/${s.id}`} className="block rounded-lg border bg-white p-3 text-sm hover:bg-slate-50">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium">{s.subject}</p>
              <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-xs">{NAMA[s.status]}</span>
            </div>
            <p className="text-xs text-slate-600">{s.letter_number} · {tanggalIndo(s.letter_date)}</p>
            <p className="truncate text-xs text-slate-500">Kepada: {s.recipient.replace(/\n/g, " ")}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}

export default function Halaman({ searchParams }: { searchParams: Promise<SP> }) {
  return <Suspense fallback={<Memuat varian="isi" />}><Isi searchParams={searchParams} /></Suspense>;
}
