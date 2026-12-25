"use client";

import { useActionState } from "react";
import type { PenerimaanState } from "../actions";

export function BatalPenerimaan({
  batal,
}: { batal: (prev: PenerimaanState, fd: FormData) => Promise<PenerimaanState> }) {
  const [state, formAction, pending] = useActionState(batal, {} as PenerimaanState);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Batalkan penerimaan</h2>
      <p className="text-xs text-slate-500">
        Stok dikurangi kembali sebanyak yang diterima. Jika barangnya sudah terjual sehingga stok tidak cukup,
        pembatalan ditolak.
      </p>
      {state.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>}
      <input name="reason" required minLength={3} maxLength={200} placeholder="Alasan pembatalan"
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
      <button type="submit" disabled={pending}
        onClick={(e) => { if (!window.confirm("Yakin batalkan penerimaan ini?")) e.preventDefault(); }}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60">
        {pending ? "Memproses..." : "Batalkan penerimaan"}
      </button>
    </form>
  );
}
