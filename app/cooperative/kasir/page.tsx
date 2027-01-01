import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { formatRupiah } from "@/lib/format";
import { BukaShiftForm } from "../shift/shift-forms";
import { KasirClient } from "./kasir-client";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran) && peran !== "cashier") redirect("/cooperative/dashboard");

  const { data: shift } = await supabase
    .from("cash_shifts")
    .select("id, opened_at, opening_cash")
    .eq("cooperative_id", koperasi.id)
    .eq("opened_by", data.claims.sub)
    .eq("status", "open")
    .maybeSingle();

  if (!shift) {
    return (
      <main className="mx-auto max-w-md space-y-4 p-4 sm:p-6">
        <h1 className="text-2xl font-bold">Kasir</h1>
        <BukaShiftForm />
      </main>
    );
  }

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
  const jam = new Date(shift.opened_at).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit",
  });

  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Kasir</h1>
        <p className="text-sm text-slate-600">
          Shift dibuka {jam} · modal {formatRupiah(shift.opening_cash)} ·{" "}
          <Link href="/cooperative/shift" className="text-[#C8102E] hover:underline">tutup shift</Link>
        </p>
      </div>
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
  );
}

export default function KasirPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
