import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const { count: jumlahUmkm } = await supabase
    .from("umkm")
    .select("id", { count: "exact", head: true })
    .eq("cooperative_id", koperasi.id);

  const { data: stokBarang } = await supabase
    .from("items_stock")
    .select("stock, min_stock")
    .eq("cooperative_id", koperasi.id)
    .eq("status", "active")
    .limit(1000);

  const barang = stokBarang ?? [];
  const perluIsiUlang = barang.filter((b) => {
    const stok = Number(b.stock);
    const min = Number(b.min_stock);
    return stok <= 0 || (min > 0 && stok <= min);
  }).length;

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="dashboard" />
      <main className="mx-auto max-w-3xl p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Dashboard {koperasi.name}</h1>
        <p className="text-sm text-slate-600">{koperasi.regency}</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">UMKM terdata</p>
            <p className="text-3xl font-bold">{jumlahUmkm ?? 0}</p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Jenis barang aktif</p>
            <p className="text-3xl font-bold">{barang.length}</p>
          </div>
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Perlu diisi ulang</p>
            <p className={`text-3xl font-bold ${perluIsiUlang > 0 ? "text-[#C8102E]" : ""}`}>
              {perluIsiUlang}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/cooperative/umkm/baru" className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]">
            + Tambah UMKM
          </Link>
          <Link href="/cooperative/stok/baru" className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]">
            + Tambah barang
          </Link>
          {perluIsiUlang > 0 && (
            <Link href="/cooperative/stok?menipis=1" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">
              Lihat barang menipis
            </Link>
          )}
        </div>
        <p className="mt-6 text-sm text-slate-500">
          Modul kasir menyusul di tahap berikutnya.
        </p>
      </main>
    </>
  );
}

export default function CooperativeDashboardPage() {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi />
    </Suspense>
  );
}
