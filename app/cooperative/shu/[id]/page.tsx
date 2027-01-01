import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sesiManajer } from "@/lib/auth/manajer";
import { formatRupiah } from "@/lib/format";
import { idSchema } from "@/lib/validations/gudang";
import { BatalAlasan } from "@/components/layout/batal-alasan";
import { batalkanShu } from "../actions";
import { Memuat } from "@/components/layout/memuat";

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { supabase, koperasi } = await sesiManajer();

  const { data: r } = await supabase.from("shu_runs").select("*")
    .eq("id", id).eq("cooperative_id", koperasi.id).maybeSingle();
  if (!r) notFound();

  const { data: bagi } = await supabase
    .from("shu_member_shares")
    .select("member_id, savings_basis, interest_basis, share_savings, share_usaha, share_total, members(name, member_number)")
    .eq("run_id", id)
    .order("share_total", { ascending: false })
    .limit(2000);
  const baris = (bagi ?? []).map((b) => {
    const m = Array.isArray(b.members) ? b.members[0] : b.members;
    return { ...b, nama: m?.name ?? "-", nomor: m?.member_number ?? "" };
  });

  const terbagiS = baris.reduce((a, b) => a + Number(b.share_savings), 0);
  const terbagiU = baris.reduce((a, b) => a + Number(b.share_usaha), 0);
  const sisaS = Number(r.amt_jasa_simpanan) - terbagiS;
  const sisaU = Number(r.amt_jasa_usaha) - terbagiU;

  const komponen: [string, number, number][] = [
    ["Dana cadangan", r.pct_cadangan, r.amt_cadangan],
    ["Jasa simpanan anggota", r.pct_jasa_simpanan, r.amt_jasa_simpanan],
    ["Jasa usaha", r.pct_jasa_usaha, r.amt_jasa_usaha],
    ["Pengurus dan pengawas", r.pct_pengurus, r.amt_pengurus],
    ["Dana pendidikan", r.pct_pendidikan, r.amt_pendidikan],
    ["Dana sosial", r.pct_sosial, r.amt_sosial],
  ];

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href="/cooperative/shu" className="text-sm text-[#C8102E] hover:underline">&larr; Daftar SHU</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">SHU tahun buku {r.fiscal_year}</h1>
          <p className="text-sm text-slate-600">
            Total {formatRupiah(r.total_shu)} · {r.status === "final" ? "Final" : "Dibatalkan"}
            {r.note ? ` · ${r.note}` : ""}
          </p>
        </div>
        <a href={`/cooperative/shu/${id}/export`} download className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-slate-50 print:hidden">
          Unduh Excel
        </a>
      </div>
      {r.status === "void" && <p className="rounded-md bg-amber-100 p-3 text-sm text-amber-800">Dibatalkan: {r.void_reason}</p>}

      <section className="space-y-1">
        <h2 className="font-semibold">Pembagian per komponen</h2>
        {komponen.map(([t, p, a]) => (
          <div key={t} className="flex justify-between rounded-lg border bg-white p-3 text-sm">
            <span>{t} ({Number(p)}%)</span><b>{formatRupiah(a)}</b>
          </div>
        ))}
        {(sisaS > 0 || sisaU > 0) && (
          <p className="rounded-md bg-amber-100 p-3 text-xs text-amber-800">
            Belum terbagi ke anggota: {sisaS > 0 && `jasa simpanan ${formatRupiah(sisaS)}`}
            {sisaS > 0 && sisaU > 0 && " dan "}
            {sisaU > 0 && `jasa usaha ${formatRupiah(sisaU)}`}. Penyebabnya bisa karena tidak ada dasar pembagiannya
            (mis. tidak ada jasa pinjaman yang dibayar tahun itu) atau sisa pembulatan. Putuskan di RAT, mis. masuk cadangan.
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Bagian per anggota ({baris.length})</h2>
        {baris.length === 0 && <p className="rounded-lg border bg-white p-3 text-sm text-slate-600">Tidak ada anggota dengan dasar pembagian.</p>}
        {baris.map((b) => (
          <div key={b.member_id} className="rounded-lg border bg-white p-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="font-medium">{b.nama} <span className="text-xs text-slate-500">{b.nomor}</span></span>
              <b>{formatRupiah(b.share_total)}</b>
            </div>
            <p className="text-xs text-slate-500">
              Simpanan {formatRupiah(b.savings_basis)} → {formatRupiah(b.share_savings)} · jasa pinjaman {formatRupiah(b.interest_basis)} → {formatRupiah(b.share_usaha)}
            </p>
          </div>
        ))}
      </section>

      {r.status === "final" && (
        <BatalAlasan aksi={batalkanShu.bind(null, id)} label="Batalkan perhitungan ini"
          catatan="Dipakai bila ada koreksi data. Setelah dibatalkan, tahun buku ini bisa dihitung ulang."
          konfirmasi="Batalkan perhitungan SHU ini?" />
      )}
    </main>
  );
}

export default function ShuDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi params={params} />
    </Suspense>
  );
}
