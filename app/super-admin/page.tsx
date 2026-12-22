import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";

const LABEL_STATUS: Record<string, string> = {
  active: "Aktif",
  inactive: "Nonaktif",
  pending: "Menunggu",
  rejected: "Ditolak",
};

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: superAdmin } = await supabase.rpc("is_platform_admin");
  if (superAdmin !== true) redirect("/dashboard");

  const { data: daftar, error } = await supabase
    .from("cooperatives")
    .select("id, name, village, district, regency, status")
    .order("created_at", { ascending: false });

  const koperasi = daftar ?? [];

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Dashboard Super Admin</h1>
            <p className="text-sm text-slate-600">
              Total koperasi: {koperasi.length}
            </p>
          </div>
          <Link
            href="/super-admin/koperasi/baru"
            className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]"
          >
            + Tambah koperasi
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-md bg-red-50 p-3 text-sm text-red-700"
          >
            Gagal membaca daftar koperasi. [kode: {error.code ?? "?"} /{" "}
            {error.message}]
          </div>
        )}

        <div className="mt-6 space-y-3">
          {!error && koperasi.length === 0 && (
            <p className="rounded-lg border bg-white p-4 text-slate-600">
              Belum ada koperasi. Klik &ldquo;Tambah koperasi&rdquo; untuk
              membuat koperasi pertama beserta akun manajernya.
            </p>
          )}
          {koperasi.map((k) => (
            <div key={k.id} className="rounded-lg border bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{k.name}</p>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                  {LABEL_STATUS[k.status] ?? k.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {k.village}, {k.district}, {k.regency}
              </p>
            </div>
          ))}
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
