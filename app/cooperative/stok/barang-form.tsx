"use client";

import { useActionState } from "react";
import Link from "next/link";
import { SATUAN_UMUM } from "@/lib/validations/stok";
import type { StokState } from "./actions";

type Nilai = Record<string, string | number | null | undefined>;

const awalState: StokState = {};

const kelasInput =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#C8102E] focus:ring-2 focus:ring-[#C8102E]/20";

function Label({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="text-sm font-medium">
      {children}
    </label>
  );
}

export function BarangForm({
  action,
  awal = {},
  labelTombol,
  batalHref,
}: {
  action: (prev: StokState, formData: FormData) => Promise<StokState>;
  awal?: Nilai;
  labelTombol: string;
  batalHref: string;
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
          Data barang
        </legend>
        <div className="space-y-1">
          <Label id="name">Nama barang</Label>
          <input id="name" name="name" defaultValue={v("name")} required className={kelasInput} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label id="category">Kategori (opsional)</Label>
            <input id="category" name="category" defaultValue={v("category")} className={kelasInput} />
          </div>
          <div className="space-y-1">
            <Label id="unit">Satuan</Label>
            <input
              id="unit"
              name="unit"
              list="daftar-satuan"
              defaultValue={v("unit")}
              required
              placeholder="mis. kg, pcs, karung"
              className={kelasInput}
            />
            <datalist id="daftar-satuan">
              {SATUAN_UMUM.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Harga dan batas stok
        </legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label id="buy_price">Harga beli (Rp)</Label>
            <input id="buy_price" name="buy_price" type="number" min="0" step="any" inputMode="decimal" defaultValue={v("buy_price")} className={kelasInput} />
          </div>
          <div className="space-y-1">
            <Label id="sell_price">Harga jual (Rp)</Label>
            <input id="sell_price" name="sell_price" type="number" min="0" step="any" inputMode="decimal" defaultValue={v("sell_price")} className={kelasInput} />
          </div>
          <div className="space-y-1">
            <Label id="min_stock">Stok minimum</Label>
            <input id="min_stock" name="min_stock" type="number" min="0" step="any" inputMode="decimal" defaultValue={v("min_stock")} className={kelasInput} />
          </div>
        </div>
        <div className="space-y-1 sm:max-w-xs">
          <Label id="expiry_date">Tanggal kedaluwarsa (opsional)</Label>
          <input id="expiry_date" name="expiry_date" type="date" defaultValue={v("expiry_date")} className={kelasInput} />
          <p className="text-xs text-slate-500">
            Isi bila barang punya masa simpan. Dipakai di menu Kedaluwarsa. Terisi otomatis dari penerimaan barang.
          </p>
        </div>
        <p className="text-xs text-slate-500">
          Stok minimum dipakai untuk peringatan &ldquo;menipis&rdquo;. Stok awal
          dicatat lewat tombol Barang masuk setelah barang disimpan.
        </p>
      </fieldset>

      <fieldset className="space-y-4 rounded-lg border bg-white p-4">
        <legend className="px-1 text-sm font-semibold text-[#C8102E]">
          Status
        </legend>
        <div className="space-y-1">
          <Label id="status">Status barang</Label>
          <select id="status" name="status" defaultValue={String(v("status") || "active")} className={kelasInput}>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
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
        <Link href={batalHref} className="rounded-md border px-4 py-2.5 text-center font-medium hover:bg-slate-50">
          Batal
        </Link>
      </div>
    </form>
  );
}
