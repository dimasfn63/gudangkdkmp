"use client";

import { useActionState, useState } from "react";
import type { KasirState } from "../../kasir/actions";

const awal: KasirState = {};

export function BatalRetur({
  aksi,
  nomor,
}: {
  aksi: (prev: KasirState, fd: FormData) => Promise<KasirState>;
  nomor: string;
}) {
  const [buka, setBuka] = useState(false);
  const [state, formAction, pending] = useActionState(aksi, awal);

  if (!buka) {
    return (
      <button type="button" onClick={() => setBuka(true)} className="text-xs text-[#C8102E] hover:underline print:hidden">
        Batalkan retur {nomor}
      </button>
    );
  }

  return (
    <form action={formAction} className="space-y-2 rounded-md border p-2 print:hidden">
      <p className="text-xs text-slate-600">
        Pembatalan dipakai untuk koreksi salah input: stok kembali berkurang dan uang kembali tidak dihitung lagi.
      </p>
      {state.error && <p role="alert" className="rounded bg-red-50 p-2 text-xs text-red-700">{state.error}</p>}
      <input
        name="reason" required minLength={3} maxLength={200} placeholder="Alasan pembatalan retur"
        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
      />
      <div className="flex gap-2">
        <button
          type="submit" disabled={pending}
          onClick={(e) => {
            if (!window.confirm(`Batalkan retur ${nomor}?`)) e.preventDefault();
          }}
          className="rounded-md bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
        >
          {pending ? "Memproses..." : "Batalkan retur"}
        </button>
        <button type="button" onClick={() => setBuka(false)} className="rounded-md border px-3 py-1.5 text-xs">
          Tutup
        </button>
      </div>
    </form>
  );
}
