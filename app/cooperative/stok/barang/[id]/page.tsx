import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { formatAngka, formatRupiah, hariIniJakarta } from "@/lib/format";
import { idSchema } from "@/lib/validations/stok";
import { PergerakanForm } from "../../pergerakan-form";
import { catatPergerakan } from "../../actions";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const { data: barang } = await supabase
    .from("items_stock")
    .select("id, name, category, unit, buy_price, sell_price, min_stock, stock, status, notes")
    .eq("id", id)
    .eq("cooperative_id", koperasi.id)
    .maybeSingle();

  if (!barang) notFound();

  const { data: riwayat, error } = await supabase
    .from("stock_movements")
    .select("id, movement_type, quantity, moved_at, note")
    .eq("item_id", id)
    .order("moved_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);

  const stok = Number(barang.stock);
  const min = Number(barang.min_stock);
  const habis = stok <= 0;
  const menipis = !habis && min > 0 && stok <= min;

  return (
    <>
      <AkunBar email={data.claims.email} />
      <MenuKoperasi aktif="stok" />
      <main className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
        <div>
          <Link href="/cooperative/stok" className="text-sm text-[#C8102E] hover:underline">
            &larr; Kembali ke daftar
          </Link>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">{barang.name}</h1>
              {barang.category && (
                <p className="text-sm text-slate-500">{barang.category}</p>
              )}
            </div>
            <Link
              href={`/cooperative/stok/barang/${id}/ubah`}
              className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Ubah data barang
            </Link>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-white p-4 sm:col-span-1">
            <p className="text-sm text-slate-500">Stok saat ini</p>
            <p className="text-3xl font-bold">
              {formatAngka(stok)}{" "}
              <span className="text-base font-normal text-slate-600">{barang.unit}</span>
            </p>
            {habis ? (
              <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">Habis</span>
            ) : menipis ? (
              <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Menipis</span>
            ) : null}
          </div>
          <div className="rounded-lg border bg-white p-4 text-sm sm:col-span-2">
            <p>Harga beli: <b>{formatRupiah(barang.buy_price)}</b></p>
            <p>Harga jual: <b>{formatRupiah(barang.sell_price)}</b></p>
            <p>Stok minimum: <b>{formatAngka(min)} {barang.unit}</b></p>
            {barang.notes && <p className="mt-2 text-slate-600">{barang.notes}</p>}
          </div>
        </div>

        <PergerakanForm
          action={catatPergerakan.bind(null, id)}
          hariIni={hariIniJakarta()}
          satuan={barang.unit}
        />

        <section>
          <h2 className="mb-2 font-semibold">Riwayat (50 terakhir)</h2>
          {error && (
            <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
              Gagal membaca riwayat. [kode: {error.code ?? "?"}]
            </p>
          )}
          {!error && (riwayat ?? []).length === 0 && (
            <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">
              Belum ada pergerakan. Catat barang masuk untuk mengisi stok awal.
            </p>
          )}
          <div className="space-y-2">
            {(riwayat ?? []).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm">
                <div>
                  <p className="font-medium">
                    {r.movement_type === "in" ? "Masuk" : "Keluar"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {r.moved_at}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                </div>
                <p
                  className={`font-semibold ${
                    r.movement_type === "in" ? "text-green-700" : "text-[#C8102E]"
                  }`}
                >
                  {r.movement_type === "in" ? "+" : "−"}
                  {formatAngka(r.quantity)} {barang.unit}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

export default function DetailBarangPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi params={params} />
    </Suspense>
  );
}
