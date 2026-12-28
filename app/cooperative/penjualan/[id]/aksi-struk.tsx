"use client";

import { useActionState, useEffect, useState } from "react";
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
  const [kertas, setKertas] = useState<"a4" | "80" | "58">("80");

  useEffect(() => {
    try {
      const k = window.localStorage.getItem("kertas-struk");
      if (k === "a4" || k === "80" || k === "58") setKertas(k);
    } catch {}
  }, []);

  function pilihKertas(k: "a4" | "80" | "58") {
    setKertas(k);
    try {
      window.localStorage.setItem("kertas-struk", k);
    } catch {}
  }

  // Printer thermal dipakai lewat dialog cetak peramban (driver printer biasa).
  function cetak() {
    const lebar = kertas === "58" ? 54 : 76;
    const css =
      kertas === "a4"
        ? ""
        : `@media print{@page{size:${kertas}mm auto;margin:2mm}html,body{width:${kertas}mm!important;background:#fff!important}` +
          `main{width:${lebar}mm!important;max-width:none!important;margin:0!important;padding:0!important}` +
          `article{font-size:${kertas === "58" ? 10 : 11}px!important;line-height:1.35!important;padding:0!important;border:0!important}}`;
    const el = document.createElement("style");
    el.textContent = css;
    document.head.appendChild(el);
    const bersih = () => {
      el.remove();
      window.removeEventListener("afterprint", bersih);
    };
    window.addEventListener("afterprint", bersih);
    window.print();
  }

  const nomor = nomorWa(wa);
  const href = `https://wa.me/${nomor}?text=${encodeURIComponent(teksStruk)}`;

  return (
    <div className="space-y-4 print:hidden">
      <div className="space-y-2 rounded-lg border bg-white p-4">
        <label htmlFor="kertas" className="text-sm font-medium">Ukuran kertas</label>
        <select
          id="kertas" value={kertas}
          onChange={(e) => pilihKertas(e.target.value as "a4" | "80" | "58")}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="80">Thermal 80 mm</option>
          <option value="58">Thermal 58 mm</option>
          <option value="a4">Kertas biasa (A4)</option>
        </select>
        <button
          type="button"
          onClick={cetak}
          className="w-full rounded-md border px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
        >
          Cetak struk
        </button>
        <p className="text-xs text-slate-500">
          Pilih printer thermal di jendela cetak. Di HP Android, printer Bluetooth bisa lewat aplikasi seperti RawBT.
        </p>
      </div>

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
