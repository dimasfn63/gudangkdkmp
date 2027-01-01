import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sesiManajer } from "@/lib/auth/manajer";
import { formatRupiah, hariIniJakarta } from "@/lib/format";
import { idSchema } from "@/lib/validations/gudang";
import { BatalAlasan } from "@/components/layout/batal-alasan";
import { FormBayar } from "../pinjaman-forms";
import { batalkanPembayaran, batalkanPinjaman, bayarAngsuran } from "../actions";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { supabase, koperasi } = await sesiManajer();
  const hariIni = hariIniJakarta();

  const { data: p } = await supabase
    .from("loan_status")
    .select("id, loan_number, member_id, member_name, member_number, principal, rate_percent, tenor_months, interest_total, total_payable, paid_total, outstanding, overdue_amount, start_date, status, note")
    .eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!p) notFound();

  const [{ data: jadwal }, { data: bayar }] = await Promise.all([
    supabase.from("loan_installments").select("seq, due_date, amount_due").eq("loan_id", id).order("seq"),
    supabase.from("loan_payments")
      .select("id, amount, paid_at, note, voided_at, void_reason")
      .eq("loan_id", id).order("paid_at", { ascending: false }).order("created_at", { ascending: false }),
  ]);

  const dibayar = Number(p.paid_total);
  let kumulatif = 0;
  const angsuran = (jadwal ?? []).map((a) => {
    const awal = kumulatif;
    kumulatif += Number(a.amount_due);
    const lunas = dibayar >= kumulatif;
    const sebagian = !lunas && dibayar > awal;
    const telat = !lunas && a.due_date < hariIni;
    return { ...a, lunas, sebagian, telat };
  });
  const aktif = p.status === "active";
  const adaBayar = (bayar ?? []).some((x) => !x.voided_at);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/pinjaman" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar pinjaman</Link>
      <div>
        <h1 className="text-2xl font-bold">{p.loan_number} · {p.member_name}</h1>
        <p className="text-sm text-slate-600">
          <Link href={`/cooperative/anggota/${p.member_id}`} className="text-[#C8102E] hover:underline">{p.member_number}</Link>
          {" "}· cair {p.start_date} · {p.status === "active" ? "Aktif" : p.status === "paid" ? "Lunas" : "Dibatalkan"}
          {p.note ? ` · ${p.note}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Pokok", p.principal],
          [`Jasa (${Number(p.rate_percent)}%/bln × ${p.tenor_months})`, p.interest_total],
          ["Sudah dibayar", p.paid_total],
          ["Sisa", p.outstanding],
        ].map(([t, n]) => (
          <div key={String(t)} className="rounded-lg border bg-white p-3">
            <p className="text-xs text-slate-500">{t}</p>
            <p className="font-semibold">{formatRupiah(n as number)}</p>
          </div>
        ))}
      </div>
      {aktif && Number(p.overdue_amount) > 0 && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Menunggak {formatRupiah(p.overdue_amount)} dari angsuran yang sudah jatuh tempo.
        </p>
      )}

      {aktif && <FormBayar aksi={bayarAngsuran.bind(null, id)} hariIni={hariIni} sisa={Number(p.outstanding)} />}

      <section className="space-y-2">
        <h2 className="font-semibold">Jadwal angsuran</h2>
        <ul className="space-y-1">
          {angsuran.map((a) => (
            <li key={a.seq} className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm">
              <span>Ke-{a.seq} · jatuh tempo {a.due_date}</span>
              <span className="flex items-center gap-2">
                <b>{formatRupiah(a.amount_due)}</b>
                <span className={`rounded-full px-2 py-0.5 text-xs ${
                  a.lunas ? "bg-green-100 text-green-800" : a.telat ? "bg-red-100 text-red-800" : a.sebagian ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
                }`}>
                  {a.lunas ? "Lunas" : a.telat ? "Terlambat" : a.sebagian ? "Sebagian" : "Belum"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Riwayat pembayaran</h2>
        {(bayar ?? []).length === 0 && (
          <p className="rounded-lg border bg-white p-3 text-sm text-slate-600">Belum ada pembayaran.</p>
        )}
        {(bayar ?? []).map((x) => (
          <div key={x.id} className="space-y-1 rounded-lg border bg-white p-3 text-sm">
            <div className={`flex justify-between gap-3 ${x.voided_at ? "text-slate-400 line-through" : ""}`}>
              <span>{x.paid_at}{x.note ? ` · ${x.note}` : ""}</span>
              <b>{formatRupiah(x.amount)}</b>
            </div>
            {x.voided_at && <p className="text-xs text-slate-500">Dibatalkan: {x.void_reason}</p>}
            {!x.voided_at && p.status !== "void" && (
              <BatalAlasan aksi={batalkanPembayaran.bind(null, id, x.id)} label="Batalkan pembayaran" konfirmasi="Batalkan pembayaran ini?" />
            )}
          </div>
        ))}
      </section>

      {p.status !== "void" && !adaBayar && (
        <BatalAlasan
          aksi={batalkanPinjaman.bind(null, id)}
          label="Batalkan pinjaman ini"
          catatan="Hanya untuk koreksi salah input. Pinjaman yang sudah punya pembayaran tidak bisa dibatalkan; batalkan dulu pembayarannya."
          konfirmasi="Batalkan pinjaman ini?"
        />
      )}
    </main>
  );
}

export default function PinjamanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi params={params} />
    </Suspense>
  );
}
