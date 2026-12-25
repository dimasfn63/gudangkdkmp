"use client";

import { useMemo, useState, useTransition } from "react";
import { formatAngka } from "@/lib/format";
import { simpanOpname } from "../actions";

type Barang = { id: string; name: string; unit: string; stok: number };

const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function OpnameForm({ hariIni, barang }: { hariIni: string; barang: Barang[] }) {
  const [hitung, setHitung] = useState<Record<string, string>>({});
  const [cari, setCari] = useState("");
  const [tanggal, setTanggal] = useState(hariIni);
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const tampil = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return k ? barang.filter((b) => b.name.toLowerCase().includes(k)) : barang;
  }, [cari, barang]);

  const terisi = barang
    .filter((b) => (hitung[b.id] ?? "").trim() !== "")
    .map((b) => ({ b, qty: Number(hitung[b.id]) }));
  const salah = terisi.some((x) => !Number.isFinite(x.qty) || x.qty < 0);
  const selisihCount = terisi.filter((x) => Number.isFinite(x.qty) && x.qty !== x.b.stok).length;

  function simpan() {
    setError(null);
    startTransition(async () => {
      const h = await simpanOpname({
        counted_at: tanggal,
        note: catatan.trim() || undefined,
        baris: terisi.map((x) => ({ item_id: x.b.id, counted_qty: x.qty })),
      });
      if (h?.error) setError(h.error);
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border bg-white p-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="tgl" className="text-sm font-medium">Tanggal hitung</label>
          <input id="tgl" type="date" max={hariIni} value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="cat" className="text-sm font-medium">Catatan (opsional)</label>
          <input id="cat" value={catatan} maxLength={200} onChange={(e) => setCatatan(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="cari" className="text-sm font-medium">Cari barang</label>
          <input id="cari" value={cari} onChange={(e) => setCari(e.target.value)} className={kelasInput} />
        </div>
      </div>

      <p className="text-sm text-slate-600">
        Isi kolom <b>Hasil hitung</b> hanya untuk barang yang Anda hitung. Barang yang dikosongkan tidak diubah.
      </p>

      <div className="space-y-2">
        {tampil.map((b) => {
          const v = hitung[b.id] ?? "";
          const q = Number(v);
          const beda = v.trim() !== "" && Number.isFinite(q) ? q - b.stok : null;
          return (
            <div key={b.id} className="flex items-center gap-3 rounded-lg border bg-white p-3 text-sm">
              <div className="flex-1">
                <p className="font-medium">{b.name}</p>
                <p className="text-xs text-slate-500">Stok di aplikasi: {formatAngka(b.stok)} {b.unit}</p>
              </div>
              <div className="w-28">
                <input
                  type="number" min="0" step="any" inputMode="decimal" value={v}
                  onChange={(e) => setHitung((s) => ({ ...s, [b.id]: e.target.value }))}
                  aria-label={`Hasil hitung ${b.name}`} placeholder="Hasil hitung"
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5"
                />
              </div>
              <div className="w-20 text-right text-xs">
                {beda !== null && beda !== 0 && (
                  <span className={beda > 0 ? "font-semibold text-green-700" : "font-semibold text-[#C8102E]"}>
                    {beda > 0 ? "+" : ""}{formatAngka(beda)}
                  </span>
                )}
                {beda === 0 && <span className="text-slate-400">sama</span>}
              </div>
            </div>
          );
        })}
      </div>

      {error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="sticky bottom-0 -mx-4 border-t bg-white p-4 sm:mx-0 sm:rounded-lg sm:border">
        <p className="mb-2 text-sm">
          {terisi.length} barang dihitung, <b>{selisihCount}</b> berselisih.
        </p>
        <button
          type="button"
          disabled={pending || terisi.length === 0 || salah}
          onClick={() => {
            if (window.confirm(`Simpan opname? ${selisihCount} barang akan dikoreksi stoknya. Ini tidak bisa dibatalkan.`)) simpan();
          }}
          className="w-full rounded-md bg-[#C8102E] px-4 py-3 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-50"
        >
          {pending ? "Menyimpan..." : "Simpan opname"}
        </button>
      </div>
    </div>
  );
}
