import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { formatRupiah, hariIniJakarta } from "@/lib/format";
import { NAMA_METODE } from "@/lib/kasir";

const TGL = /^\d{4}-\d{2}-\d{2}$/;

async function Isi({
  searchParams,
}: {
  searchParams: Promise<{ dari?: string; sampai?: string; q?: string }>;
}) {
  const sp = await searchParams;

  // createClient() memanggil connection(), jadi jam dibaca sesudahnya (saat request).
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const hariIni = hariIniJakarta();
  const dari = sp.dari && TGL.test(sp.dari) ? sp.dari : hariIni;
  const sampai = sp.sampai && TGL.test(sp.sampai) ? sp.sampai : hariIni;

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  // Pencarian: buang karakter yang berarti khusus di filter PostgREST.
  const q = (sp.q ?? "").replace(/[^a-zA-Z0-9 \-._]/g, "").trim().slice(0, 40);

  let kueri = supabase
    .from("sales")
    .select("id, sale_number, sold_at, customer_name, total, payment_method, status")
    .eq("cooperative_id", koperasi.id)
    .gte("sold_at", `${dari}T00:00:00+07:00`)
    .lte("sold_at", `${sampai}T23:59:59.999+07:00`)
    .order("sold_at", { ascending: false })
    .limit(500);
  if (q) kueri = kueri.or(`sale_number.ilike.%${q}%,customer_name.ilike.%${q}%`);
  const { data: baris, error } = await kueri;

  const daftar = baris ?? [];
  const selesai = daftar.filter((s) => s.status === "completed");
  const totalSemua = selesai.reduce((a, s) => a + Number(s.total), 0);
  const perMetode = new Map<string, number>();
  for (const s of selesai) {
    perMetode.set(s.payment_method, (perMetode.get(s.payment_method) ?? 0) + Number(s.total));
  }

  const jam = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="penjualan" />
      <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Riwayat penjualan</h1>
          <Link
            href="/cooperative/kasir"
            className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]"
          >
            + Transaksi baru
          </Link>
        </div>

        <form className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-3">
          <div className="space-y-1">
            <label htmlFor="dari" className="text-sm font-medium">Dari</label>
            <input id="dari" name="dari" type="date" defaultValue={dari} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="sampai" className="text-sm font-medium">Sampai</label>
            <input id="sampai" name="sampai" type="date" defaultValue={sampai} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="q" className="text-sm font-medium">Cari</label>
            <input id="q" name="q" defaultValue={q} placeholder="No. transaksi / pelanggan" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">
            Tampilkan
          </button>
          <a
            href={`/cooperative/penjualan/export?dari=${dari}&sampai=${sampai}`}
            className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50"
          >
            Unduh Excel
          </a>
        </form>

        {error && (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            Gagal membaca data. [kode: {error.code ?? "?"}]
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Total penjualan</p>
            <p className="text-2xl font-bold">{formatRupiah(totalSemua)}</p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Jumlah transaksi</p>
            <p className="text-2xl font-bold">{selesai.length}</p>
          </div>
          <div className="rounded-lg border bg-white p-4 text-sm">
            <p className="text-slate-500">Per metode</p>
            {perMetode.size === 0 && <p>-</p>}
            {[...perMetode.entries()].map(([m, v]) => (
              <p key={m}>{NAMA_METODE[m] ?? m}: <b>{formatRupiah(v)}</b></p>
            ))}
          </div>
        </div>

        {!error && daftar.length === 0 && (
          <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">
            Tidak ada transaksi pada rentang tanggal ini.
          </p>
        )}
        {daftar.length >= 500 && (
          <p className="text-xs text-amber-700">
            Hanya 500 transaksi terbaru yang ditampilkan. Persempit rentang tanggal.
          </p>
        )}

        <div className="space-y-2">
          {daftar.map((s) => (
            <Link
              key={s.id}
              href={`/cooperative/penjualan/${s.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm hover:bg-slate-50"
            >
              <div>
                <p className="font-medium">
                  {s.sale_number}
                  {s.status === "voided" && (
                    <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">Dibatalkan</span>
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  {jam(s.sold_at)} · {NAMA_METODE[s.payment_method] ?? s.payment_method}
                  {s.customer_name ? ` · ${s.customer_name}` : ""}
                </p>
              </div>
              <p className={`font-semibold ${s.status === "voided" ? "text-slate-400 line-through" : ""}`}>
                {formatRupiah(s.total)}
              </p>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}

export default function PenjualanPage({
  searchParams,
}: {
  searchParams: Promise<{ dari?: string; sampai?: string; q?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
