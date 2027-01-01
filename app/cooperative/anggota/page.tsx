import { Suspense } from "react";
import Link from "next/link";
import { sesiManajer } from "@/lib/auth/manajer";
import { formatRupiah, hariIniJakarta } from "@/lib/format";
import { tambahAnggota } from "./actions";
import { FormAnggotaBaru } from "./anggota-forms";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const { supabase, koperasi } = await sesiManajer();
  const hariIni = hariIniJakarta();

  const q = (typeof sp.q === "string" ? sp.q : "").replace(/[%,()*\\]/g, " ").trim().slice(0, 60);

  let kueri = supabase
    .from("members")
    .select("id, member_number, name, phone, status")
    .eq("cooperative_id", koperasi.id)
    .order("member_number")
    .limit(1000);
  if (q) kueri = kueri.or(`name.ilike.%${q}%,member_number.ilike.%${q}%,phone.ilike.%${q}%`);

  const [{ data: anggota, error }, { data: simpanan }] = await Promise.all([
    kueri,
    supabase.from("member_savings").select("member_id, total").eq("cooperative_id", koperasi.id).limit(1000),
  ]);
  const saldo = new Map((simpanan ?? []).map((s) => [s.member_id as string, Number(s.total)]));
  const totalSimpanan = (simpanan ?? []).reduce((a, s) => a + Number(s.total), 0);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">Anggota</h1>
        <p className="text-sm text-slate-600">
          {(anggota ?? []).length} anggota · total simpanan {formatRupiah(totalSimpanan)}
        </p>
      </div>

      <details className="rounded-lg">
        <summary className="cursor-pointer rounded-md border bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">
          + Tambah anggota
        </summary>
        <div className="mt-3">
          <FormAnggotaBaru aksi={tambahAnggota} hariIni={hariIni} />
        </div>
      </details>

      <form className="flex gap-2" role="search">
        <input
          name="q" defaultValue={q} placeholder="Cari nama, nomor, atau telepon" aria-label="Cari anggota"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <button className="rounded-md border px-4 py-2 text-sm font-semibold hover:bg-slate-50">Cari</button>
      </form>

      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL Paket B sudah dijalankan.
        </p>
      )}
      {!error && (anggota ?? []).length === 0 && (
        <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Belum ada anggota.</p>
      )}
      <ul className="space-y-2">
        {(anggota ?? []).map((a) => (
          <li key={a.id}>
            <Link
              href={`/cooperative/anggota/${a.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm hover:bg-slate-50"
            >
              <div>
                <p className="font-medium">
                  {a.name}
                  {a.status === "inactive" && (
                    <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs">Nonaktif</span>
                  )}
                </p>
                <p className="text-xs text-slate-500">{a.member_number}{a.phone ? ` · ${a.phone}` : ""}</p>
              </div>
              <span className="shrink-0 font-semibold">{formatRupiah(saldo.get(a.id) ?? 0)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default function AnggotaPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
