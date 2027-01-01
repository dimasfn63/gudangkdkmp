import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { formatRupiah } from "@/lib/format";
import { Memuat } from "@/components/layout/memuat";

async function Isi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  if (!adalahManajer(peran) && peran !== "warehouse") redirect("/cooperative/dashboard");

  const { data: daftar, error } = await supabase
    .from("goods_receipts")
    .select("id, receipt_number, supplier_name, invoice_number, received_at, total_cost, status")
    .eq("cooperative_id", koperasi.id)
    .order("received_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Penerimaan barang</h1>
        <Link href="/cooperative/penerimaan/baru"
          className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]">
          + Penerimaan baru
        </Link>
      </div>
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL tahap 8 sudah dijalankan.
        </p>
      )}
      {!error && (daftar ?? []).length === 0 && (
        <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">
          Belum ada penerimaan. Catat barang masuk dari pemasok per faktur di sini.
        </p>
      )}
      <div className="space-y-2">
        {(daftar ?? []).map((r) => (
          <Link key={r.id} href={`/cooperative/penerimaan/${r.id}`}
            className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm hover:bg-slate-50">
            <div>
              <p className="font-medium">
                {r.receipt_number}
                {r.status === "voided" && (
                  <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">Dibatalkan</span>
                )}
              </p>
              <p className="text-xs text-slate-500">
                {r.received_at} · {r.supplier_name ?? "Tanpa pemasok"}
                {r.invoice_number ? ` · Faktur ${r.invoice_number}` : ""}
              </p>
            </div>
            <p className={`font-semibold ${r.status === "voided" ? "text-slate-400 line-through" : ""}`}>
              {formatRupiah(r.total_cost)}
            </p>
          </Link>
        ))}
      </div>
    </main>
  );
}

export default function PenerimaanPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
