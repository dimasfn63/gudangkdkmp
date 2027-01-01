import { Suspense } from "react";
import { sesiManajer } from "@/lib/auth/manajer";
import { formatRupiah, hariIniJakarta } from "@/lib/format";
import { BatalAlasan } from "@/components/layout/batal-alasan";
import { catatSetoran, ubahStatusSetoran } from "./actions";
import { FormSetoran, TombolKonfirmasi } from "./setoran-forms";
import { Memuat } from "@/components/layout/memuat";

const LABEL: Record<string, string> = { disetor: "Menunggu konfirmasi", dikonfirmasi: "Dikonfirmasi", dibatalkan: "Dibatalkan" };
const WARNA: Record<string, string> = {
  disetor: "bg-amber-100 text-amber-800",
  dikonfirmasi: "bg-green-100 text-green-800",
  dibatalkan: "bg-slate-200 text-slate-700",
};

async function Isi() {
  const { supabase, koperasi } = await sesiManajer();
  const hariIni = hariIniJakarta();
  const bulan = hariIni.slice(0, 7);

  const { data, error } = await supabase
    .from("agrinas_remittances")
    .select("id, remittance_number, amount, remitted_at, method, reference, note, status, status_note")
    .eq("cooperative_id", koperasi.id)
    .order("remitted_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(300);
  const daftar = data ?? [];

  const hitung = (f: (r: (typeof daftar)[number]) => boolean) =>
    daftar.filter(f).reduce((a, r) => a + Number(r.amount), 0);
  const konfirmasi = hitung((r) => r.status === "dikonfirmasi");
  const menunggu = hitung((r) => r.status === "disetor");
  const bulanIni = hitung((r) => r.status !== "dibatalkan" && r.remitted_at.startsWith(bulan));

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">Setoran ke Agrinas</h1>
        <p className="text-sm text-slate-600">
          Catatan uang yang disetor koperasi ke Agrinas. Ini hanya pencatatan; tidak memengaruhi laci kasir dan tidak mengirim uang.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          ["Bulan ini", bulanIni],
          ["Menunggu konfirmasi", menunggu],
          ["Dikonfirmasi", konfirmasi],
        ].map(([t, n]) => (
          <div key={String(t)} className="rounded-lg border bg-white p-3">
            <p className="text-xs text-slate-500">{t}</p>
            <p className="font-semibold">{formatRupiah(n as number)}</p>
          </div>
        ))}
      </div>

      <FormSetoran aksi={catatSetoran} hariIni={hariIni} />

      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          Gagal membaca data. [kode: {error.code ?? "?"}] Pastikan SQL Paket B sudah dijalankan.
        </p>
      )}
      <section className="space-y-2">
        <h2 className="font-semibold">Riwayat setoran</h2>
        {!error && daftar.length === 0 && (
          <p className="rounded-lg border bg-white p-3 text-sm text-slate-600">Belum ada setoran.</p>
        )}
        {daftar.map((r) => (
          <div key={r.id} className="space-y-1 rounded-lg border bg-white p-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className={r.status === "dibatalkan" ? "text-slate-400 line-through" : ""}>
                <p className="font-medium">{r.remittance_number} · {r.remitted_at}</p>
                <p className="text-xs text-slate-500">
                  {r.method === "transfer" ? "Transfer" : "Tunai"}
                  {r.reference ? ` · bukti ${r.reference}` : ""}{r.note ? ` · ${r.note}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold">{formatRupiah(r.amount)}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs ${WARNA[r.status]}`}>{LABEL[r.status]}</span>
              </div>
            </div>
            {r.status === "dibatalkan" && r.status_note && <p className="text-xs text-slate-500">Dibatalkan: {r.status_note}</p>}
            {r.status === "disetor" && (
              <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                <TombolKonfirmasi aksi={ubahStatusSetoran.bind(null, r.id, "dikonfirmasi")} />
                <BatalAlasan aksi={ubahStatusSetoran.bind(null, r.id, "dibatalkan")} label="Batalkan setoran"
                  konfirmasi="Batalkan catatan setoran ini?" />
              </div>
            )}
          </div>
        ))}
      </section>
    </main>
  );
}

export default function SetoranPage() {
  return (
    <Suspense fallback={<Memuat varian="isi" />}>
      <Isi />
    </Suspense>
  );
}
