"use client";

import { useActionState, useState } from "react";
import type { AksiState } from "@/lib/aksi";
import { kelasInput, kelasTombol } from "@/lib/kelas";

type Bagian = { k: string; t: string; awal: number };

export function FormShu({
  aksi,
  bagian,
  tahunAwal,
  tahunMaks,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
  bagian: Bagian[];
  tahunAwal: number;
  tahunMaks: number;
}) {
  const [s, formAction, pending] = useActionState(aksi, {} as AksiState);
  const [nilai, setNilai] = useState<Record<string, string>>(
    Object.fromEntries(bagian.map((b) => [b.k, String(b.awal)]))
  );
  const jumlah = bagian.reduce((a, b) => a + (Number(nilai[b.k].replace(",", ".")) || 0), 0);
  const pas = Math.abs(jumlah - 100) <= 0.005;

  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Hitung SHU</h2>
      {s.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{s.error}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="year" className="text-sm font-medium">Tahun buku</label>
          <input id="year" name="year" type="number" min="2000" max={tahunMaks} defaultValue={tahunAwal} required className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="total_shu" className="text-sm font-medium">Total SHU (Rp)</label>
          <input id="total_shu" name="total_shu" type="number" min="1" inputMode="numeric" required className={kelasInput} />
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Total SHU diisi dari laporan keuangan koperasi (hasil bersih setelah biaya). Aplikasi ini belum menghitung laba bersih otomatis.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {bagian.map((b) => (
          <div key={b.k} className="space-y-1">
            <label htmlFor={`pct_${b.k}`} className="text-sm font-medium">{b.t} (%)</label>
            <input id={`pct_${b.k}`} name={`pct_${b.k}`} type="number" min="0" max="100" step="0.01" inputMode="decimal" required
              value={nilai[b.k]} onChange={(e) => setNilai((v) => ({ ...v, [b.k]: e.target.value }))} className={kelasInput} />
          </div>
        ))}
      </div>
      <p className={`text-sm font-semibold ${pas ? "text-green-700" : "text-[#C8102E]"}`}>
        Jumlah persentase: {Math.round(jumlah * 100) / 100}% {pas ? "" : "(harus 100%)"}
      </p>
      <div className="space-y-1">
        <label htmlFor="note" className="text-sm font-medium">Catatan (opsional)</label>
        <input id="note" name="note" maxLength={200} placeholder="Mis. hasil RAT tanggal ..." className={kelasInput} />
      </div>
      <button type="submit" disabled={pending || !pas} className={kelasTombol}>{pending ? "Menghitung..." : "Hitung dan simpan"}</button>
      <p className="text-xs text-slate-500">Hasil bisa dibatalkan lalu dihitung ulang bila ada koreksi.</p>
    </form>
  );
}
