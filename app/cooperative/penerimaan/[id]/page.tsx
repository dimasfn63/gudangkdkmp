import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { formatAngka, formatRupiah } from "@/lib/format";
import { idSchema } from "@/lib/validations/gudang";
import { batalkanPenerimaan } from "../actions";
import { BatalPenerimaan } from "./batal-penerimaan";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const { data: r } = await supabase
    .from("goods_receipts").select("*").eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!r) notFound();

  const [{ data: item }, peran] = await Promise.all([
    supabase.from("goods_receipt_items")
      .select("id, item_name, unit, quantity, unit_cost, line_total, expiry_date").eq("receipt_id", id).order("item_name"),
    ambilPeranSaya(supabase, koperasi.id, data.claims.sub),
  ]);
  const bisaBatal = r.status === "completed" && adalahManajer(peran);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/penerimaan" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar penerimaan</Link>
      <div className="rounded-lg border bg-white p-4 text-sm">
        <p className="text-lg font-bold">{r.receipt_number}</p>
        <p className="text-slate-600">
          {r.received_at} · {r.supplier_name ?? "Tanpa pemasok"}
          {r.invoice_number ? ` · Faktur ${r.invoice_number}` : ""}
        </p>
        {r.note && <p className="text-slate-600">Catatan: {r.note}</p>}
        {r.status === "voided" && (
          <p className="mt-2 font-bold text-red-700">DIBATALKAN{r.void_reason ? `: ${r.void_reason}` : ""}</p>
        )}
      </div>

      <div className="space-y-2">
        {(item ?? []).map((i) => (
          <div key={i.id} className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm">
            <div>
              <p className="font-medium">{i.item_name}</p>
              <p className="text-xs text-slate-500">{formatAngka(i.quantity)} {i.unit} × {formatRupiah(i.unit_cost)}{i.expiry_date ? ` · kedaluwarsa ${i.expiry_date}` : ""}</p>
            </div>
            <p className="font-semibold">{formatRupiah(i.line_total)}</p>
          </div>
        ))}
        <p className="flex justify-between rounded-lg border bg-white p-3 text-base font-bold">
          <span>Total faktur</span><span>{formatRupiah(r.total_cost)}</span>
        </p>
      </div>

      {bisaBatal && <BatalPenerimaan batal={batalkanPenerimaan.bind(null, id)} />}
    </main>
  );
}

export default function PenerimaanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi params={params} />
    </Suspense>
  );
}
