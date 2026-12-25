"use client";

import { useActionState, useEffect, useRef } from "react";
import { tambahPemasok, ubahStatusPemasok, type PemasokState } from "./actions";

const awal: PemasokState = {};
const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function FormPemasok() {
  const [state, formAction, pending] = useActionState(tambahPemasok, awal);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.sukses) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Tambah pemasok</h2>
      {state.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>}
      {state.sukses && <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{state.sukses}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="name" className="text-sm font-medium">Nama pemasok</label>
          <input id="name" name="name" required className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="phone" className="text-sm font-medium">Telepon (opsional)</label>
          <input id="phone" name="phone" maxLength={20} className={kelasInput} />
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor="address" className="text-sm font-medium">Alamat (opsional)</label>
        <input id="address" name="address" maxLength={200} className={kelasInput} />
      </div>
      <div className="space-y-1">
        <label htmlFor="notes" className="text-sm font-medium">Catatan (opsional)</label>
        <input id="notes" name="notes" maxLength={500} className={kelasInput} />
      </div>
      <button type="submit" disabled={pending}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60">
        {pending ? "Menyimpan..." : "Simpan pemasok"}
      </button>
    </form>
  );
}

export function TombolStatusPemasok({ id, status }: { id: string; status: "active" | "inactive" }) {
  const baru = status === "active" ? "inactive" : "active";
  const [state, aksi, pending] = useActionState(ubahStatusPemasok.bind(null, id, baru), awal);
  return (
    <form action={aksi}>
      <button type="submit" disabled={pending}
        className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60">
        {status === "active" ? "Nonaktifkan" : "Aktifkan"}
      </button>
      {state.error && <p className="text-xs text-red-700">{state.error}</p>}
    </form>
  );
}
