"use client";

import { useActionState, useMemo, useState } from "react";
import { simpanStb } from "./actions";
import { KERTAS, barisOtomatis, type Kertas } from "@/lib/dokumen";
import type { AksiState } from "@/lib/aksi";

type Baris = { item_name: string; spec: string; qty: string; unit: string; condition: string; remarks: string };
const barisBaru = (): Baris => ({ item_name: "", spec: "", qty: "", unit: "", condition: "Baik", remarks: "" });

export type AwalStb = {
  do_number: string; po_number: string; note_date: string; note_time: string;
  sender_name: string; sender_address: string; receiver_name: string;
  paper: Kertas; copies: number; table_rows: string; items: Baris[];
};

const kelas = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

function Lbl({ untuk, teks, children }: { untuk: string; teks: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={untuk} className="text-sm font-medium">{teks}</label>
      {children}
    </div>
  );
}

export function FormStb({ id, awal }: { id: string | null; awal: AwalStb }) {
  const [state, aksi, pending] = useActionState(simpanStb.bind(null, id), {} as AksiState);
  const [baris, setBaris] = useState<Baris[]>(awal.items.length ? awal.items : [barisBaru()]);
  const [kertas, setKertas] = useState<Kertas>(awal.paper);
  const [salinan, setSalinan] = useState(awal.copies);
  const otomatis = useMemo(() => barisOtomatis(kertas, salinan), [kertas, salinan]);

  const ubah = (i: number, k: keyof Baris, v: string) => setBaris((b) => b.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  return (
    <form action={aksi} className="space-y-4">
      {state.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>}
      <input type="hidden" name="items" value={JSON.stringify(baris)} />

      <section className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Informasi header</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Lbl untuk="do_number" teks="No DO"><input id="do_number" name="do_number" defaultValue={awal.do_number} maxLength={60} className={kelas} /></Lbl>
          <Lbl untuk="po_number" teks="No PO"><input id="po_number" name="po_number" defaultValue={awal.po_number} maxLength={60} className={kelas} /></Lbl>
          <Lbl untuk="note_date" teks="Tanggal"><input id="note_date" name="note_date" type="date" required defaultValue={awal.note_date} className={kelas} /></Lbl>
          <Lbl untuk="note_time" teks="Jam"><input id="note_time" name="note_time" type="time" defaultValue={awal.note_time} className={kelas} /></Lbl>
          <Lbl untuk="sender_name" teks="Pengirim barang"><input id="sender_name" name="sender_name" defaultValue={awal.sender_name} maxLength={120} className={kelas} /></Lbl>
          <Lbl untuk="sender_address" teks="Alamat pengirim"><input id="sender_address" name="sender_address" defaultValue={awal.sender_address} maxLength={200} className={kelas} /></Lbl>
        </div>
        <Lbl untuk="receiver_name" teks="Penerima barang">
          <input id="receiver_name" name="receiver_name" required defaultValue={awal.receiver_name} maxLength={120} className={kelas} />
        </Lbl>
      </section>

      <section className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Ukuran kertas dan tata letak</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Lbl untuk="paper" teks="Ukuran kertas (potret)">
            <select id="paper" name="paper" value={kertas} onChange={(e) => setKertas(e.target.value as Kertas)} className={kelas}>
              {(Object.keys(KERTAS) as Kertas[]).map((k) => <option key={k} value={k}>{KERTAS[k].nama}</option>)}
            </select>
          </Lbl>
          <Lbl untuk="copies" teks="Salinan per lembar">
            <select id="copies" name="copies" value={kertas === "A5" ? 1 : salinan} disabled={kertas === "A5"} onChange={(e) => setSalinan(Number(e.target.value))} className={kelas}>
              <option value={2}>2 salinan (arsip dan pengirim)</option>
              <option value={1}>1 salinan</option>
            </select>
            {kertas === "A5" && <input type="hidden" name="copies" value="1" />}
          </Lbl>
          <Lbl untuk="table_rows" teks="Jumlah baris tabel (kosong = otomatis)">
            <input id="table_rows" name="table_rows" type="number" min={3} max={30} defaultValue={awal.table_rows} placeholder={`otomatis: ${otomatis}`} className={kelas} />
          </Lbl>
        </div>
        <p className="text-xs text-slate-500">Dengan pengaturan ini tabel memuat {otomatis} baris per salinan. Bila barang lebih banyak, kertas memanjang otomatis.</p>
      </section>

      <section className="space-y-3 rounded-lg border bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Daftar barang ({baris.length} baris)</h2>
          <button type="button" onClick={() => setBaris((b) => (b.length >= 100 ? b : [...b, barisBaru()]))}
            className="rounded-md bg-[#C8102E] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#8F001B]">+ Baris</button>
        </div>
        {baris.map((b, i) => (
          <div key={i} className="space-y-2 rounded-md border bg-slate-50 p-3">
            <div className="flex items-center justify-between text-sm">
              <b>No {i + 1}</b>
              {baris.length > 1 && (
                <button type="button" onClick={() => setBaris((x) => x.filter((_, j) => j !== i))} className="text-xs text-[#C8102E] hover:underline">Hapus</button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Lbl untuk={`n${i}`} teks="Nama barang"><input id={`n${i}`} value={b.item_name} onChange={(e) => ubah(i, "item_name", e.target.value)} maxLength={150} className={kelas} /></Lbl>
              <Lbl untuk={`s${i}`} teks="Spesifikasi"><input id={`s${i}`} value={b.spec} onChange={(e) => ubah(i, "spec", e.target.value)} maxLength={150} className={kelas} /></Lbl>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Lbl untuk={`q${i}`} teks="Jumlah"><input id={`q${i}`} inputMode="decimal" value={b.qty} onChange={(e) => ubah(i, "qty", e.target.value)} className={kelas} /></Lbl>
              <Lbl untuk={`u${i}`} teks="Satuan"><input id={`u${i}`} value={b.unit} onChange={(e) => ubah(i, "unit", e.target.value)} maxLength={30} className={kelas} /></Lbl>
              <Lbl untuk={`c${i}`} teks="Kondisi"><input id={`c${i}`} value={b.condition} onChange={(e) => ubah(i, "condition", e.target.value)} maxLength={40} className={kelas} /></Lbl>
            </div>
            <Lbl untuk={`r${i}`} teks="Keterangan (opsional)"><input id={`r${i}`} value={b.remarks} onChange={(e) => ubah(i, "remarks", e.target.value)} maxLength={200} className={kelas} /></Lbl>
          </div>
        ))}
      </section>

      <div className="flex justify-end gap-2">
        <button type="submit" disabled={pending} className="rounded-md bg-[#C8102E] px-5 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60">
          {pending ? "Menyimpan..." : "Simpan dan lihat pratinjau"}
        </button>
      </div>
    </form>
  );
}
