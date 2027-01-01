import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";
import { formatRupiah } from "@/lib/format";
import { BukaShiftForm, KasShiftForm, TutupShiftForm } from "./shift-forms";
import { Memuat } from "@/components/layout/memuat";

const waktu = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("id-ID", {
        timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
      })
    : "-";

async function Isi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) redirect("/dashboard");

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);
  const manajer = adalahManajer(peran);
  if (!manajer && peran !== "cashier") redirect("/cooperative/dashboard");

  const { data: terbuka } = await supabase
    .from("cash_shifts")
    .select("id, opened_at, opening_cash")
    .eq("cooperative_id", koperasi.id)
    .eq("opened_by", data.claims.sub)
    .eq("status", "open")
    .maybeSingle();

  const ringkas = terbuka
    ? (await supabase.rpc("shift_summary", { p_shift_id: terbuka.id })).data?.[0]
    : null;

  const { data: kasShift } = terbuka
    ? await supabase
        .from("cash_movements")
        .select("id, kind, amount, reason, created_at")
        .eq("shift_id", terbuka.id)
        .order("created_at", { ascending: false })
        .limit(20)
    : { data: [] as { id: string; kind: string; amount: number; reason: string; created_at: string }[] };

  const { data: riwayat, error } = await supabase
    .from("cash_shifts")
    .select("id, opened_by, opened_at, closed_at, opening_cash, expected_cash, counted_cash, difference, status, close_note")
    .eq("cooperative_id", koperasi.id)
    .order("opened_at", { ascending: false })
    .limit(30);

  // Nama kasir (hanya manajer yang boleh membaca daftar petugas).
  const nama = new Map<string, string>();
  if (manajer) {
    const { data: staf } = await supabase.rpc("list_staff", { p_cooperative_id: koperasi.id });
    (staf ?? []).forEach((s: { user_id: string; full_name: string; email: string }) =>
      nama.set(s.user_id, s.full_name || s.email)
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">Shift kasir</h1>

      {!terbuka && <BukaShiftForm />}

      {terbuka && ringkas && (
        <>
          <div className="rounded-lg border bg-white p-4 text-sm">
            <p className="font-semibold">Shift Anda sedang berjalan</p>
            <p className="text-xs text-slate-500">Dibuka {waktu(terbuka.opened_at)}</p>
            <dl className="mt-3 space-y-1">
              <div className="flex justify-between"><dt>Modal laci</dt><dd>{formatRupiah(ringkas.opening_cash)}</dd></div>
              <div className="flex justify-between"><dt>Penjualan tunai ({ringkas.trx_count} transaksi)</dt><dd>{formatRupiah(ringkas.cash_sales)}</dd></div>
              <div className="flex justify-between"><dt>Retur tunai</dt><dd>− {formatRupiah(ringkas.cash_refunds)}</dd></div>
              <div className="flex justify-between"><dt>Kas masuk</dt><dd>+ {formatRupiah(ringkas.cash_in)}</dd></div>
              <div className="flex justify-between"><dt>Kas keluar</dt><dd>− {formatRupiah(ringkas.cash_out)}</dd></div>
              <div className="flex justify-between border-t pt-1 font-bold"><dt>Seharusnya ada di laci</dt><dd>{formatRupiah(ringkas.expected_cash)}</dd></div>
              <div className="flex justify-between text-slate-500"><dt>Penjualan non-tunai (Transfer/QRIS)</dt><dd>{formatRupiah(ringkas.other_sales)}</dd></div>
            </dl>
          </div>
          <KasShiftForm shiftId={terbuka.id} />
          {(kasShift ?? []).length > 0 && (
            <div className="rounded-lg border bg-white p-4 text-sm">
              <p className="mb-2 font-semibold">Kas masuk/keluar shift ini</p>
              <ul className="space-y-1">
                {(kasShift ?? []).map((k) => (
                  <li key={k.id} className="flex justify-between gap-3">
                    <span>{waktu(k.created_at)} · {k.reason}</span>
                    <b className={k.kind === "in" ? "text-green-700" : "text-[#C8102E]"}>
                      {k.kind === "in" ? "+" : "−"} {formatRupiah(k.amount)}
                    </b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <TutupShiftForm shiftId={terbuka.id} harapan={formatRupiah(ringkas.expected_cash)} />
        </>
      )}

      <section>
        <h2 className="mb-2 font-semibold">{manajer ? "Riwayat shift (30 terakhir)" : "Riwayat shift Anda"}</h2>
        {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Gagal membaca riwayat. [kode: {error.code ?? "?"}] Pastikan SQL tahap 8 sudah dijalankan.</p>}
        {!error && (riwayat ?? []).length === 0 && (
          <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Belum ada shift.</p>
        )}
        <div className="space-y-2">
          {(riwayat ?? []).map((s) => {
            const selisih = Number(s.difference ?? 0);
            return (
              <div key={s.id} className="rounded-lg border bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {waktu(s.opened_at)} → {s.status === "open" ? "berjalan" : waktu(s.closed_at)}
                  </p>
                  {manajer && <span className="text-xs text-slate-500">{nama.get(s.opened_by ?? "") ?? "-"}</span>}
                </div>
                {s.status === "closed" && (
                  <p className="mt-1 text-xs text-slate-600">
                    Modal {formatRupiah(s.opening_cash)} · seharusnya {formatRupiah(s.expected_cash)} · dihitung {formatRupiah(s.counted_cash)} ·{" "}
                    <b className={selisih === 0 ? "text-green-700" : "text-[#C8102E]"}>
                      selisih {selisih > 0 ? "+" : ""}{formatRupiah(selisih)}
                    </b>
                  </p>
                )}
                {s.close_note && <p className="text-xs text-slate-500">Catatan: {s.close_note}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export default function ShiftPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
