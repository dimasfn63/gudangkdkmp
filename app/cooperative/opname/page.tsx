import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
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
    .from("stock_counts")
    .select("id, count_number, counted_at, note")
    .eq("cooperative_id", koperasi.id)
    .order("counted_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Stok opname</h1>
        <Link href="/cooperative/opname/baru"
          className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]">
          + Opname baru
        </Link>
      </div>
      <p className="text-sm text-slate-600">
        Hitung stok fisik di gudang, lalu masukkan hasilnya. Selisih dengan stok di aplikasi dikoreksi
        otomatis dan tercatat di buku stok.
      </p>
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL tahap 8 sudah dijalankan.
        </p>
      )}
      {!error && (daftar ?? []).length === 0 && (
        <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Belum ada opname.</p>
      )}
      <div className="space-y-2">
        {(daftar ?? []).map((c) => (
          <Link key={c.id} href={`/cooperative/opname/${c.id}`}
            className="block rounded-lg border bg-white p-3 text-sm hover:bg-slate-50">
            <p className="font-medium">{c.count_number}</p>
            <p className="text-xs text-slate-500">{c.counted_at}{c.note ? ` · ${c.note}` : ""}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}

export default function OpnamePage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
