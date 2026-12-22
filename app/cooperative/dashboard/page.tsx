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

  const { count } = await supabase
    .from("umkm")
    .select("id", { count: "exact", head: true })
    .eq("cooperative_id", koperasi.id);

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="dashboard" />
      <main className="mx-auto max-w-3xl p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Dashboard {koperasi.name}</h1>
        <p className="text-sm text-slate-600">{koperasi.regency}</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Total UMKM terdata</p>
            <p className="text-3xl font-bold">{count ?? 0}</p>
          </div>
          <div className="flex flex-col justify-center gap-2 rounded-lg border bg-white p-4">
            <Link
              href="/cooperative/umkm/baru"
              className="rounded-md bg-[#C8102E] px-4 py-2 text-center text-sm font-semibold text-white hover:bg-[#8F001B]"
            >
              + Tambah UMKM
            </Link>
            <Link
              href="/cooperative/umkm"
              className="rounded-md border px-4 py-2 text-center text-sm font-medium hover:bg-slate-50"
            >
              Lihat data UMKM
            </Link>
          </div>
        </div>
        <p className="mt-6 text-sm text-slate-500">
          Modul stok dan kasir menyusul di tahap berikutnya.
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
