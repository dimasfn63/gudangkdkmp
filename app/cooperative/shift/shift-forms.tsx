"use client";

import { useActionState } from "react";
import { bukaShift, catatKas, tutupShift, type ShiftState } from "./actions";

const awal: ShiftState = {};
const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function BukaShiftForm() {
  const [state, formAction, pending] = useActionState(bukaShift, awal);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Buka shift</h2>
      <p className="text-sm text-slate-600">
        Hitung uang tunai di laci, lalu isi sebagai modal awal. Transaksi baru bisa dibuat setelah shift dibuka.
      </p>
      {state.error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
      )}
      <div className="space-y-1">
        <label htmlFor="opening_cash" className="text-sm font-medium">Modal laci (Rp)</label>
        <input
          id="opening_cash" name="opening_cash" type="number" min="0" inputMode="numeric"
          defaultValue="0" required className={kelasInput}
        />
      </div>
      <button
        type="submit" disabled={pending}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
      >
        {pending ? "Membuka..." : "Buka shift"}
      </button>
    </form>
  );
}

export function KasShiftForm({ shiftId }: { shiftId: string }) {
  const [state, formAction, pending] = useActionState(catatKas.bind(null, shiftId), awal);
  return (
    <form action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Kas masuk / keluar</h2>
      <p className="text-sm text-slate-600">
        Catat uang yang masuk atau keluar dari laci di luar penjualan, misalnya beli plastik atau tambah uang receh.
      </p>
      {state.error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
      )}
      {state.sukses && (
        <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{state.sukses}</div>
      )}
      <div className="grid gap-3 sm:grid-cols-[9rem_1fr_9rem]">
        <select name="kind" defaultValue="out" aria-label="Jenis kas" className={kelasInput}>
          <option value="out">Kas keluar</option>
          <option value="in">Kas masuk</option>
        </select>
        <input name="reason" required minLength={3} maxLength={100} placeholder="Keterangan, mis. beli plastik" aria-label="Keterangan" className={kelasInput} />
        <input name="amount" type="number" min="1" inputMode="numeric" required placeholder="Jumlah (Rp)" aria-label="Jumlah" className={kelasInput} />
      </div>
      <button
        type="submit" disabled={pending}
        className="w-full rounded-md border px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Catat"}
      </button>
    </form>
  );
}

export function TutupShiftForm({ shiftId, harapan }: { shiftId: string; harapan: string }) {
  const [state, formAction, pending] = useActionState(tutupShift.bind(null, shiftId), awal);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm("Tutup shift sekarang? Setelah ditutup, transaksi baru memerlukan shift baru.")) {
          e.preventDefault();
        }
      }}
      className="space-y-3 rounded-lg border bg-white p-4"
    >
      <h2 className="font-semibold">Tutup shift</h2>
      <p className="text-sm text-slate-600">
        Hitung uang tunai di laci. Seharusnya ada <b>{harapan}</b>. Selisih dicatat otomatis.
      </p>
      {state.error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
      )}
      <div className="space-y-1">
        <label htmlFor="counted_cash" className="text-sm font-medium">Uang tunai hasil hitung (Rp)</label>
        <input id="counted_cash" name="counted_cash" type="number" min="0" inputMode="numeric" required className={kelasInput} />
      </div>
      <div className="space-y-1">
        <label htmlFor="note" className="text-sm font-medium">Catatan (opsional)</label>
        <input id="note" name="note" maxLength={200} className={kelasInput} />
      </div>
      <button
        type="submit" disabled={pending}
        className="w-full rounded-md border border-[#C8102E] px-4 py-2.5 font-semibold text-[#C8102E] hover:bg-red-50 disabled:opacity-60"
      >
        {pending ? "Menutup..." : "Tutup shift"}
      </button>
    </form>
  );
}
