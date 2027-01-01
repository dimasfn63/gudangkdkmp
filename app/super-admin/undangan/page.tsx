import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";
import { Memuat } from "@/components/layout/memuat";
import { cabutUndangan, tautanBaru, undanganLangsung } from "../pengajuan/actions";
import { FormUndanganLangsung, TombolSederhana } from "../pengajuan/aksi-ui";

export const metadata = { title: "Undangan | Gudang-KDKMP" };

const PERAN: Record<string, string> = { cooperative_admin: "Admin koperasi", manager: "Manajer", cashier: "Kasir", warehouse: "Petugas gudang" };
const STATUS: Record<string, string> = { pending: "Menunggu dipakai", used: "Sudah dipakai", revoked: "Dicabut" };

type Baris = {
  id: string; role: string; email: string; full_name: string; status: string; expires_at: string; created_at: string;
  cooperatives: { name: string } | null;
};

async function Isi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const { data: sa } = await supabase.rpc("is_platform_admin");
  if (sa !== true) redirect("/dashboard");

  const [{ data: daftar, error }, { data: koperasi }] = await Promise.all([
    supabase.from("invitations")
      .select("id, role, email, full_name, status, expires_at, created_at, cooperatives(name)")
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("cooperatives").select("id, name").eq("status", "active").order("name"),
  ]);
  const baris = (daftar ?? []) as unknown as Baris[];
  const sekarang = Date.now();
  const tgl = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-4xl p-4 sm:p-6">
        <Link href="/super-admin" className="text-sm text-[#C8102E] hover:underline">&larr; Dashboard Super Admin</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Undangan</h1>
          <Link href="/super-admin/pengajuan" className="text-sm font-semibold text-[#C8102E] hover:underline">Pengajuan akses &rarr;</Link>
        </div>

        <section className="mt-4 rounded-lg border bg-white p-4">
          <h2 className="font-semibold">Undang langsung</h2>
          <p className="mb-3 text-sm text-slate-600">Untuk menambah pengguna di koperasi yang sudah ada tanpa pengajuan.</p>
          <FormUndanganLangsung aksi={undanganLangsung} koperasi={(koperasi ?? []) as { id: string; name: string }[]} />
        </section>

        {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">Gagal membaca undangan. [kode: {error.code ?? "?"}] Pastikan SQL Paket D sudah dijalankan.</p>}

        <div className="mt-6 space-y-3">
          {!error && baris.length === 0 && <p className="rounded-lg border bg-white p-4 text-slate-600">Belum ada undangan.</p>}
          {baris.map((u) => {
            const lewat = u.status === "pending" && new Date(u.expires_at).getTime() <= sekarang;
            return (
              <div key={u.id} className="rounded-lg border bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{u.full_name} <span className="font-normal text-slate-500">· {PERAN[u.role] ?? u.role}</span></p>
                    <p className="text-sm text-slate-600">{u.cooperatives?.name ?? "-"} · {u.email}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{lewat ? "Kedaluwarsa" : STATUS[u.status] ?? u.status}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">Dibuat {tgl(u.created_at)} · berlaku sampai {tgl(u.expires_at)}</p>
                {u.status !== "used" && (
                  <div className="mt-3 flex flex-wrap items-start gap-3">
                    <TombolSederhana aksi={tautanBaru} id={u.id} label="Buat tautan baru" gaya="bg-emerald-600 text-white" />
                    {u.status === "pending" && !lewat && <TombolSederhana aksi={cabutUndangan} id={u.id} label="Cabut" gaya="border border-red-300 text-red-700" />}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}

export default function UndanganAdminPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
