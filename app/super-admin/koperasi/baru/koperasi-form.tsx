"use client";

import { useActionState } from "react";
import { buatKoperasi, type BuatKoperasiState } from "./actions";

const awal: BuatKoperasiState = {};

const input =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

function Kolom({
  id,
  label,
  type = "text",
  defaultValue,
  autoComplete = "off",
  hint,
}: {
  id: string;
  label: string;
  type?: string;
  defaultValue?: string;
  autoComplete?: string;
  hint?: string;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        required
        className={input}
      />
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function KoperasiForm() {
  const [state, formAction, pending] = useActionState(buatKoperasi, awal);

  return (
    <form action={formAction} className="space-y-6">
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

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Data koperasi
        </legend>
        <Kolom id="name" label="Nama koperasi" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Kolom id="village" label="Desa/Kelurahan" />
          <Kolom id="district" label="Kecamatan" />
          <Kolom id="regency" label="Kabupaten/Kota" />
          <Kolom id="province" label="Provinsi" defaultValue="Jawa Timur" />
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Akun manajer
        </legend>
        <Kolom id="manager_name" label="Nama manajer" autoComplete="off" />
        <Kolom
          id="manager_email"
          label="Email manajer"
          type="email"
        />
        <Kolom
          id="manager_password"
          label="Kata sandi awal"
          hint="Minimal 8 karakter. Sampaikan secara pribadi; manajer sebaiknya langsung menggantinya di menu Ganti kata sandi."
        />
      </fieldset>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-[#C8102E] px-4 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : "Buat koperasi dan akun manajer"}
      </button>
    </form>
  );
}
