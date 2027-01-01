import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { hariIniJakarta } from "@/lib/format";
import { OpnameForm } from "./opname-form";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran) && peran !== "warehouse") redirect("/cooperative/dashboard");

  const { data: barang, error } = await supabase
    .from("items_stock")
    .select("id, name, unit, stock")
    .eq("cooperative_id", koperasi.id)
    .eq("status", "active")
    .order("name")
    .limit(2000);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/opname" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar opname</Link>
      <h1 className="text-2xl font-bold">Opname baru</h1>
      {error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Gagal membaca data. [kode: {error.code ?? "?"}]</p>
      ) : (
        <OpnameForm
          hariIni={hariIniJakarta()}
          barang={(barang ?? []).map((b) => ({
            id: b.id as string, name: b.name as string, unit: b.unit as string, stok: Number(b.stock),
          }))}
        />
      )}
    </main>
  );
}

export default function OpnameBaruPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
