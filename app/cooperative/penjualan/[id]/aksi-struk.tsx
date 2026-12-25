"use client";

import { useActionState, useState } from "react";
import { nomorWa } from "@/lib/kasir";
import type { KasirState } from "../../kasir/actions";

const awal: KasirState = {};

export function AksiStruk({
  batal,
  bisaBatal,
  teksStruk,
  telepon,
}: {
  batal: (prev: KasirState, fd: FormData) => Promise<KasirState>;
  bisaBatal: boolean;
  teksStruk: string;
  telepon: string;
}) {
  const [state, formAction, pending] = useActionState(batal, awal);
  const [wa, setWa] = useState(telepon);

  const nomor = nomorWa(wa);
  const href = `https://wa.me/${nomor}?text=${encodeURIComponent(teksStruk)}`;

  return (
    <div className="space-y-4 print:hidden">
      <button
        type="button"
        onClick={() => window.print()}
        className="w-full rounded-md border px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
      >
        Cetak struk
      </button>

      <div className="space-y-2 rounded-lg border bg-white p-4">
        <label htmlFor="wa" className="text-sm font-medium">Kirim struk lewat WhatsApp</label>
        <input
          id="wa" value={wa} onChange={(e) => setWa(e.target.value)} inputMode="tel"
          placeholder="Nomor, mis. 081234567890"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <a
          href={nomor.length >= 9 ? href : undefined}
          target="_blank" rel="noopener noreferrer"
          aria-disabled={nomor.length < 9}
          className={`block rounded-md px-4 py-2.5 text-center text-sm font-semibold text-white ${
            nomor.length >= 9 ? "bg-green-600 hover:bg-green-700" : "pointer-events-none bg-slate-300"
          }`}
        >
          Buka WhatsApp
        </a>
        <p className="text-xs text-slate-500">Pesan sudah terisi; Anda tinggal menekan kirim di WhatsApp.</p>
      </div>

      {bisaBatal && (
        <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
          <h2 className="font-semibold">Batalkan seluruh transaksi</h2>
          <p className="text-xs text-slate-500">
            Stok barang akan dikembalikan. Untuk mengembalikan sebagian barang, pakai Retur di bawah.
          </p>
          {state.error && (
            <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
          )}
          <input
            name="reason" required minLength={3} maxLength={200} placeholder="Alasan pembatalan"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E]"
          />
          <button
            type="submit" disabled={pending}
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
