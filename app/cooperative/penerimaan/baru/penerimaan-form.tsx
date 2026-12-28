"use client";

import { useMemo, useState, useTransition } from "react";
import { formatRupiah } from "@/lib/format";
import { simpanPenerimaan } from "../actions";

type Barang = { id: string; name: string; unit: string; harga: number };
type Pemasok = { id: string; name: string };

const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function PenerimaanForm({
  hariIni, barang, pemasok,
}: { hariIni: string; barang: Barang[]; pemasok: Pemasok[] }) {
  const [cari, setCari] = useState("");
  const [baris, setBaris] = useState<Record<string, { qty: string; harga: string; exp: string }>>({});
  const [pemasokId, setPemasokId] = useState("");
  const [faktur, setFaktur] = useState("");
  const [tanggal, setTanggal] = useState(hariIni);
  const [catatan, setCatatan] = useState("");
  const [updateHarga, setUpdateHarga] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const peta = useMemo(() => new Map(barang.map((b) => [b.id, b])), [barang]);
  const hasil = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return (k ? barang.filter((b) => b.name.toLowerCase().includes(k)) : barang).slice(0, 20);
  }, [cari, barang]);

  const daftar = Object.entries(baris)
    .map(([id, v]) => ({ b: peta.get(id), qty: Number(v.qty), harga: Number(v.harga) }))
    .filter((x): x is { b: Barang; qty: number; harga: number } => !!x.b);

  const total = daftar.reduce((a, x) => a + Math.round((x.qty || 0) * (x.harga || 0)), 0);
  const salah = daftar.length === 0 || daftar.some((x) => !(x.qty > 0) || !(x.harga >= 0));

  function simpan() {
    setError(null);
    startTransition(async () => {
      const h = await simpanPenerimaan({
        supplier_id: pemasokId || null,
        invoice_number: faktur.trim() || undefined,
        received_at: tanggal,
        note: catatan.trim() || undefined,
        update_buy_price: updateHarga,
        baris: daftar.map((x) => ({
          item_id: x.b.id, quantity: x.qty, unit_cost: x.harga,
          ...(baris[x.b.id].exp ? { expiry_date: baris[x.b.id].exp } : {}),
        })),
      });
      if (h?.error) setError(h.error);
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border bg-white p-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="pemasok" className="text-sm font-medium">Pemasok (opsional)</label>
          <select id="pemasok" value={pemasokId} onChange={(e) => setPemasokId(e.target.value)} className={kelasInput}>
            <option value="">Tanpa pemasok</option>
            {pemasok.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="faktur" className="text-sm font-medium">Nomor faktur (opsional)</label>
          <input id="faktur" value={faktur} maxLength={60} onChange={(e) => setFaktur(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="tgl" className="text-sm font-medium">Tanggal terima</label>
          <input id="tgl" type="date" max={hariIni} value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="cat" className="text-sm font-medium">Catatan (opsional)</label>
          <input id="cat" value={catatan} maxLength={200} onChange={(e) => setCatatan(e.target.value)} className={kelasInput} />
        </div>
      </div>

      <div className="space-y-2 rounded-lg border bg-white p-4">
        <label htmlFor="cari" className="text-sm font-medium">Tambah barang</label>
        <input id="cari" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari barang..." className={kelasInput} />
        <div className="flex flex-wrap gap-2">
          {hasil.map((b) => (
            <button key={b.id} type="button"
              onClick={() => setBaris((s) => (s[b.id] ? s : { ...s, [b.id]: { qty: "1", harga: String(b.harga), exp: "" } }))}
              className="rounded-md border px-3 py-1.5 text-xs hover:bg-slate-50">
              + {b.name}
            </button>
          ))}
          {barang.length === 0 && <p className="text-sm text-slate-500">Belum ada barang aktif di menu Stok.</p>}
        </div>
      </div>

      <div className="space-y-2 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Barang diterima</h2>
        {daftar.length === 0 && <p className="text-sm text-slate-500">Belum ada barang.</p>}
        {daftar.map(({ b, qty, harga }) => (
          <div key={b.id} className="rounded-md border p-2 text-sm">
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium">{b.name}</span>
              <button type="button" className="text-xs text-[#C8102E] hover:underline"
                onClick={() => setBaris((s) => { const n = { ...s }; delete n[b.id]; return n; })}>
                Hapus
              </button>
            </div>
            <div className="mt-1 grid grid-cols-[1fr_1fr_auto] items-center gap-2">
              <label className="text-xs text-slate-500">
                Jumlah ({b.unit})
                <input type="number" min="0" step="any" inputMode="decimal" value={baris[b.id].qty}
                  onChange={(e) => setBaris((s) => ({ ...s, [b.id]: { ...s[b.id], qty: e.target.value } }))}
                  className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900" />
              </label>
              <label className="text-xs text-slate-500">
                Harga beli satuan
                <input type="number" min="0" step="any" inputMode="decimal" value={baris[b.id].harga}
                  onChange={(e) => setBaris((s) => ({ ...s, [b.id]: { ...s[b.id], harga: e.target.value } }))}
                  className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900" />
              </label>
              <span className="pt-4 text-right font-semibold">{formatRupiah(Math.round((qty || 0) * (harga || 0)))}</span>
            </div>
            <label className="mt-2 block text-xs text-slate-500">
              Tanggal kedaluwarsa (opsional)
              <input type="date" min={tanggal} value={baris[b.id].exp}
                onChange={(e) => setBaris((s) => ({ ...s, [b.id]: { ...s[b.id], exp: e.target.value } }))}
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900 sm:w-48" />
            </label>
          </div>
        ))}
        <label className="flex items-center gap-2 pt-2 text-sm">
          <input type="checkbox" checked={updateHarga} onChange={(e) => setUpdateHarga(e.target.checked)} />
          Perbarui harga beli di data barang sesuai faktur ini
        </label>
        <p className="flex justify-between border-t pt-2 text-base font-bold">
          <span>Total faktur</span><span>{formatRupiah(total)}</span>
        </p>
      </div>

      {error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <button type="button" onClick={simpan} disabled={pending || salah}
        className="w-full rounded-md bg-[#C8102E] px-4 py-3 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-50">
        {pending ? "Menyimpan..." : "Simpan penerimaan"}
      </button>
    </div>
  );
}
