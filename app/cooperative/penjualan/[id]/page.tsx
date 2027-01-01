import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { formatAngka, formatRupiah } from "@/lib/format";
import { NAMA_METODE } from "@/lib/kasir";
import { idSchema } from "@/lib/validations/kasir";
import { batalkanPenjualan, batalkanRetur } from "../../kasir/actions";
import { AksiStruk } from "./aksi-struk";
import { ReturForm } from "./retur-form";
import { BatalRetur } from "./batal-retur";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const { data: s } = await supabase
    .from("sales")
    .select("*")
    .eq("id", id)
    .eq("cooperative_id", koperasi.id)
    .maybeSingle();
  if (!s) notFound();

  const [itemRes, returRes, returItemRes, peran] = await Promise.all([
    supabase
      .from("sale_items")
      .select("id, item_name, unit, quantity, unit_price, gross_total, discount_amount, line_total")
      .eq("sale_id", id)
      .order("item_name"),
    supabase
      .from("sale_returns")
      .select("id, return_number, returned_at, reason, refund_method, refund_amount, voided_at")
      .eq("sale_id", id)
      .order("returned_at"),
    supabase.from("sale_return_items").select("sale_item_id, quantity, return_id"),
    ambilPeranSaya(supabase, koperasi.id, data.claims.sub),
  ]);

  const item = itemRes.data ?? [];
  const retur = returRes.data ?? [];
  const returAktif = retur.filter((r) => !r.voided_at);
  const idRetur = new Set(returAktif.map((r) => r.id));
  const sudahRetur = new Map<string, number>();
  (returItemRes.data ?? [])
    .filter((r) => idRetur.has(r.return_id))
    .forEach((r) =>
      sudahRetur.set(r.sale_item_id, (sudahRetur.get(r.sale_item_id) ?? 0) + Number(r.quantity))
    );

  const manajer = adalahManajer(peran);
  const bisaBatal = s.status === "completed" && manajer && returAktif.length === 0;
  const bisaRetur = s.status === "completed" && manajer;

  let telepon = "";
  if (s.umkm_id) {
    const { data: u } = await supabase.from("umkm").select("phone").eq("id", s.umkm_id).maybeSingle();
    telepon = u?.phone ?? "";
  }

  const waktu = new Date(s.sold_at).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "long",
    timeStyle: "short",
  });

  const teksStruk = [
    `*${koperasi.name}*`,
    `No: ${s.sale_number}`,
    waktu,
    "",
    ...item.map(
      (i) =>
        `${i.item_name}\n  ${formatAngka(i.quantity)} ${i.unit} x ${formatRupiah(i.unit_price)} = ${formatRupiah(i.line_total)}${
          Number(i.discount_amount) > 0 ? ` (hemat ${formatRupiah(i.discount_amount)})` : ""
        }`
    ),
    "",
    `Subtotal: ${formatRupiah(s.subtotal)}`,
    ...(Number(s.discount_amount) > 0 ? [`Diskon: -${formatRupiah(s.discount_amount)}`] : []),
    ...(Number(s.tax_rate) > 0 ? [`PPN ${formatAngka(s.tax_rate)}%: ${formatRupiah(s.tax_amount)}`] : []),
    `*Total: ${formatRupiah(s.total)}*`,
    `Bayar (${NAMA_METODE[s.payment_method] ?? s.payment_method}): ${formatRupiah(s.paid_amount)}`,
    ...(s.payment_method === "cash" ? [`Kembali: ${formatRupiah(s.change_amount)}`] : []),
    "",
    "Terima kasih.",
  ].join("\n");

  const baris = "flex justify-between gap-3";

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 sm:p-6 print:max-w-full print:p-0">
      <Link href="/cooperative/penjualan" className="text-sm text-[#C8102E] hover:underline print:hidden">
        &larr; Riwayat penjualan
      </Link>

      <article className="space-y-3 rounded-lg border bg-white p-4 text-sm print:border-0">
        <header className="text-center">
          <p className="font-bold">{koperasi.name}</p>
          <p className="text-xs text-slate-500">{koperasi.regency}</p>
        </header>
        <div className="border-y border-dashed py-2 text-xs">
          <p>No: <b>{s.sale_number}</b></p>
          <p>Waktu: {waktu}</p>
          {s.customer_name && <p>Pelanggan: {s.customer_name}</p>}
          {s.status === "voided" && (
            <p className="mt-1 font-bold text-red-700">
              DIBATALKAN{s.void_reason ? `: ${s.void_reason}` : ""}
            </p>
          )}
        </div>

        <div className="space-y-2">
          {item.map((i) => (
            <div key={i.id}>
              <p className="font-medium">{i.item_name}</p>
              <div className={`${baris} text-xs text-slate-600`}>
                <span>{formatAngka(i.quantity)} {i.unit} × {formatRupiah(i.unit_price)}</span>
                <span>{formatRupiah(i.gross_total)}</span>
              </div>
              {Number(i.discount_amount) > 0 && (
                <div className={`${baris} text-xs text-slate-600`}>
                  <span>Diskon barang</span>
                  <span>− {formatRupiah(i.discount_amount)}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <dl className="space-y-1 border-t border-dashed pt-2">
          <div className={baris}><dt>Subtotal</dt><dd>{formatRupiah(s.subtotal)}</dd></div>
          {Number(s.discount_amount) > 0 && (
            <div className={baris}>
              <dt>Diskon{s.discount_type === "percent" ? ` ${formatAngka(s.discount_value)}%` : ""}</dt>
              <dd>− {formatRupiah(s.discount_amount)}</dd>
            </div>
          )}
          {Number(s.tax_rate) > 0 && (
            <div className={baris}><dt>PPN {formatAngka(s.tax_rate)}%</dt><dd>{formatRupiah(s.tax_amount)}</dd></div>
          )}
          <div className={`${baris} text-base font-bold`}><dt>Total</dt><dd>{formatRupiah(s.total)}</dd></div>
          <div className={baris}><dt>Bayar ({NAMA_METODE[s.payment_method] ?? s.payment_method})</dt><dd>{formatRupiah(s.paid_amount)}</dd></div>
          {s.payment_method === "cash" && (
            <div className={baris}><dt>Kembali</dt><dd>{formatRupiah(s.change_amount)}</dd></div>
          )}
        </dl>
        {s.note && <p className="text-xs text-slate-600">Catatan: {s.note}</p>}

        {retur.length > 0 && (
          <div className="space-y-1 border-t border-dashed pt-2 text-xs">
            <p className="font-semibold">Retur</p>
            {retur.map((r) => (
              <div key={r.id} className="space-y-1">
                <div className={`${baris} ${r.voided_at ? "text-slate-400 line-through" : ""}`}>
                  <span>{r.return_number} · {r.reason} · {NAMA_METODE[r.refund_method] ?? r.refund_method}</span>
                  <span>− {formatRupiah(r.refund_amount)}</span>
                </div>
                {r.voided_at && <p className="text-slate-500">Retur ini dibatalkan.</p>}
                {!r.voided_at && manajer && s.status === "completed" && (
                  <BatalRetur aksi={batalkanRetur.bind(null, id, r.id)} nomor={r.return_number} />
                )}
              </div>
            ))}
          </div>
        )}
        <p className="pt-2 text-center text-xs text-slate-500">Terima kasih</p>
      </article>

      <AksiStruk
        batal={batalkanPenjualan.bind(null, id)}
        bisaBatal={bisaBatal}
        teksStruk={teksStruk}
        telepon={telepon}
      />

      {bisaRetur && (
        <ReturForm
          saleId={id}
          baris={item.map((i) => ({
            id: i.id,
            nama: i.item_name,
            unit: i.unit,
            sisa: Math.max(0, Number(i.quantity) - (sudahRetur.get(i.id) ?? 0)),
          }))}
        />
      )}
    </main>
  );
}

export default function StrukPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi params={params} />
    </Suspense>
  );
}
