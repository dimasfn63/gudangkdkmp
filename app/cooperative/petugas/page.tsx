import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { AksiPetugas, FormTambahPetugas } from "./petugas-client";

const NAMA_PERAN: Record<string, string> = {
  cooperative_admin: "Admin koperasi",
  manager: "Manajer",
  cashier: "Kasir",
  warehouse: "Petugas gudang",
};

type Staf = {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  status: "active" | "inactive";
};

async function Isi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran)) redirect("/cooperative/dashboard");

  const { data: staf, error } = await supabase.rpc("list_staff", {
    p_cooperative_id: koperasi.id,
  });

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="petugas" />
      <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Petugas {koperasi.name}</h1>

        <FormTambahPetugas />

        {error && (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            Gagal membaca daftar petugas. [kode: {error.code ?? "?"}] Pastikan SQL tahap 6 sudah dijalankan.
          </p>
        )}

        <div className="space-y-2">
          {((staf ?? []) as Staf[]).map((s) => {
            const dapatDiubah = s.role === "cashier" || s.role === "warehouse";
            return (
              <div key={s.user_id} className="rounded-lg border bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{s.full_name || s.email}</p>
                    <p className="text-xs text-slate-500">{s.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                      {NAMA_PERAN[s.role] ?? s.role}
                    </span>
                    {s.status === "inactive" && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">Nonaktif</span>
                    )}
                  </div>
                </div>
                {dapatDiubah && <AksiPetugas userId={s.user_id} status={s.status} />}
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}

export default function PetugasPage() {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi />
    </Suspense>
  );
}
