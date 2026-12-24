import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { ImporForm } from "./impor-form";

async function Isi({ searchParams }: { searchParams: Promise<{ jenis?: string }> }) {
  const sp = await searchParams;
  const jenis = sp.jenis === "umkm" ? "umkm" : "barang";

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran)) redirect("/cooperative/dashboard");

  const tab = (j: string) =>
    `rounded-md px-3 py-1.5 text-sm font-medium ${jenis === j ? "bg-[#C8102E] text-white" : "border hover:bg-slate-50"}`;

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="impor" />
      <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Impor dari Excel</h1>
        <div className="flex gap-2">
          <Link href="/cooperative/impor?jenis=barang" className={tab("barang")}>Barang dan stok awal</Link>
          <Link href="/cooperative/impor?jenis=umkm" className={tab("umkm")}>Data UMKM</Link>
        </div>

        <div className="space-y-2 rounded-lg border bg-white p-4 text-sm">
          <p>
            Langkah: unduh template, isi datanya, lalu unggah. Aplikasi memeriksa dulu semua baris
            (tahap 1) dan tidak menyimpan apa pun sampai Anda menekan tahap 2.
          </p>
          <a
            href={`/cooperative/impor/template?jenis=${jenis}`}
            className="inline-block rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
          >
            Unduh template {jenis === "barang" ? "barang" : "UMKM"}
          </a>
          {jenis === "barang" ? (
            <p className="text-xs text-slate-500">
              Kolom wajib: Nama Barang dan Satuan. Kolom Stok Awal membuat catatan barang masuk
              otomatis. Impor tidak mengubah barang yang sudah ada.
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              Kolom wajib: Nama Usaha dan Pemilik. Jenis usaha: Kuliner, Pertanian, Kerajinan,
              Perdagangan, Jasa, atau Lainnya.
            </p>
          )}
        </div>

        <ImporForm key={jenis} jenis={jenis} />
      </main>
    </>
  );
}

export default function ImporPage({ searchParams }: { searchParams: Promise<{ jenis?: string }> }) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
