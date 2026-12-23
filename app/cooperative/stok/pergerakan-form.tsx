"use client";

import { useActionState, useEffect, useRef } from "react";
import type { StokState } from "./actions";

const awalState: StokState = {};

const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function PergerakanForm({
  action,
  hariIni,
  satuan,
}: {
  action: (prev: StokState, formData: FormData) => Promise<StokState>;
  hariIni: string;
  satuan: string;
}) {
  const [state, formAction, pending] = useActionState(action, awalState);
  const formRef = useRef<HTMLFormElement>(null);

  // Kosongkan isian setelah pencatatan berhasil.
  useEffect(() => {
    if (state.sukses) formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-4 rounded-lg border bg-white p-4"
    >
      <h2 className="font-semibold">Catat pergerakan stok</h2>

      {state.error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </div>
      )}
      {state.sukses && (
        <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">
          {state.sukses}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm has-[:checked]:border-[#C8102E] has-[:checked]:bg-red-50">
          <input type="radio" name="movement_type" value="in" defaultChecked />
          Barang masuk
        </label>
        <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm has-[:checked]:border-[#C8102E] has-[:checked]:bg-red-50">
          <input type="radio" name="movement_type" value="out" />
          Barang keluar
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="quantity" className="text-sm font-medium">
            Jumlah ({satuan})
          </label>
          <input
            id="quantity"
            name="quantity"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            required
            className={kelasInput}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="moved_at" className="text-sm font-medium">
            Tanggal
          </label>
          <input
            id="moved_at"
            name="moved_at"
            type="date"
            defaultValue={hariIni}
            required
            className={kelasInput}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="note" className="text-sm font-medium">
          Catatan (opsional)
        </label>
        <input
          id="note"
          name="note"
          placeholder="mis. kiriman supplier, terjual, rusak"
          className={kelasInput}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Simpan pergerakan"}
      </button>
      <p className="text-xs text-slate-500">
        Catatan yang sudah disimpan tidak bisa diubah. Jika salah catat,
        buat catatan koreksi (masuk atau keluar) dengan keterangan.
      </p>
    </form>
  );
}
