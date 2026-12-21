import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: superAdmin } = await supabase.rpc("is_platform_admin");
  if (superAdmin !== true) redirect("/dashboard");

  const { count } = await supabase
    .from("cooperatives")
    .select("id", { count: "exact", head: true });

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-3xl p-6">
        <h1 className="text-2xl font-bold">Dashboard Super Admin</h1>
        <p className="mt-2 text-slate-600">
          Anda masuk sebagai Super Admin. Halaman ini masih kerangka awal.
        </p>
        <div className="mt-6 rounded-lg border bg-white p-4">
          <p className="text-sm text-slate-500">Total koperasi terdaftar</p>
          <p className="text-3xl font-bold">{count ?? 0}</p>
        </div>
      </main>
    </>
  );
}

export default function SuperAdminPage() {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi />
    </Suspense>
  );
}
