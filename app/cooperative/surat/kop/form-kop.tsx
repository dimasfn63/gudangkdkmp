"use client";

import { useActionState } from "react";
import { simpanKop } from "../actions";
import { UnggahLogo } from "@/components/dokumen/unggah-logo";
import type { AksiState } from "@/lib/aksi";
import type { Kop } from "@/lib/dokumen";

const kelas = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";
function Lbl({ untuk, teks, children }: { untuk: string; teks: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={untuk} className="text-sm font-medium">{teks}</label>
      {children}
    </div>
  );
}

export function FormKop({ kop }: { kop: Kop }) {
  const [state, aksi, pending] = useActionState(simpanKop, {} as AksiState);
  return (
    <form action={aksi} className="space-y-4 rounded-lg border bg-white p-4">
      {state.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>}
      {state.sukses && <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{state.sukses}</div>}
      <div className="space-y-1">
        <p className="text-sm font-medium">Logo</p>
        <UnggahLogo awal={kop.logo_data} />
      </div>
      <Lbl untuk="org_name" teks="Nama koperasi di kop"><input id="org_name" name="org_name" required minLength={2} maxLength={120} defaultValue={kop.org_name} className={kelas} /></Lbl>
      <Lbl untuk="address" teks="Alamat"><textarea id="address" name="address" rows={2} maxLength={300} defaultValue={kop.address ?? ""} className={kelas} /></Lbl>
      <Lbl untuk="contact" teks="Telepon / email"><input id="contact" name="contact" maxLength={200} defaultValue={kop.contact ?? ""} className={kelas} /></Lbl>
      <div className="grid gap-3 sm:grid-cols-2">
        <Lbl untuk="city" teks="Kota tempat surat"><input id="city" name="city" maxLength={60} defaultValue={kop.city ?? ""} placeholder="mis. Gresik" className={kelas} /></Lbl>
        <Lbl untuk="number_suffix" teks="Kode nomor surat otomatis">
          <input id="number_suffix" name="number_suffix" maxLength={30} pattern="[A-Za-z0-9._-]{1,30}" defaultValue={kop.number_suffix} className={kelas} />
        </Lbl>
        <Lbl untuk="signer_title" teks="Jabatan penandatangan"><input id="signer_title" name="signer_title" maxLength={100} defaultValue={kop.signer_title ?? ""} placeholder="mis. Ketua" className={kelas} /></Lbl>
        <Lbl untuk="signer_name" teks="Nama penandatangan"><input id="signer_name" name="signer_name" maxLength={100} defaultValue={kop.signer_name ?? ""} className={kelas} /></Lbl>
      </div>
      <p className="text-xs text-slate-500">Nomor otomatis berbentuk 001/KODE/XII/2026. Kota dan penandatangan menjadi isian awal di surat baru.</p>
      <button type="submit" disabled={pending} className="rounded-md bg-[#C8102E] px-5 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60">
        {pending ? "Menyimpan..." : "Simpan kop surat"}
      </button>
    </form>
  );
}
