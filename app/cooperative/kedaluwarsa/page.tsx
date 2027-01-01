import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { formatAngka, hariIniJakarta } from "@/lib/format";
import { selisihHari, tambahHari } from "@/lib/tanggal";
import { Memuat } from "@/components/layout/memuat";

const PILIHAN = [7, 30, 90];

async function Isi({ searchParams }: { searchParams: Promise<{ hari?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const hariIni = hariIniJakarta();
  const pilih = PILIHAN.includes(Number(sp.hari)) ? Number(sp.hari) : 30;
  const batas = tambahHari(hariIni, pilih);

  const { data: rows, error } = await supabase
    .from("items_stock")
    .select("id, name, unit, stock, expiry_date")
    .eq("cooperative_id", koperasi.id)
    .eq("status", "active")
    .not("expiry_date", "is", null)
    .gt("stock", 0)
    .lte("expiry_date", batas)
    .order("expiry_date")
    .limit(500);

  const daftar = (rows ?? []).map((b) => ({
    ...b,
    sisa: selisihHari(hariIni, b.expiry_date as string),
  }));
  const lewat = daftar.filter((b) => b.sisa < 0);
  const dekat = daftar.filter((b) => b.sisa >= 0);

  const Baris = ({ b }: { b: (typeof daftar)[number] }) => (
    <li>
      <Link
        href={`/cooperative/stok/barang/${b.id}`}
        className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm hover:bg-slate-50"
      >
        <div>
          <p className="font-medium">{b.name}</p>
          <p className="text-xs text-slate-500">
            Stok {formatAngka(b.stock)} {b.unit} · kedaluwarsa {b.expiry_date}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
            b.sisa < 0
              ? "bg-red-100 text-red-800"
              : b.sisa <= 7
              ? "bg-amber-100 text-amber-800"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          {b.sisa < 0 ? `lewat ${-b.sisa} hari` : b.sisa === 0 ? "hari ini" : `${b.sisa} hari lagi`}
        </span>
      </Link>
    </li>
  );

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">Kedaluwarsa</h1>
        <p className="text-sm text-slate-600">
          Barang yang stoknya masih ada dan kedaluwarsa dalam {pilih} hari ke depan.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Rentang hari">
        {PILIHAN.map((h) => (
          <Link
            key={h}
            href={`/cooperative/kedaluwarsa?hari=${h}`}
            aria-current={h === pilih ? "true" : undefined}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              h === pilih ? "border-[#C8102E] bg-red-50 text-[#C8102E]" : "hover:bg-slate-50"
            }`}
          >
            {h} hari
          </Link>
        ))}
      </div>

      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL Paket A sudah dijalankan.
        </p>
      )}

      {!error && daftar.length === 0 && (
        <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">
          Tidak ada barang yang mendekati kedaluwarsa. Tanggal kedaluwarsa diisi saat penerimaan barang
          atau lewat menu Ubah di data barang.
        </p>
      )}

      {lewat.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-[#C8102E]">Sudah kedaluwarsa ({lewat.length})</h2>
          <ul className="space-y-2">{lewat.map((b) => <Baris key={b.id} b={b} />)}</ul>
          <p className="text-xs text-slate-500">
            Barang yang dibuang atau dimusnahkan dikeluarkan lewat Stok opname atau catatan Barang keluar.
          </p>
        </section>
      )}
      {dekat.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Segera kedaluwarsa ({dekat.length})</h2>
          <ul className="space-y-2">{dekat.map((b) => <Baris key={b.id} b={b} />)}</ul>
        </section>
      )}
    </main>
  );
}

export default function KedaluwarsaPage({ searchParams }: { searchParams: Promise<{ hari?: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
