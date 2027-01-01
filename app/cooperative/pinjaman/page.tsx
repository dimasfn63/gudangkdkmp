import { Suspense } from "react";
import Link from "next/link";
import { sesiManajer } from "@/lib/auth/manajer";
import { formatRupiah } from "@/lib/format";
import { Memuat } from "@/components/layout/memuat";

const FILTER = [
  { k: "aktif", t: "Aktif" },
  { k: "lunas", t: "Lunas" },
  { k: "batal", t: "Dibatalkan" },
  { k: "semua", t: "Semua" },
];

async function Isi({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const { supabase, koperasi } = await sesiManajer();
  const f = FILTER.some((x) => x.k === sp.status) ? (sp.status as string) : "aktif";

  let kueri = supabase
    .from("loan_status")
    .select("id, loan_number, member_name, member_number, principal, outstanding, overdue_amount, status, start_date")
    .eq("cooperative_id", koperasi.id)
    .order("start_date", { ascending: false })
    .limit(500);
  if (f === "aktif") kueri = kueri.eq("status", "active");
  if (f === "lunas") kueri = kueri.eq("status", "paid");
  if (f === "batal") kueri = kueri.eq("status", "void");
  const { data, error } = await kueri;
  const daftar = data ?? [];

  const aktif = daftar.filter((p) => p.status === "active");
  const sisa = aktif.reduce((a, p) => a + Number(p.outstanding), 0);
  const tunggak = aktif.reduce((a, p) => a + Number(p.overdue_amount), 0);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pinjaman</h1>
          <p className="text-sm text-slate-600">
            {aktif.length} aktif · sisa {formatRupiah(sisa)}
            {tunggak > 0 && <span className="text-[#C8102E]"> · menunggak {formatRupiah(tunggak)}</span>}
          </p>
        </div>
        <Link href="/cooperative/pinjaman/baru" className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]">
          + Pinjaman baru
        </Link>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status">
        {FILTER.map((x) => (
          <Link key={x.k} href={`/cooperative/pinjaman?status=${x.k}`} aria-current={x.k === f ? "true" : undefined}
            className={`rounded-md border px-3 py-1.5 text-sm ${x.k === f ? "border-[#C8102E] bg-red-50 text-[#C8102E]" : "hover:bg-slate-50"}`}>
            {x.t}
          </Link>
        ))}
      </div>

      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL Paket B sudah dijalankan.
        </p>
      )}
      {!error && daftar.length === 0 && (
        <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Tidak ada pinjaman.</p>
      )}
      <ul className="space-y-2">
        {daftar.map((p) => (
          <li key={p.id}>
            <Link href={`/cooperative/pinjaman/${p.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm hover:bg-slate-50">
              <div>
                <p className="font-medium">{p.member_name}</p>
                <p className="text-xs text-slate-500">{p.loan_number} · {p.member_number} · pokok {formatRupiah(p.principal)} · {p.start_date}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold">
                  {p.status === "active" ? `sisa ${formatRupiah(p.outstanding)}` : p.status === "paid" ? "Lunas" : "Dibatalkan"}
                </p>
                {Number(p.overdue_amount) > 0 && <p className="text-xs font-semibold text-[#C8102E]">menunggak {formatRupiah(p.overdue_amount)}</p>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default function PinjamanPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
