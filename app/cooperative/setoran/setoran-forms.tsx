"use client";

import { useActionState } from "react";
import type { AksiState } from "@/lib/aksi";
import { kelasInput, kelasTombol } from "@/lib/kelas";

export function FormSetoran({
  aksi,
  hariIni,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
  hariIni: string;
}) {
  const [s, formAction, pending] = useActionState(aksi, {} as AksiState);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Catat setoran ke Agrinas</h2>
      {s.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{s.error}</div>}
      {s.sukses && <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{s.sukses}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="amount" className="text-sm font-medium">Jumlah (Rp)</label>
          <input id="amount" name="amount" type="number" min="1" inputMode="numeric" required className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="remitted_at" className="text-sm font-medium">Tanggal setor</label>
          <input id="remitted_at" name="remitted_at" type="date" max={hariIni} defaultValue={hariIni} required className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="method" className="text-sm font-medium">Cara</label>
          <select id="method" name="method" defaultValue="transfer" className={kelasInput}>
            <option value="transfer">Transfer bank</option>
            <option value="tunai">Tunai</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="reference" className="text-sm font-medium">No. bukti / referensi (opsional)</label>
          <input id="reference" name="reference" maxLength={60} className={kelasInput} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="note" className="text-sm font-medium">Catatan (opsional)</label>
          <input id="note" name="note" maxLength={200} placeholder="Mis. setoran penjualan minggu ke-2" className={kelasInput} />
        </div>
      </div>
      <button type="submit" disabled={pending} className={kelasTombol}>{pending ? "Menyimpan..." : "Catat setoran"}</button>
    </form>
  );
}

export function TombolKonfirmasi({
  aksi,
}: {
  aksi: (p: AksiState, fd: FormData) => Promise<AksiState>;
}) {
  const [s, formAction, pending] = useActionState(aksi, {} as AksiState);
  return (
    <form action={formAction} className="inline">
      {s.error && <span role="alert" className="mr-2 text-xs text-red-700">{s.error}</span>}
      <button type="submit" disabled={pending}
        className="text-xs font-semibold text-green-700 hover:underline disabled:opacity-60">
        {pending ? "Memproses..." : "Tandai sudah dikonfirmasi Agrinas"}
      </button>
    </form>
  );
}
