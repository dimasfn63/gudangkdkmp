"use client";

import { useMemo, useState, useTransition } from "react";
import { formatAngka, formatRupiah } from "@/lib/format";
import { hitungBaris, hitungTotal, TARIF_PPN, type JenisDiskon, type MetodeBayar } from "@/lib/kasir";
import { simpanPenjualan } from "./actions";

type Barang = { id: string; name: string; unit: string; harga: number; stok: number };
type Umkm = { id: string; nama: string };

const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function KasirClient({ barang, umkm }: { barang: Barang[]; umkm: Umkm[] }) {
  const [cari, setCari] = useState("");
  const [keranjang, setKeranjang] = useState<Record<string, string>>({});
  const [diskonBaris, setDiskonBaris] = useState<Record<string, { jenis: JenisDiskon; nilai: string }>>({});
  const [umkmId, setUmkmId] = useState("");
  const [jenisDiskon, setJenisDiskon] = useState<JenisDiskon>("none");
  const [nilaiDiskon, setNilaiDiskon] = useState("");
  const [pakaiPpn, setPakaiPpn] = useState(false);
  const [metode, setMetode] = useState<MetodeBayar>("cash");
  const [dibayar, setDibayar] = useState("");
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const peta = useMemo(() => new Map(barang.map((b) => [b.id, b])), [barang]);

  const hasilCari = useMemo(() => {
    const k = cari.trim().toLowerCase();
    const daftar = k ? barang.filter((b) => b.name.toLowerCase().includes(k)) : barang;
    return daftar.slice(0, 30);
  }, [cari, barang]);

  const baris = Object.entries(keranjang)
    .map(([id, q]) => ({
      b: peta.get(id),
      qty: Number(q),
      dj: diskonBaris[id]?.jenis ?? ("none" as JenisDiskon),
      dn: Number(diskonBaris[id]?.nilai) || 0,
    }))
    .filter((x): x is { b: Barang; qty: number; dj: JenisDiskon; dn: number } => !!x.b);

  const hitung = hitungTotal(
    baris.map((x) => ({
      qty: Number.isFinite(x.qty) ? x.qty : 0,
      harga: x.b.harga,
      diskonJenis: x.dj,
      diskonNilai: x.dn,
    })),
    jenisDiskon,
    Number(nilaiDiskon) || 0,
    pakaiPpn ? TARIF_PPN : 0
  );
  const bayar = metode === "cash" ? Number(dibayar) || 0 : hitung.total;
  const kembali = bayar - hitung.total;

  const adaMasalah =
    baris.length === 0 ||
    baris.some((x) => !(x.qty > 0) || x.qty > x.b.stok) ||
    !hitung.diskonValid ||
    (metode === "cash" && bayar < hitung.total);

  function tambah(b: Barang) {
    setKeranjang((k) => ({ ...k, [b.id]: String((Number(k[b.id]) || 0) + 1) }));
  }

  function simpan() {
    setError(null);
    startTransition(async () => {
      const hasil = await simpanPenjualan({
        umkm_id: umkmId || null,
        baris: baris.map((x) => ({
          item_id: x.b.id,
          quantity: x.qty,
          discount_type: x.dj,
          discount_value: x.dj === "none" ? 0 : x.dn,
        })),
        discount_type: jenisDiskon,
        discount_value: Number(nilaiDiskon) || 0,
        pakai_ppn: pakaiPpn,
        payment_method: metode,
        paid_amount: bayar,
        note: catatan.trim() || undefined,
      });
      // Jika berhasil, server mengarahkan ke struk; hanya galat yang kembali.
      if (hasil?.error) setError(hasil.error);
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Kiri: pilih barang */}
      <section className="space-y-3">
        <input
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari barang..."
          className={kelasInput}
          aria-label="Cari barang"
        />
        {barang.length === 0 && (
          <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">
            Belum ada barang aktif. Tambahkan barang dan stok di menu Stok.
          </p>
        )}
        <div className="space-y-2">
          {hasilCari.map((b) => {
            const habis = b.stok <= 0;
            return (
              <button
                key={b.id}
                type="button"
                disabled={habis}
                onClick={() => tambah(b)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border bg-white p-3 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>
                  <span className="block font-medium">{b.name}</span>
                  <span className="text-xs text-slate-500">
                    Stok {formatAngka(b.stok)} {b.unit}
                  </span>
                </span>
                <span className="font-semibold">{habis ? "Habis" : formatRupiah(b.harga)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Kanan: keranjang dan pembayaran */}
      <section className="space-y-4 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Keranjang</h2>

        {baris.length === 0 && (
          <p className="text-sm text-slate-500">Pilih barang di sebelah untuk memulai.</p>
        )}

        <div className="space-y-2">
          {baris.map(({ b, qty, dj, dn }) => {
            const lebih = qty > b.stok;
            const hb = hitungBaris({ qty: Number.isFinite(qty) ? qty : 0, harga: b.harga, diskonJenis: dj, diskonNilai: dn });
            return (
              <div key={b.id} className="rounded-md border p-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{b.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setKeranjang((k) => {
                        const baru = { ...k };
                        delete baru[b.id];
                        return baru;
                      });
                      setDiskonBaris((d) => {
                        const baru = { ...d };
                        delete baru[b.id];
                        return baru;
                      });
                    }}
                    className="text-xs text-[#C8102E] hover:underline"
                  >
                    Hapus
                  </button>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={keranjang[b.id]}
                    onChange={(e) => setKeranjang((k) => ({ ...k, [b.id]: e.target.value }))}
                    className="w-24 rounded-md border border-slate-300 px-2 py-1"
                    aria-label={`Jumlah ${b.name}`}
                  />
                  <span className="text-slate-500">
                    {b.unit} × {formatRupiah(b.harga)}
                  </span>
                  <span className="ml-auto font-semibold">{formatRupiah(hb.bersih)}</span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs">
                  <select
                    value={dj}
                    onChange={(e) =>
                      setDiskonBaris((d) => ({
                        ...d,
                        [b.id]: { jenis: e.target.value as JenisDiskon, nilai: d[b.id]?.nilai ?? "" },
                      }))
                    }
                    className="rounded-md border border-slate-300 px-2 py-1"
                    aria-label={`Diskon ${b.name}`}
                  >
                    <option value="none">Tanpa diskon barang</option>
                    <option value="percent">Diskon %</option>
                    <option value="amount">Diskon Rp</option>
                  </select>
                  {dj !== "none" && (
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={diskonBaris[b.id]?.nilai ?? ""}
                      onChange={(e) =>
                        setDiskonBaris((d) => ({ ...d, [b.id]: { jenis: dj, nilai: e.target.value } }))
                      }
                      className="w-24 rounded-md border border-slate-300 px-2 py-1"
                      aria-label={`Nilai diskon ${b.name}`}
                    />
                  )}
                  {hb.diskon > 0 && <span className="text-slate-500">hemat {formatRupiah(hb.diskon)}</span>}
                </div>
                {lebih && (
                  <p className="mt-1 text-xs text-red-700">
                    Melebihi stok ({formatAngka(b.stok)} {b.unit}).
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-1">
          <label htmlFor="umkm" className="text-sm font-medium">Pelanggan (opsional)</label>
          <select id="umkm" value={umkmId} onChange={(e) => setUmkmId(e.target.value)} className={kelasInput}>
            <option value="">Umum / tanpa pelanggan</option>
            {umkm.map((u) => (
              <option key={u.id} value={u.id}>{u.nama}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="jd" className="text-sm font-medium">Diskon transaksi</label>
            <select
              id="jd"
              value={jenisDiskon}
              onChange={(e) => setJenisDiskon(e.target.value as JenisDiskon)}
              className={kelasInput}
            >
              <option value="none">Tanpa diskon</option>
              <option value="percent">Persen (%)</option>
              <option value="amount">Nominal (Rp)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="nd" className="text-sm font-medium">Nilai diskon</label>
            <input
              id="nd"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              disabled={jenisDiskon === "none"}
              value={nilaiDiskon}
              onChange={(e) => setNilaiDiskon(e.target.value)}
              className={`${kelasInput} disabled:bg-slate-100`}
            />
          </div>
        </div>
        {!hitung.diskonValid && (
          <p className="text-xs text-red-700">Diskon melebihi subtotal atau persen lebih dari 100.</p>
        )}

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={pakaiPpn} onChange={(e) => setPakaiPpn(e.target.checked)} />
          Kenakan PPN {TARIF_PPN}% (harga barang belum termasuk PPN)
        </label>

        <div className="space-y-1">
          <label htmlFor="metode" className="text-sm font-medium">Pembayaran</label>
          <select
            id="metode"
            value={metode}
            onChange={(e) => setMetode(e.target.value as MetodeBayar)}
            className={kelasInput}
          >
            <option value="cash">Tunai</option>
            <option value="transfer">Transfer</option>
            <option value="qris">QRIS</option>
          </select>
        </div>

        {metode === "cash" && (
          <div className="space-y-1">
            <label htmlFor="bayar" className="text-sm font-medium">Uang diterima (Rp)</label>
            <div className="flex gap-2">
              <input
                id="bayar"
                type="number"
                min="0"
                inputMode="numeric"
                value={dibayar}
                onChange={(e) => setDibayar(e.target.value)}
                className={kelasInput}
              />
              <button
                type="button"
                onClick={() => setDibayar(String(hitung.total))}
                className="shrink-0 rounded-md border px-3 text-sm font-medium hover:bg-slate-50"
              >
                Uang pas
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="cat" className="text-sm font-medium">Catatan (opsional)</label>
          <input id="cat" maxLength={200} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={kelasInput} />
        </div>

        <dl className="space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatRupiah(hitung.subtotal)}</dd></div>
          {hitung.diskon > 0 && (
            <div className="flex justify-between"><dt>Diskon</dt><dd>− {formatRupiah(hitung.diskon)}</dd></div>
          )}
          {pakaiPpn && (
            <div className="flex justify-between"><dt>PPN {TARIF_PPN}%</dt><dd>{formatRupiah(hitung.pajak)}</dd></div>
          )}
          <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{formatRupiah(hitung.total)}</dd></div>
          {metode === "cash" && (
            <div className="flex justify-between">
              <dt>Kembalian</dt>
              <dd className={kembali < 0 ? "text-red-700" : ""}>
                {kembali < 0 ? `Kurang ${formatRupiah(-kembali)}` : formatRupiah(kembali)}
              </dd>
            </div>
          )}
        </dl>

        {error && (
          <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <button
          type="button"
          onClick={simpan}
          disabled={pending || adaMasalah}
          className="w-full rounded-md bg-[#C8102E] px-4 py-3 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-50"
        >
          {pending ? "Menyimpan..." : "Simpan transaksi"}
        </button>
      </section>
    </div>
  );
}
