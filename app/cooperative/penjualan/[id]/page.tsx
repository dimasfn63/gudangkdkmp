import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { AkunBar } from "@/components/layout/akun-bar";
import { MenuKoperasi } from "@/components/layout/menu-koperasi";
import { formatAngka, formatRupiah } from "@/lib/format";
import { NAMA_METODE } from "@/lib/kasir";
import { idSchema } from "@/lib/validations/kasir";
import { batalkanPenjualan } from "../../kasir/actions";
import { AksiStruk } from "./aksi-struk";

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

  const { data: item } = await supabase
    .from("sale_items")
    .select("id, item_name, unit, quantity, unit_price, line_total")
    .eq("sale_id", id)
    .order("item_name");

  const { data: peran } = await supabase
    .from("cooperative_memberships")
    .select("role")
    .eq("cooperative_id", koperasi.id)
    .eq("user_id", data.claims.sub)
    .eq("status", "active");
  const bisaBatal =
    s.status === "completed" &&
    (peran ?? []).some((p) => p.role === "manager" || p.role === "cooperative_admin");

  const waktu = new Date(s.sold_at).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "long",
    timeStyle: "short",
  });
  const baris = "flex justify-between gap-3";

  return (
    <>
      <div className="print:hidden">
        <AkunBar email={data.claims.email} />
      </div>
      <MenuKoperasi aktif="penjualan" />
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
            {(item ?? []).map((i) => (
              <div key={i.id}>
                <p className="font-medium">{i.item_name}</p>
                <div className={`${baris} text-xs text-slate-600`}>
                  <span>{formatAngka(i.quantity)} {i.unit} × {formatRupiah(i.unit_price)}</span>
                  <span>{formatRupiah(i.line_total)}</span>
                </div>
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
          <p className="pt-2 text-center text-xs text-slate-500">Terima kasih</p>
        </article>

        <AksiStruk batal={batalkanPenjualan.bind(null, id)} bisaBatal={bisaBatal} />
      </main>
    </>
  );
}

export default function StrukPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Isi params={params} />
    </Suspense>
  );
}
