import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { JENIS_USAHA } from "@/lib/validations/umkm";

type Props = {
  searchParams: Promise<{ q?: string | string[]; jenis?: string | string[] }>;
};

const LABEL_JENIS = Object.fromEntries(JENIS_USAHA.map((j) => [j.value, j.label]));

async function Isi({ searchParams }: Props) {
  const sp = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  // Bersihkan kata kunci agar aman dipakai pada filter pencarian.
  const mentah = typeof sp.q === "string" ? sp.q : "";
  const q = mentah.replace(/[%,()*\\]/g, " ").trim().slice(0, 60);
  const jenisMentah = typeof sp.jenis === "string" ? sp.jenis : "";
  const jenis = JENIS_USAHA.some((j) => j.value === jenisMentah)
    ? jenisMentah
    : "";

  let kueri = supabase
    .from("umkm")
    .select("id, business_name, business_type, owner_name, phone, village, status")
    .eq("cooperative_id", koperasi.id)
    .order("business_name")
    .limit(300);
  if (q) {
    kueri = kueri.or(`business_name.ilike.%${q}%,owner_name.ilike.%${q}%`);
  }
  if (jenis) kueri = kueri.eq("business_type", jenis);

  const { data: daftar, error } = await kueri;
  const umkm = daftar ?? [];

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="umkm" />
      <main className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Data UMKM</h1>
            <p className="text-sm text-slate-600">
              {koperasi.name} &middot; {umkm.length} data
              {q || jenis ? " (hasil filter)" : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href="/cooperative/umkm/export"
              download
              className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Unduh Excel
            </a>
            <Link
              href="/cooperative/umkm/baru"
              className="rounded-md bg-[#C8102E] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]"
            >
              + Tambah UMKM
            </Link>
          </div>
        </div>

        <form
          action="/cooperative/umkm"
          method="get"
          className="mt-4 flex flex-wrap gap-2"
        >
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama usaha atau pemilik"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            name="jenis"
            defaultValue={jenis}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Semua jenis</option>
            {JENIS_USAHA.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-slate-50"
          >
            Cari
          </button>
        </form>

        {error && (
          <div role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
            Gagal membaca data. [kode: {error.code ?? "?"} / {error.message}]
          </div>
        )}

        <div className="mt-4 space-y-3">
          {!error && umkm.length === 0 && (
            <p className="rounded-lg border bg-white p-4 text-slate-600">
              {q || jenis
                ? "Tidak ada data yang cocok dengan pencarian."
                : "Belum ada data UMKM. Klik “Tambah UMKM” untuk mulai mencatat."}
            </p>
          )}
          {umkm.map((u) => (
            <Link
              key={u.id}
              href={`/cooperative/umkm/${u.id}`}
              className="block rounded-lg border bg-white p-4 hover:border-[#C8102E]"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{u.business_name}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    u.status === "active"
                      ? "bg-green-100 text-green-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {u.status === "active" ? "Aktif" : "Nonaktif"}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {LABEL_JENIS[u.business_type] ?? u.business_type} &middot;{" "}
                {u.owner_name}
                {u.phone ? ` · ${u.phone}` : ""}
              </p>
              {u.village && (
                <p className="text-xs text-slate-500">{u.village}</p>
              )}
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}

export default function UmkmPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
