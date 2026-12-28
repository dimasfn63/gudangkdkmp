"use client";

import { useActionState } from "react";
import type { AksiState } from "@/lib/aksi";
import { kelasInput, kelasTombol } from "@/lib/kelas";

const awal: AksiState = {};

function Pesan({ s }: { s: AksiState }) {
  return (
    <>
      {s.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{s.error}</div>}
      {s.sukses && <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{s.sukses}</div>}
    </>
  );
}

export function FormAnggotaBaru({
  aksi,
  hariIni,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
  hariIni: string;
}) {
  const [s, formAction, pending] = useActionState(aksi, awal);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Tambah anggota</h2>
      <Pesan s={s} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="name" className="text-sm font-medium">Nama lengkap</label>
          <input id="name" name="name" required minLength={2} maxLength={120} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="phone" className="text-sm font-medium">Telepon (opsional)</label>
          <input id="phone" name="phone" maxLength={20} inputMode="tel" className={kelasInput} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="address" className="text-sm font-medium">Alamat (opsional)</label>
          <input id="address" name="address" maxLength={200} className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="joined_at" className="text-sm font-medium">Tanggal bergabung</label>
          <input id="joined_at" name="joined_at" type="date" max={hariIni} defaultValue={hariIni} required className={kelasInput} />
        </div>
      </div>
      <p className="text-xs text-slate-500">NIK dan data KTP tidak dicatat di aplikasi ini.</p>
      <button type="submit" disabled={pending} className={kelasTombol}>
        {pending ? "Menyimpan..." : "Tambah anggota"}
      </button>
    </form>
  );
}

export function FormUbahAnggota({
  aksi,
  awalData,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
  awalData: { name: string; phone: string | null; address: string | null; status: string };
}) {
  const [s, formAction, pending] = useActionState(aksi, awal);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Data anggota</h2>
      <Pesan s={s} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="name" required minLength={2} maxLength={120} defaultValue={awalData.name} aria-label="Nama" className={kelasInput} />
        <input name="phone" maxLength={20} defaultValue={awalData.phone ?? ""} placeholder="Telepon" aria-label="Telepon" className={kelasInput} />
        <input name="address" maxLength={200} defaultValue={awalData.address ?? ""} placeholder="Alamat" aria-label="Alamat" className={`${kelasInput} sm:col-span-2`} />
        <select name="status" defaultValue={awalData.status} aria-label="Status" className={kelasInput}>
          <option value="active">Aktif</option>
          <option value="inactive">Nonaktif</option>
        </select>
      </div>
      <button type="submit" disabled={pending} className={kelasTombol}>
        {pending ? "Menyimpan..." : "Simpan"}
      </button>
    </form>
  );
}

export function FormSimpanan({
  aksi,
  hariIni,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
  hariIni: string;
}) {
  const [s, formAction, pending] = useActionState(aksi, awal);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Catat simpanan</h2>
      <Pesan s={s} />
      <div className="grid gap-3 sm:grid-cols-2">
        <select name="kind" defaultValue="wajib" aria-label="Jenis simpanan" className={kelasInput}>
          <option value="pokok">Simpanan pokok</option>
          <option value="wajib">Simpanan wajib</option>
          <option value="sukarela">Simpanan sukarela</option>
        </select>
        <select name="direction" defaultValue="setor" aria-label="Setor atau tarik" className={kelasInput}>
          <option value="setor">Setor</option>
          <option value="tarik">Tarik (hanya sukarela)</option>
        </select>
        <input name="amount" type="number" min="1" inputMode="numeric" required placeholder="Jumlah (Rp)" aria-label="Jumlah" className={kelasInput} />
        <input name="tx_date" type="date" max={hariIni} defaultValue={hariIni} required aria-label="Tanggal" className={kelasInput} />
        <input name="note" maxLength={200} placeholder="Catatan (opsional)" aria-label="Catatan" className={`${kelasInput} sm:col-span-2`} />
      </div>
      <button type="submit" disabled={pending} className={kelasTombol}>
        {pending ? "Menyimpan..." : "Catat"}
      </button>
    </form>
  );
}
