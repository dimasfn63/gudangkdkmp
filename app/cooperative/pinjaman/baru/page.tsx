import { Suspense } from "react";
import Link from "next/link";
import { sesiManajer } from "@/lib/auth/manajer";
import { hariIniJakarta } from "@/lib/format";
import { buatPinjaman } from "../actions";
import { FormPinjamanBaru } from "../pinjaman-forms";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ searchParams }: { searchParams: Promise<{ anggota?: string }> }) {
  const sp = await searchParams;
  const { supabase, koperasi } = await sesiManajer();
  const hariIni = hariIniJakarta();

  const { data } = await supabase
    .from("members")
    .select("id, member_number, name")
    .eq("cooperative_id", koperasi.id)
    .eq("status", "active")
    .order("name")
    .limit(1000);
  const anggota = (data ?? []).map((a) => ({ id: a.id as string, label: `${a.name} (${a.member_number})` }));
  const awal = anggota.some((a) => a.id === sp.anggota) ? sp.anggota : undefined;

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/pinjaman" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar pinjaman</Link>
      <h1 className="text-2xl font-bold">Pinjaman baru</h1>
      {anggota.length === 0 ? (
        <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">
          Belum ada anggota aktif. Tambahkan anggota di menu Anggota lebih dulu.
        </p>
      ) : (
        <FormPinjamanBaru aksi={buatPinjaman} anggota={anggota} awalAnggota={awal} hariIni={hariIni} />
      )}
    </main>
  );
}

export default function PinjamanBaruPage({ searchParams }: { searchParams: Promise<{ anggota?: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
