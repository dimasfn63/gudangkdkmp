import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";
import { Memuat } from "@/components/layout/memuat";
import { setujuiPengajuan, tolakPengajuan } from "./actions";
import { FormTolak, TombolSetuju } from "./aksi-ui";

export const metadata = { title: "Pengajuan akses | Gudang-KDKMP" };

const TAB = [
  { kunci: "pending", label: "Menunggu" },
  { kunci: "approved", label: "Disetujui" },
  { kunci: "rejected", label: "Ditolak" },
];

type Baris = {
  id: string; full_name: string; cooperative_name: string; village: string; district: string;
  regency: string; province: string; whatsapp: string; email: string; status: string;
  reject_reason: string | null; created_at: string;
};

async function Isi({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const status = TAB.some((t) => t.kunci === s) ? (s as string) : "pending";

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const { data: sa } = await supabase.rpc("is_platform_admin");
  if (sa !== true) redirect("/dashboard");

  const { data: daftar, error } = await supabase
    .from("access_requests")
    .select("id, full_name, cooperative_name, village, district, regency, province, whatsapp, email, status, reject_reason, created_at")
    .eq("status", status)
    .order("created_at", { ascending: status === "pending" })
    .limit(100);
  const baris = (daftar ?? []) as Baris[];

  const waktu = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-4xl p-4 sm:p-6">
        <Link href="/super-admin" className="text-sm text-[#C8102E] hover:underline">&larr; Dashboard Super Admin</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Pengajuan akses</h1>
          <Link href="/super-admin/undangan" className="text-sm font-semibold text-[#C8102E] hover:underline">Kelola undangan &rarr;</Link>
        </div>

        <div className="mt-4 flex gap-2" role="tablist">
          {TAB.map((t) => (
            <Link key={t.kunci} href={`/super-admin/pengajuan?s=${t.kunci}`} role="tab" aria-selected={status === t.kunci}
              className={`rounded-full border px-3 py-1 text-sm ${status === t.kunci ? "bg-[#C8102E] border-[#C8102E] text-white" : "bg-white text-slate-700"}`}>
              {t.label}
            </Link>
          ))}
        </div>

        {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">Gagal membaca pengajuan. [kode: {error.code ?? "?"}] Pastikan SQL Paket D sudah dijalankan.</p>}
        {!error && baris.length === 0 && <p className="mt-4 rounded-lg border bg-white p-4 text-slate-600">Tidak ada pengajuan.</p>}

        <div className="mt-4 space-y-3">
          {baris.map((r) => (
            <div key={r.id} className="rounded-lg border bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{r.cooperative_name}</p>
                  <p className="text-sm text-slate-600">{r.village}, {r.district}, {r.regency}, {r.province}</p>
                </div>
                <span className="text-xs text-slate-500">{waktu(r.created_at)}</span>
              </div>
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-slate-500">Pemohon</dt><dd className="font-medium">{r.full_name}</dd></div>
                <div><dt className="text-xs text-slate-500">WhatsApp</dt><dd className="font-medium">{r.whatsapp}</dd></div>
                <div><dt className="text-xs text-slate-500">Email</dt><dd className="break-all font-medium">{r.email}</dd></div>
              </dl>
              {r.status === "rejected" && r.reject_reason && <p className="mt-2 text-sm text-red-700">Alasan: {r.reject_reason}</p>}
              {r.status === "pending" && (
                <div className="mt-3 flex flex-wrap items-start gap-3">
                  <TombolSetuju aksi={setujuiPengajuan} id={r.id} nama={r.full_name} koperasi={r.cooperative_name} wa={r.whatsapp} />
                  <FormTolak aksi={tolakPengajuan} id={r.id} />
                </div>
              )}
            </div>
          ))}
        </div>
      </main>
    </>
  );
}

export default function PengajuanPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi searchParams={searchParams} />
    </Suspense>
  );
}
