"use client";

import { useActionState, useState } from "react";
import type { AksiState } from "@/lib/aksi";
import { kelasInput, kelasTombol } from "@/lib/kelas";
import { formatRupiah } from "@/lib/format";

const awal: AksiState = {};

function Pesan({ s }: { s: AksiState }) {
  return (
    <>
      {s.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{s.error}</div>}
      {s.sukses && <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{s.sukses}</div>}
    </>
  );
}

export function FormPinjamanBaru({
  aksi,
  anggota,
  awalAnggota,
  hariIni,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
  anggota: { id: string; label: string }[];
  awalAnggota?: string;
  hariIni: string;
}) {
  const [s, formAction, pending] = useActionState(aksi, awal);
  const [pokok, setPokok] = useState("");
  const [jasa, setJasa] = useState("1");
  const [tenor, setTenor] = useState("6");

  const p = Number(pokok.replace(/[.\s]/g, "")) || 0;
  const j = Number(jasa.replace(",", ".")) || 0;
  const t = Number(tenor) || 0;
  const bunga = Math.round((p * j * t) / 100);
  const total = p + bunga;
  const angsuran = t > 0 ? Math.floor(total / t) : 0;

  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <Pesan s={s} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="member_id" className="text-sm font-medium">Anggota</label>
          <select id="member_id" name="member_id" required defaultValue={awalAnggota ?? ""} className={kelasInput}>
            <option value="" disabled>Pilih anggota</option>
            {anggota.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="principal" className="text-sm font-medium">Jumlah pinjaman (Rp)</label>
          <input id="principal" name="principal" type="number" min="1" inputMode="numeric" required
            value={pokok} onChange={(e) => setPokok(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="rate_percent" className="text-sm font-medium">Jasa flat per bulan (%)</label>
          <input id="rate_percent" name="rate_percent" type="number" min="0" max="10" step="0.01" inputMode="decimal" required
            value={jasa} onChange={(e) => setJasa(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="tenor_months" className="text-sm font-medium">Tenor (bulan)</label>
          <input id="tenor_months" name="tenor_months" type="number" min="1" max="60" required
            value={tenor} onChange={(e) => setTenor(e.target.value)} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="start_date" className="text-sm font-medium">Tanggal pencairan</label>
          <input id="start_date" name="start_date" type="date" required defaultValue={hariIni} className={kelasInput} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="note" className="text-sm font-medium">Keperluan / catatan (opsional)</label>
          <input id="note" name="note" maxLength={200} className={kelasInput} />
        </div>
      </div>
      <div className="rounded-md bg-slate-50 p-3 text-sm">
        <p>Jasa total: <b>{formatRupiah(bunga)}</b> · Total dibayar: <b>{formatRupiah(total)}</b></p>
        <p>Angsuran sekitar <b>{formatRupiah(angsuran)}</b> per bulan (angsuran terakhir menyesuaikan pembulatan).</p>
        <p className="text-xs text-slate-500">Jasa flat: dihitung dari pokok awal, tidak menurun. Pencairan tidak memengaruhi laci kasir.</p>
      </div>
      <button type="submit" disabled={pending} className={kelasTombol}>{pending ? "Menyimpan..." : "Cairkan pinjaman"}</button>
    </form>
  );
}

export function FormBayar({
  aksi,
  hariIni,
  sisa,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
  hariIni: string;
  sisa: number;
}) {
  const [s, formAction, pending] = useActionState(aksi, awal);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Catat pembayaran angsuran</h2>
      <Pesan s={s} />
      <div className="grid gap-3 sm:grid-cols-3">
        <input name="amount" type="number" min="1" max={sisa} inputMode="numeric" required
          placeholder="Jumlah (Rp)" aria-label="Jumlah bayar" className={kelasInput} />
        <input name="paid_at" type="date" max={hariIni} defaultValue={hariIni} required aria-label="Tanggal bayar" className={kelasInput} />
        <input name="note" maxLength={200} placeholder="Catatan (opsional)" aria-label="Catatan" className={kelasInput} />
      </div>
      <p className="text-xs text-slate-500">Sisa yang harus dibayar {formatRupiah(sisa)}. Pembayaran tidak boleh melebihi sisa.</p>
      <button type="submit" disabled={pending} className={kelasTombol}>{pending ? "Menyimpan..." : "Catat pembayaran"}</button>
    </form>
  );
}
