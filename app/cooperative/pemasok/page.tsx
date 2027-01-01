import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { FormPemasok, TombolStatusPemasok } from "./pemasok-client";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran) && peran !== "warehouse") redirect("/cooperative/dashboard");

  const { data: daftar, error } = await supabase
    .from("suppliers")
    .select("id, name, phone, address, notes, status")
    .eq("cooperative_id", koperasi.id)
    .order("name")
    .limit(1000);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">Pemasok</h1>
      <FormPemasok />
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL tahap 8 sudah dijalankan.
        </p>
      )}
      {!error && (daftar ?? []).length === 0 && (
        <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Belum ada pemasok.</p>
      )}
      <div className="space-y-2">
        {(daftar ?? []).map((p) => (
          <div key={p.id} className="flex items-start justify-between gap-3 rounded-lg border bg-white p-3 text-sm">
            <div>
              <p className="font-medium">
                {p.name}
                {p.status === "inactive" && (
                  <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs">Nonaktif</span>
                )}
              </p>
              <p className="text-xs text-slate-500">
                {[p.phone, p.address].filter(Boolean).join(" · ") || "-"}
              </p>
              {p.notes && <p className="text-xs text-slate-500">{p.notes}</p>}
            </div>
            <TombolStatusPemasok id={p.id} status={p.status} />
          </div>
        ))}
      </div>
    </main>
  );
}

export default function PemasokPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
