import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { formatAngka, formatRupiah, hariIniJakarta } from "@/lib/format";
import { NAMA_METODE } from "@/lib/kasir";
import { ambilLaporan } from "@/lib/laporan";
import { akhirBulan, awalBulan, tambahHari, tanggalValid } from "@/lib/tanggal";
import { Memuat } from "@/components/layout/memuat";

async function Isi({
  searchParams,
}: {
  searchParams: Promise<{ dari?: string; sampai?: string }>;
}) {
  const sp = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran)) redirect("/cooperative/dashboard");

  const hariIni = hariIniJakarta();
  const awalIni = awalBulan(hariIni);
  const bulanLalu = awalBulan(tambahHari(awalIni, -1));
  const dari = tanggalValid(sp.dari) ? sp.dari : awalIni;
  const sampai = tanggalValid(sp.sampai) ? sp.sampai : hariIni;

  const lap = await ambilLaporan(supabase, koperasi.id, dari, sampai);
  const r = lap.ringkasan;
  const maks = Math.max(1, ...lap.harian.map((h) => h.total));
  const rata = r.trx_count > 0 ? r.total / r.trx_count : 0;

  const pintasan = [
    { teks: "Hari ini", dari: hariIni, sampai: hariIni },
    { teks: "7 hari", dari: tambahHari(hariIni, -6), sampai: hariIni },
    { teks: "Bulan ini", dari: awalIni, sampai: hariIni },
    { teks: "Bulan lalu", dari: bulanLalu, sampai: akhirBulan(bulanLalu) },
  ];

  const kartu = (judul: string, nilai: string, sub?: string) => (
    <div className="rounded-lg border bg-white p-4">
      <p className="text-sm text-slate-500">{judul}</p>
      <p className="text-2xl font-bold">{nilai}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );

  return (
    <>
      <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Laporan penjualan</h1>

        <div className="space-y-3 rounded-lg border bg-white p-3">
          <div className="flex flex-wrap gap-2">
            {pintasan.map((p) => (
              <Link
                key={p.teks}
                href={`/cooperative/laporan?dari=${p.dari}&sampai=${p.sampai}`}
                className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
              >
                {p.teks}
              </Link>
            ))}
          </div>
          <form className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label htmlFor="dari" className="text-sm font-medium">Dari</label>
              <input id="dari" name="dari" type="date" defaultValue={dari} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="sampai" className="text-sm font-medium">Sampai</label>
              <input id="sampai" name="sampai" type="date" defaultValue={sampai} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">Tampilkan</button>
            <a
              href={`/cooperative/laporan/export?dari=${dari}&sampai=${sampai}`}
              className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Unduh Excel
            </a>
          </form>
        </div>

        {lap.error && (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{lap.error}</p>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          {kartu("Penjualan bersih", formatRupiah(r.total - r.return_amount), `${r.trx_count} transaksi, setelah retur`)}
          {kartu("Laba kotor", formatRupiah(r.gross_profit), "subtotal − diskon − harga beli")}
          {kartu("Rata-rata per transaksi", formatRupiah(rata))}
          {kartu("Diskon diberikan", formatRupiah(r.discount))}
          {kartu("PPN dipungut", formatRupiah(r.tax), "bukan pendapatan koperasi")}
          {kartu("Transaksi dibatalkan", String(r.voided_count))}
          {kartu("Retur", formatRupiah(r.return_amount), `${r.return_count} retur`)}
        </div>

        <section className="rounded-lg border bg-white p-4">
          <h2 className="mb-3 font-semibold">Per hari</h2>
          {lap.harian.length === 0 && <p className="text-sm text-slate-500">Tidak ada data.</p>}
          <div className="space-y-1.5">
            {lap.harian.map((h) => (
              <div key={h.day} className="flex items-center gap-2 text-xs">
                <span className="w-20 shrink-0 text-slate-500">{h.day.slice(5).split("-").reverse().join("/")}</span>
                <div className="h-4 flex-1 rounded bg-slate-100">
                  <div
                    className="h-4 rounded bg-[#C8102E]"
                    style={{ width: `${Math.round((h.total / maks) * 100)}%` }}
                  />
                </div>
                <span className="w-28 shrink-0 text-right font-medium">{formatRupiah(h.total)}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-lg border bg-white p-4">
            <h2 className="mb-2 font-semibold">Barang terlaris</h2>
            {lap.terlaris.length === 0 && <p className="text-sm text-slate-500">Tidak ada data.</p>}
            <ol className="space-y-2 text-sm">
              {lap.terlaris.map((t, i) => (
                <li key={`${t.item_name}-${t.unit}`} className="flex justify-between gap-2">
                  <span>
                    {i + 1}. {t.item_name}
                    <span className="block text-xs text-slate-500">
                      {formatAngka(t.quantity)} {t.unit} · laba {formatRupiah(t.profit)}
                    </span>
                  </span>
                  <span className="font-medium">{formatRupiah(t.revenue)}</span>
                </li>
              ))}
            </ol>
          </section>
          <section className="rounded-lg border bg-white p-4">
            <h2 className="mb-2 font-semibold">Per metode bayar</h2>
            {lap.perMetode.length === 0 && <p className="text-sm text-slate-500">Tidak ada data.</p>}
            <ul className="space-y-2 text-sm">
              {lap.perMetode.map((m) => (
                <li key={m.payment_method} className="flex justify-between">
                  <span>{NAMA_METODE[m.payment_method] ?? m.payment_method} ({m.trx_count}) <span className="text-xs text-slate-500">setelah retur</span></span>
                  <span className="font-medium">{formatRupiah(m.total)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <p className="text-xs text-slate-500">
          Laba kotor memakai harga beli saat barang terjual dan belum dikurangi biaya operasional.
          Transaksi yang dibatalkan tidak dihitung; retur sudah dikurangkan pada tanggal retur.
        </p>
      </main>
    </>
  );
}

export default function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ dari?: string; sampai?: string }>;
}) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
