"use client";

import { useActionState } from "react";
import type { KasirState } from "../../kasir/actions";

const awal: KasirState = {};

export function AksiStruk({
  batal,
  bisaBatal,
}: {
  batal: (prev: KasirState, fd: FormData) => Promise<KasirState>;
  bisaBatal: boolean;
}) {
  const [state, formAction, pending] = useActionState(batal, awal);

  return (
    <div className="space-y-4 print:hidden">
      <button
        type="button"
        onClick={() => window.print()}
        className="w-full rounded-md border px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
      >
        Cetak struk
      </button>

      {bisaBatal && (
        <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
          <h2 className="font-semibold">Batalkan transaksi</h2>
          <p className="text-xs text-slate-500">
            Stok barang akan dikembalikan. Transaksi tetap tercatat dengan status dibatalkan.
          </p>
          {state.error && (
            <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
          )}
          <input
            name="reason"
            required
            minLength={3}
            maxLength={200}
            placeholder="Alasan pembatalan"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E]"
          />
          <button
            type="submit"
            disabled={pending}
            onClick={(e) => {
              if (!window.confirm("Yakin batalkan transaksi ini?")) e.preventDefault();
            }}
            className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
          >
            {pending ? "Memproses..." : "Batalkan transaksi"}
          </button>
        </form>
      )}
    </div>
  );
}
