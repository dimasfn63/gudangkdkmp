import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";
import { formatRupiah } from "@/lib/format";
import { Memuat } from "@/components/layout/memuat";

const LABEL_STATUS: Record<string, string> = {
  active: "Aktif",
  inactive: "Nonaktif",
  pending: "Menunggu",
  rejected: "Ditolak",
};

type Baris = {
  cooperative_id: string;
  name: string;
  village: string;
  regency: string;
  status: string;
  umkm_count: number;
  item_count: number;
  staff_count: number;
  sales_today_count: number;
  sales_today_total: number;
  sales_30d_total: number;
  last_sale_at: string | null;
  open_shifts: number;
};

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: superAdmin } = await supabase.rpc("is_platform_admin");
  if (superAdmin !== true) redirect("/dashboard");

  const { data: hasil, error } = await supabase.rpc("platform_overview");
  const koperasi = ((hasil ?? []) as Baris[]).map((k) => ({
    ...k,
    sales_today_total: Number(k.sales_today_total),
    sales_30d_total: Number(k.sales_30d_total),
  }));

  const aktif = koperasi.filter((k) => k.status === "active").length;
  const totalHariIni = koperasi.reduce((a, k) => a + k.sales_today_total, 0);
  const total30 = koperasi.reduce((a, k) => a + k.sales_30d_total, 0);
  const belumJual = koperasi.filter(
    (k) => k.status === "active" && k.sales_today_count === 0
  ).length;

  const terakhir = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleString("id-ID", {
          timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
        })
      : "belum pernah";

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-4xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Dashboard Super Admin</h1>
            <p className="text-sm text-slate-600">Ringkasan seluruh koperasi</p>
          </div>
          <div className="flex flex-wrap gap-2">
          <Link href="/super-admin/pengajuan" className="rounded-md border px-4 py-2 text-sm font-semibold hover:bg-slate-50">Pengajuan akses</Link>
          <Link href="/super-admin/undangan" className="rounded-md border px-4 py-2 text-sm font-semibold hover:bg-slate-50">Undangan</Link>
          <Link
            href="/super-admin/koperasi/baru"
            className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]"
          >
            + Tambah koperasi
          </Link>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-6 rounded-md bg-red-50 p-3 text-sm text-red-700">
            Gagal membaca ringkasan. [kode: {error.code ?? "?"}] Pastikan SQL tahap 8 sudah dijalankan.
          </div>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Koperasi aktif</p>
            <p className="text-2xl font-bold">{aktif}<span className="text-sm font-normal text-slate-500"> / {koperasi.length}</span></p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Penjualan hari ini</p>
            <p className="text-2xl font-bold">{formatRupiah(totalHariIni)}</p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Penjualan 30 hari</p>
            <p className="text-2xl font-bold">{formatRupiah(total30)}</p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Belum ada transaksi hari ini</p>
            <p className="text-2xl font-bold">{belumJual}</p>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {!error && koperasi.length === 0 && (
            <p className="rounded-lg border bg-white p-4 text-slate-600">
              Belum ada koperasi. Klik &ldquo;Tambah koperasi&rdquo; untuk membuat koperasi pertama beserta akun manajernya.
            </p>
          )}
          {koperasi.map((k) => (
            <div key={k.cooperative_id} className="rounded-lg border bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{k.name}</p>
                  <p className="text-sm text-slate-600">{k.village}, {k.regency}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                  {LABEL_STATUS[k.status] ?? k.status}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                <div><dt className="text-xs text-slate-500">Hari ini</dt><dd className="font-medium">{formatRupiah(k.sales_today_total)} ({k.sales_today_count} trx)</dd></div>
                <div><dt className="text-xs text-slate-500">30 hari</dt><dd className="font-medium">{formatRupiah(k.sales_30d_total)}</dd></div>
                <div><dt className="text-xs text-slate-500">UMKM / barang aktif</dt><dd className="font-medium">{k.umkm_count} / {k.item_count}</dd></div>
                <div><dt className="text-xs text-slate-500">Petugas / shift terbuka</dt><dd className="font-medium">{k.staff_count} / {k.open_shifts}</dd></div>
              </dl>
              <p className="mt-2 text-xs text-slate-500">Transaksi terakhir: {terakhir(k.last_sale_at)}</p>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}

export default function SuperAdminPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
