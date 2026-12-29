"use client";

import { useActionState } from "react";
import { simpanSurat } from "./actions";
import type { AksiState } from "@/lib/aksi";

export type AwalSurat = {
  letter_number: string; attachment: string; subject: string; recipient: string; place: string;
  letter_date: string; body: string; signer_name: string; signer_title: string; cc: string;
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

export function FormSurat({ id, awal }: { id: string | null; awal: AwalSurat }) {
  const [state, aksi, pending] = useActionState(simpanSurat.bind(null, id), {} as AksiState);
  return (
    <form action={aksi} className="space-y-4">
      {state.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>}
      <section className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Kepala surat</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Lbl untuk="letter_number" teks="Nomor surat">
            <input id="letter_number" name="letter_number" defaultValue={awal.letter_number} maxLength={80} placeholder="Kosongkan untuk nomor otomatis" className={kelas} />
          </Lbl>
          <Lbl untuk="attachment" teks="Lampiran (opsional)">
            <input id="attachment" name="attachment" defaultValue={awal.attachment} maxLength={60} placeholder="mis. 1 berkas" className={kelas} />
          </Lbl>
          <Lbl untuk="place" teks="Tempat surat">
            <input id="place" name="place" defaultValue={awal.place} maxLength={60} placeholder="mis. Gresik" className={kelas} />
          </Lbl>
          <Lbl untuk="letter_date" teks="Tanggal surat">
            <input id="letter_date" name="letter_date" type="date" required defaultValue={awal.letter_date} className={kelas} />
          </Lbl>
        </div>
        <Lbl untuk="subject" teks="Perihal">
          <input id="subject" name="subject" required minLength={3} maxLength={200} defaultValue={awal.subject} className={kelas} />
        </Lbl>
        <Lbl untuk="recipient" teks="Kepada (Yth.)">
          <textarea id="recipient" name="recipient" required rows={3} maxLength={300} defaultValue={awal.recipient}
            placeholder={"Yth. Bapak Kepala Desa ...\ndi tempat"} className={kelas} />
        </Lbl>
      </section>

      <section className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Isi surat</h2>
        <textarea name="body" required rows={12} maxLength={20000} defaultValue={awal.body} aria-label="Isi surat"
          placeholder={"Dengan hormat,\n\n..."} className={kelas} />
        <p className="text-xs text-slate-500">Tulis bebas. Baris kosong menjadi pemisah paragraf.</p>
      </section>

      <section className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Penandatangan</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Lbl untuk="signer_title" teks="Jabatan"><input id="signer_title" name="signer_title" defaultValue={awal.signer_title} maxLength={100} className={kelas} /></Lbl>
          <Lbl untuk="signer_name" teks="Nama"><input id="signer_name" name="signer_name" defaultValue={awal.signer_name} maxLength={100} className={kelas} /></Lbl>
        </div>
        <Lbl untuk="cc" teks="Tembusan (opsional)">
          <textarea id="cc" name="cc" rows={2} maxLength={300} defaultValue={awal.cc} placeholder={"1. ...\n2. Arsip"} className={kelas} />
        </Lbl>
      </section>

      <div className="flex justify-end">
        <button type="submit" disabled={pending} className="rounded-md bg-[#C8102E] px-5 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60">
          {pending ? "Menyimpan..." : "Simpan dan lihat pratinjau"}
        </button>
      </div>
    </form>
  );
}
