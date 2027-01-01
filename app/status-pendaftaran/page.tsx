import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AkunBar } from "@/components/layout/akun-bar";
import { Memuat } from "@/components/layout/memuat";

const LABEL_STATUS: Record<string, string> = {
  pending_email_verification: "Menunggu verifikasi email",
  pending_admin_review: "Menunggu persetujuan Super Admin",
  approved: "Pendaftaran disetujui",
  needs_revision: "Membutuhkan perbaikan",
  rejected: "Pendaftaran ditolak",
};

async function Isi() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: pendaftaran } = await supabase
    .from("cooperative_registrations")
    .select("registration_number, status, rejection_reason")
    .order("created_at", { ascending: false })
    .limit(1);

  const p = pendaftaran?.[0];

  return (
    <>
      <AkunBar email={data.claims.email} />
      <main className="mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-bold">Status pendaftaran</h1>
        {p ? (
          <div className="mt-4 rounded-lg border bg-white p-4">
            <p className="text-sm text-slate-500">Nomor registrasi</p>
            <p className="font-mono">{p.registration_number}</p>
            <p className="mt-3 text-sm text-slate-500">Status</p>
            <p className="font-semibold">
              {LABEL_STATUS[p.status] ?? p.status}
            </p>
            {p.status === "rejected" && p.rejection_reason && (
              <p className="mt-3 text-sm text-red-700">
                Alasan: {p.rejection_reason}
              </p>
            )}
          </div>
        ) : (
          <p className="mt-4 text-slate-600">
            Akun ini belum terhubung dengan koperasi mana pun, dan belum ada
            pendaftaran koperasi.
          </p>
        )}
      </main>
    </>
  );
}

export default function StatusPendaftaranPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
