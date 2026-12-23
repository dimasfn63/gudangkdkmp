"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  resetSandiPetugas,
  tambahPetugas,
  ubahStatusPetugas,
  type PetugasState,
} from "./actions";

const awal: PetugasState = {};
const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

export function FormTambahPetugas() {
  const [state, formAction, pending] = useActionState(tambahPetugas, awal);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.sukses) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={formAction} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">Tambah petugas</h2>
      {state.error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
      )}
      {state.sukses && (
        <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{state.sukses}</div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="full_name" className="text-sm font-medium">Nama</label>
          <input id="full_name" name="full_name" required autoComplete="off" className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="role" className="text-sm font-medium">Peran</label>
          <select id="role" name="role" className={kelasInput} defaultValue="cashier">
            <option value="cashier">Kasir (jual dan lihat penjualan)</option>
            <option value="warehouse">Petugas gudang (catat stok)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="email" className="text-sm font-medium">Email</label>
          <input id="email" name="email" type="email" required autoComplete="off" className={kelasInput} />
        </div>
        <div className="space-y-1">
          <label htmlFor="password" className="text-sm font-medium">Kata sandi awal</label>
          <input id="password" name="password" required minLength={8} autoComplete="new-password" className={kelasInput} />
        </div>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Buat akun petugas"}
      </button>
    </form>
  );
}

export function AksiPetugas({
  userId,
  status,
}: {
  userId: string;
  status: "active" | "inactive";
}) {
  const baru = status === "active" ? "inactive" : "active";
  const [stStatus, aksiStatus, pStatus] = useActionState(
    ubahStatusPetugas.bind(null, userId, baru),
    awal
  );
  const [stSandi, aksiSandi, pSandi] = useActionState(
    resetSandiPetugas.bind(null, userId),
    awal
  );
  const [buka, setBuka] = useState(false);

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        <form
          action={aksiStatus}
          onSubmit={(e) => {
            if (status === "active" && !window.confirm("Nonaktifkan petugas ini? Ia tidak bisa memakai aplikasi lagi.")) {
              e.preventDefault();
            }
          }}
        >
          <button
            type="submit"
            disabled={pStatus}
            className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60"
          >
            {status === "active" ? "Nonaktifkan" : "Aktifkan kembali"}
          </button>
        </form>
        <button
          type="button"
          onClick={() => setBuka((b) => !b)}
          className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
        >
          Ganti kata sandi
        </button>
      </div>
      {stStatus.error && <p className="text-xs text-red-700">{stStatus.error}</p>}
      {buka && (
        <form action={aksiSandi} className="flex flex-wrap items-center gap-2">
          <input
            name="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Kata sandi baru (min. 8)"
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={pSandi}
            className="rounded-md bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            Simpan
          </button>
        </form>
      )}
      {stSandi.error && <p className="text-xs text-red-700">{stSandi.error}</p>}
      {stSandi.sukses && <p className="text-xs text-green-700">{stSandi.sukses}</p>}
    </div>
  );
}
