import { Suspense } from "react";
import Link from "next/link";
import { sesiManajer } from "@/lib/auth/manajer";
import { formatRupiah, hariIniJakarta } from "@/lib/format";
import { BAGIAN_SHU } from "@/lib/shu";
import { hitungShu } from "./actions";
import { FormShu } from "./shu-form";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const { supabase, koperasi } = await sesiManajer();
  const tahunIni = Number(hariIniJakarta().slice(0, 4));

  const { data, error } = await supabase
    .from("shu_runs")
    .select("id, fiscal_year, total_shu, status, created_at")
    .eq("cooperative_id", koperasi.id)
    .order("fiscal_year", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">SHU / RAT</h1>
        <p className="text-sm text-slate-600">
          Sisa Hasil Usaha dibagi ke anggota. Jasa simpanan dibagi menurut saldo simpanan sampai 31 Desember tahun buku;
          jasa usaha dibagi menurut jasa pinjaman yang dibayar anggota selama tahun buku.
        </p>
      </div>

      <FormShu
        aksi={hitungShu}
        bagian={BAGIAN_SHU.map((b) => ({ k: b.k, t: b.t, awal: b.awal }))}
        tahunAwal={tahunIni - 1}
        tahunMaks={tahunIni}
      />

      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL Paket B sudah dijalankan.
        </p>
      )}
      <section className="space-y-2">
        <h2 className="font-semibold">Riwayat perhitungan</h2>
        {!error && (data ?? []).length === 0 && (
          <p className="rounded-lg border bg-white p-3 text-sm text-slate-600">Belum ada perhitungan SHU.</p>
        )}
        {(data ?? []).map((r) => (
          <Link key={r.id} href={`/cooperative/shu/${r.id}`}
            className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm hover:bg-slate-50">
            <span>Tahun buku {r.fiscal_year}</span>
            <span className="flex items-center gap-2">
              <b>{formatRupiah(r.total_shu)}</b>
              <span className={`rounded-full px-2 py-0.5 text-xs ${r.status === "final" ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}`}>
                {r.status === "final" ? "Final" : "Dibatalkan"}
              </span>
            </span>
          </Link>
        ))}
      </section>
    </main>
  );
}

export default function ShuPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
