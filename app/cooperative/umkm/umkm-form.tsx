"use client";

import { useActionState } from "react";
import Link from "next/link";
import { JENIS_USAHA, STATUS_UMKM } from "@/lib/validations/umkm";
import type { UmkmState } from "./actions";

type Nilai = Record<string, string | null | undefined>;

const awalState: UmkmState = {};

const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

function Label({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="text-sm font-medium">
      {children}
    </label>
  );
}

export function UmkmForm({
  action,
  awal = {},
  labelTombol,
}: {
  action: (prev: UmkmState, formData: FormData) => Promise<UmkmState>;
  awal?: Nilai;
  labelTombol: string;
}) {
  const [state, formAction, pending] = useActionState(action, awalState);
  const v = (k: string) => awal[k] ?? "";

  return (
    <form action={formAction} className="space-y-6">
      {state.error && (
        <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </div>
      )}

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Data usaha
        </legend>
        <div className="space-y-1">
          <Label id="business_name">Nama usaha</Label>
          <input id="business_name" name="business_name" defaultValue={v("business_name")} required className={kelasInput} />
        </div>
        <div className="space-y-1">
          <Label id="business_type">Jenis usaha</Label>
          <select id="business_type" name="business_type" defaultValue={v("business_type")} required className={kelasInput}>
            <option value="" disabled>
              Pilih jenis usaha
            </option>
            {JENIS_USAHA.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label id="description">Deskripsi singkat (opsional)</Label>
          <textarea id="description" name="description" rows={3} defaultValue={v("description")} className={kelasInput} />
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Pemilik
        </legend>
        <div className="space-y-1">
          <Label id="owner_name">Nama pemilik</Label>
          <input id="owner_name" name="owner_name" defaultValue={v("owner_name")} required className={kelasInput} />
        </div>
        <div className="space-y-1">
          <Label id="phone">Nomor telepon (opsional)</Label>
          <input id="phone" name="phone" type="tel" defaultValue={v("phone")} className={kelasInput} />
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Lokasi
        </legend>
        <div className="space-y-1">
          <Label id="address">Alamat (opsional)</Label>
          <input id="address" name="address" defaultValue={v("address")} className={kelasInput} />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label id="rt">RT</Label>
            <input id="rt" name="rt" inputMode="numeric" defaultValue={v("rt")} className={kelasInput} />
          </div>
          <div className="space-y-1">
            <Label id="rw">RW</Label>
            <input id="rw" name="rw" inputMode="numeric" defaultValue={v("rw")} className={kelasInput} />
          </div>
          <div className="col-span-2 space-y-1 sm:col-span-1">
            <Label id="village">Desa/Kelurahan</Label>
            <input id="village" name="village" defaultValue={v("village")} className={kelasInput} />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Status
        </legend>
        <div className="space-y-1">
          <Label id="status">Status usaha</Label>
          <select id="status" name="status" defaultValue={v("status") || "active"} className={kelasInput}>
            {STATUS_UMKM.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label id="notes">Catatan (opsional)</Label>
          <textarea id="notes" name="notes" rows={3} defaultValue={v("notes")} className={kelasInput} />
        </div>
      </fieldset>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="flex-1 rounded-md bg-[#C8102E] px-4 py-2.5 font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
        >
          {pending ? "Menyimpan..." : labelTombol}
        </button>
        <Link
          href="/cooperative/umkm"
          className="rounded-md border px-4 py-2.5 text-center font-medium hover:bg-slate-50"
        >
          Batal
        </Link>
      </div>
    </form>
  );
}
