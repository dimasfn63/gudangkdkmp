import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // RLS hanya mengembalikan koperasi aktif tempat pengguna menjadi anggota.
  const { data: koperasi } = await supabase
    .from("cooperatives")
    .select("id, name")
    .eq("status", "active")
    .limit(1);

  if (!koperasi || koperasi.length === 0) redirect("/dashboard");

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-3xl p-6">
        <h1 className="text-2xl font-bold">Dashboard {koperasi[0].name}</h1>
        <p className="mt-2 text-slate-600">
          Halaman ini masih kerangka awal. Modul pelanggan, komoditas, dan
          kasir menyusul di tahap berikutnya.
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
