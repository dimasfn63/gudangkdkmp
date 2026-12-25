"use client";

import { useState, useTransition } from "react";
import { formatAngka } from "@/lib/format";
import { buatRetur } from "../../kasir/actions";

export type BarisRetur = { id: string; nama: string; unit: string; sisa: number };

const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function ReturForm({ saleId, baris }: { saleId: string; baris: BarisRetur[] }) {
  const [jumlah, setJumlah] = useState<Record<string, string>>({});
  const [alasan, setAlasan] = useState("");
  const [metode, setMetode] = useState<"cash" | "transfer" | "qris">("cash");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const dipilih = baris
    .map((b) => ({ b, qty: Number(jumlah[b.id]) || 0 }))
    .filter((x) => x.qty > 0);
  const lebih = dipilih.some((x) => x.qty > x.b.sisa);

  function kirim() {
    setError(null);
    startTransition(async () => {
      const hasil = await buatRetur(saleId, {
        baris: dipilih.map((x) => ({ sale_item_id: x.b.id, quantity: x.qty })),
        reason: alasan,
        refund_method: metode,
      });
      if (hasil?.error) setError(hasil.error);
    });
  }

  if (baris.every((b) => b.sisa <= 0)) {
    return <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">Semua barang pada transaksi ini sudah diretur.</p>;
  }

  return (
    <div className="space-y-3 rounded-lg border bg-white p-4 print:hidden">
      <h2 className="font-semibold">Retur barang</h2>
      <p className="text-xs text-slate-500">
        Isi jumlah barang yang dikembalikan pelanggan. Stok bertambah otomatis dan uang kembali dihitung
        dari harga setelah diskon (plus PPN jika ada).
      </p>
      <div className="space-y-2">
        {baris.filter((b) => b.sisa > 0).map((b) => (
          <div key={b.id} className="flex items-center gap-2 text-sm">
            <span className="flex-1">
              {b.nama}
              <span className="block text-xs text-slate-500">Bisa diretur: {formatAngka(b.sisa)} {b.unit}</span>
            </span>
            <input
              type="number" min="0" step="any" inputMode="decimal"
              value={jumlah[b.id] ?? ""}
              onChange={(e) => setJumlah((j) => ({ ...j, [b.id]: e.target.value }))}
              className="w-24 rounded-md border border-slate-300 px-2 py-1"
              aria-label={`Jumlah retur ${b.nama}`}
            />
          </div>
        ))}
      </div>
      {lebih && <p className="text-xs text-red-700">Ada jumlah yang melebihi sisa yang bisa diretur.</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="alasan-retur" className="text-sm font-medium">Alasan</label>
          <input id="alasan-retur" value={alasan} maxLength={200} onChange={(e) => setAlasan(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="metode-retur" className="text-sm font-medium">Uang dikembalikan lewat</label>
          <select id="metode-retur" value={metode} onChange={(e) => setMetode(e.target.value as "cash" | "transfer" | "qris")} className={kelasInput}>
            <option value="cash">Tunai (dari laci)</option>
            <option value="transfer">Transfer</option>
            <option value="qris">QRIS</option>
          </select>
        </div>
      </div>

      {error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <button
        type="button"
        onClick={() => {
          if (window.confirm("Simpan retur ini? Retur tidak bisa dibatalkan.")) kirim();
        }}
        disabled={pending || dipilih.length === 0 || lebih || alasan.trim().length < 3}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#8F001B] disabled:opacity-50"
      >
        {pending ? "Memproses..." : "Simpan retur"}
      </button>
    </div>
  );
}
