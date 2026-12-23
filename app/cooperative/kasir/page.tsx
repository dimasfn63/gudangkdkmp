import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { KasirClient } from "./kasir-client";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const [barangRes, umkmRes] = await Promise.all([
    supabase
      .from("items_stock")
      .select("id, name, unit, sell_price, stock")
      .eq("cooperative_id", koperasi.id)
      .eq("status", "active")
      .order("name")
      .limit(2000),
    supabase
      .from("umkm")
      .select("id, business_name, owner_name")
      .eq("cooperative_id", koperasi.id)
      .eq("status", "active")
      .order("business_name")
      .limit(2000),
  ]);

  const galat = barangRes.error ?? umkmRes.error;

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="kasir" />
      <main className="mx-auto max-w-5xl p-4 sm:p-6">
        <h1 className="mb-4 text-2xl font-bold">Kasir</h1>
        {galat ? (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            Gagal membaca data. [kode: {galat.code ?? "?"}]
          </p>
        ) : (
          <KasirClient
            barang={(barangRes.data ?? []).map((b) => ({
              id: b.id as string,
              name: b.name as string,
              unit: b.unit as string,
              harga: Number(b.sell_price),
              stok: Number(b.stock),
            }))}
            umkm={(umkmRes.data ?? []).map((u) => ({
              id: u.id as string,
              nama: `${u.business_name} (${u.owner_name})`,
            }))}
          />
        )}
      </main>
    </>
  );
}

export default function KasirPage() {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi />
    </Suspense>
  );
}
