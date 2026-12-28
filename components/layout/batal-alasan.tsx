"use client";

import { useActionState, useState } from "react";
import type { AksiState } from "@/lib/aksi";

// Tombol kecil "Batalkan ..." yang meminta alasan sebelum menjalankan aksi.
export function BatalAlasan({
  aksi,
  label,
  catatan,
  konfirmasi,
  nama = "reason",
  wajib = true,
}: {
  aksi: (prev: AksiState, fd: FormData) => Promise<AksiState>;
  label: string;
  catatan?: string;
  konfirmasi?: string;
  nama?: string;
  wajib?: boolean;
}) {
  const [buka, setBuka] = useState(false);
  const [state, formAction, pending] = useActionState(aksi, {} as AksiState);

  if (!buka) {
    return (
      <button type="button" onClick={() => setBuka(true)} className="text-xs text-[#C8102E] hover:underline print:hidden">
        {label}
      </button>
    );
  }
  return (
    <form action={formAction} className="space-y-2 rounded-md border p-2 print:hidden">
      {catatan && <p className="text-xs text-slate-600">{catatan}</p>}
      {state.error && <p role="alert" className="rounded bg-red-50 p-2 text-xs text-red-700">{state.error}</p>}
      <input
        name={nama} required={wajib} minLength={wajib ? 3 : undefined} maxLength={200}
        placeholder={wajib ? "Alasan" : "Catatan (opsional)"}
        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
      />
      <div className="flex gap-2">
        <button
          type="submit" disabled={pending}
          onClick={(e) => {
            if (konfirmasi && !window.confirm(konfirmasi)) e.preventDefault();
          }}
          className="rounded-md bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8F001B] disabled:opacity-60"
        >
          {pending ? "Memproses..." : label}
        </button>
        <button type="button" onClick={() => setBuka(false)} className="rounded-md border px-3 py-1.5 text-xs">
          Tutup
        </button>
      </div>
    </form>
  );
}
