import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { formatAngka } from "@/lib/format";

type Props = {
  searchParams: Promise<{ q?: string | string[]; menipis?: string | string[] }>;
};

async function Isi({ searchParams }: Props) {
  const sp = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const mentah = typeof sp.q === "string" ? sp.q : "";
  const q = mentah.replace(/[%,()*\\]/g, " ").trim().slice(0, 60);
  const hanyaMenipis = sp.menipis === "1";

  let kueri = supabase
    .from("items_stock")
    .select("id, name, category, unit, stock, min_stock, status")
    .eq("cooperative_id", koperasi.id)
    .order("name")
    .limit(1000);
  if (q) kueri = kueri.or(`name.ilike.%${q}%,category.ilike.%${q}%`);

  const { data: semua, error } = await kueri;
  const baris = (semua ?? []).map((b) => {
    const stok = Number(b.stock);
    const min = Number(b.min_stock);
    const habis = stok <= 0;
    const menipis = !habis && min > 0 && stok <= min;
    return { ...b, stok, habis, menipis };
  });

  const jumlahMenipis = baris.filter((b) => b.habis || b.menipis).length;
  const tampil = hanyaMenipis
    ? baris.filter((b) => b.habis || b.menipis)
    : baris;

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="stok" />
      <main className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Stok barang</h1>
            <p className="text-sm text-slate-600">
              {koperasi.name} &middot; {baris.length} barang
              {jumlahMenipis > 0 && (
                <span className="text-[#C8102E]">
                  {" "}
                  &middot; {jumlahMenipis} perlu diisi ulang
                </span>
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href="/cooperative/stok/export"
              download
              className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Unduh Excel
            </a>
            <Link
              href="/cooperative/stok/baru"
              className="rounded-md bg-[#C8102E] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]"
            >
              + Tambah barang
            </Link>
          </div>
        </div>

        <form action="/cooperative/stok" method="get" className="mt-4 flex flex-wrap items-center gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama atau kategori"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" name="menipis" value="1" defaultChecked={hanyaMenipis} />
            Perlu diisi ulang
          </label>
          <button type="submit" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50">
            Cari
          </button>
        </form>

        {error && (
          <div role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
            Gagal membaca data. [kode: {error.code ?? "?"} / {error.message}]
          </div>
        )}

        <div className="mt-4 space-y-3">
          {!error && tampil.length === 0 && (
            <p className="rounded-lg border bg-white p-4 text-slate-600">
              {q || hanyaMenipis
                ? "Tidak ada barang yang cocok."
                : "Belum ada barang. Klik “Tambah barang” untuk mulai."}
            </p>
          )}
          {tampil.map((b) => (
            <Link
              key={b.id}
              href={`/cooperative/stok/barang/${b.id}`}
              className="block rounded-lg border bg-white p-4 hover:border-[#C8102E]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{b.name}</p>
                  {b.category && (
                    <p className="text-xs text-slate-500">{b.category}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">
                    {formatAngka(b.stok)}{" "}
                    <span className="text-sm font-normal text-slate-600">{b.unit}</span>
                  </p>
                  {b.habis ? (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">Habis</span>
                  ) : b.menipis ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Menipis</span>
                  ) : null}
                  {b.status === "inactive" && (
                    <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Nonaktif</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}

export default function StokPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
