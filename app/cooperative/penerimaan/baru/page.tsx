import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { hariIniJakarta } from "@/lib/format";
import { PenerimaanForm } from "./penerimaan-form";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran) && peran !== "warehouse") redirect("/cooperative/dashboard");

  const [barangRes, pemasokRes] = await Promise.all([
    supabase
      .from("items")
      .select("id, name, unit, buy_price")
      .eq("cooperative_id", koperasi.id)
      .eq("status", "active")
      .order("name")
      .limit(2000),
    supabase
      .from("suppliers")
      .select("id, name")
      .eq("cooperative_id", koperasi.id)
      .eq("status", "active")
      .order("name")
      .limit(1000),
  ]);

  const galat = barangRes.error ?? pemasokRes.error;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/penerimaan" className="text-sm text-[#C8102E] hover:underline">
        &larr; Daftar penerimaan
      </Link>
      <h1 className="text-2xl font-bold">Penerimaan barang baru</h1>
      {galat ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {galat.code ?? "?"}]
        </p>
      ) : (
        <PenerimaanForm
          hariIni={hariIniJakarta()}
          barang={(barangRes.data ?? []).map((b) => ({
            id: b.id as string, name: b.name as string, unit: b.unit as string, harga: Number(b.buy_price),
          }))}
          pemasok={(pemasokRes.data ?? []).map((p) => ({ id: p.id as string, name: p.name as string }))}
        />
      )}
    </main>
  );
}

export default function PenerimaanBaruPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
