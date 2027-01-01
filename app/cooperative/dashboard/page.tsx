import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { formatRupiah, hariIniJakarta } from "@/lib/format";
import { tambahHari } from "@/lib/tanggal";
import { Memuat } from "@/components/layout/memuat";

const tombol =
  "rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]";
const tombolPutih = "rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  const manajer = adalahManajer(peran);
  const bisaJual = manajer || peran === "cashier";
  const bisaStok = manajer || peran === "warehouse";

  const hari = hariIniJakarta();

  const [umkmRes, stokRes, jualRes, harianRes] = await Promise.all([
    supabase.from("umkm").select("id", { count: "exact", head: true }).eq("cooperative_id", koperasi.id),
    supabase
      .from("items_stock")
      .select("stock, min_stock")
      .eq("cooperative_id", koperasi.id)
      .eq("status", "active")
      .limit(1000),
    bisaJual
      ? supabase
          .from("sales")
          .select("total")
          .eq("cooperative_id", koperasi.id)
          .eq("status", "completed")
          .gte("sold_at", `${hari}T00:00:00+07:00`)
          .lte("sold_at", `${hari}T23:59:59.999+07:00`)
          .limit(5000)
      : Promise.resolve({ data: null }),
    manajer
      ? supabase.rpc("report_daily", {
          p_cooperative_id: koperasi.id,
          p_from: tambahHari(hari, -6),
          p_to: hari,
        })
      : Promise.resolve({ data: null }),
  ]);

  const barang = stokRes.data ?? [];
  const perluIsiUlang = barang.filter((b) => {
    const stok = Number(b.stock);
    const min = Number(b.min_stock);
    return stok <= 0 || (min > 0 && stok <= min);
  }).length;

  const jualHariIni = jualRes.data ?? [];
  const totalHariIni = jualHariIni.reduce((a, s) => a + Number(s.total), 0);

  const harian = ((harianRes.data ?? []) as { day: string; total: number }[]).map((h) => ({
    day: String(h.day),
    total: Number(h.total),
  }));
  const maks = Math.max(1, ...harian.map((h) => h.total));

  return (
    <>
      <main className="mx-auto max-w-3xl p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Dashboard {koperasi.name}</h1>
        <p className="text-sm text-slate-600">{koperasi.regency}</p>

        {bisaJual && (
          <div className="mt-6 rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Penjualan hari ini</p>
            <p className="text-3xl font-bold">{formatRupiah(totalHariIni)}</p>
            <p className="text-sm text-slate-500">{jualHariIni.length} transaksi</p>
          </div>
        )}

        {manajer && harian.length > 0 && (
          <div className="mt-4 rounded-lg border bg-white p-4">
            <p className="mb-3 text-sm text-slate-500">Penjualan 7 hari terakhir</p>
            <div className="flex h-28 items-end gap-2">
              {harian.map((h) => (
                <div key={h.day} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-[#C8102E]"
                    style={{ height: `${Math.max(2, Math.round((h.total / maks) * 100))}%` }}
                    title={`${h.day}: ${formatRupiah(h.total)}`}
                  />
                  <span className="text-[10px] text-slate-500">{h.day.slice(8)}</span>
                </div>
              ))}
            </div>
            <Link href="/cooperative/laporan" className="mt-3 inline-block text-sm text-[#C8102E] hover:underline">
              Lihat laporan lengkap
            </Link>
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">UMKM terdata</p>
            <p className="text-3xl font-bold">{umkmRes.count ?? 0}</p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Jenis barang aktif</p>
            <p className="text-3xl font-bold">{barang.length}</p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Perlu diisi ulang</p>
            <p className={`text-3xl font-bold ${perluIsiUlang > 0 ? "text-[#C8102E]" : ""}`}>{perluIsiUlang}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {bisaJual && <Link href="/cooperative/kasir" className={tombol}>Buka kasir</Link>}
          {manajer && <Link href="/cooperative/umkm/baru" className={tombol}>+ Tambah UMKM</Link>}
          {manajer && <Link href="/cooperative/stok/baru" className={tombol}>+ Tambah barang</Link>}
          {bisaJual && <Link href="/cooperative/shift" className={tombolPutih}>Shift kasir</Link>}
          {bisaStok && <Link href="/cooperative/penerimaan/baru" className={tombolPutih}>Terima barang</Link>}
          {bisaStok && <Link href="/cooperative/opname/baru" className={tombolPutih}>Stok opname</Link>}
          {bisaStok && perluIsiUlang > 0 && (
            <Link href="/cooperative/stok?menipis=1" className={tombolPutih}>Lihat barang menipis</Link>
          )}
        </div>
      </main>
    </>
  );
}

export default function CooperativeDashboardPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
