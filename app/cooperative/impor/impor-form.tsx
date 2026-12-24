"use client";

import { useActionState, useState } from "react";
import { periksaImpor, simpanImpor, type ImporState } from "./actions";

const awal: ImporState = {};

export function ImporForm({ jenis }: { jenis: "barang" | "umkm" }) {
  const [cek, aksiCek, pCek] = useActionState(periksaImpor.bind(null, jenis), awal);
  const [simpan, aksiSimpan, pSimpan] = useActionState(simpanImpor.bind(null, jenis), awal);
  const [namaFile, setNamaFile] = useState("");

  const salah = (cek.baris ?? []).filter((b) => !b.ok);
  const label = jenis === "barang" ? "barang" : "UMKM";

  return (
    <form className="space-y-4 rounded-lg border bg-white p-4">
      <div className="space-y-1">
        <label htmlFor="berkas" className="text-sm font-medium">File Excel (.xlsx)</label>
        <input
          id="berkas"
          name="berkas"
          type="file"
          accept=".xlsx"
          required
          onChange={(e) => setNamaFile(e.target.files?.[0]?.name ?? "")}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-slate-50 file:px-3 file:py-2"
        />
        <p className="text-xs text-slate-500">Maksimal 1000 baris dan 800 KB. Baris pertama harus judul kolom seperti di template.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          formAction={aksiCek}
          disabled={pCek || pSimpan || !namaFile}
          className="rounded-md border px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
        >
          {pCek ? "Memeriksa..." : "1. Periksa file"}
        </button>
        <button
          type="submit"
          formAction={aksiSimpan}
          disabled={pCek || pSimpan || !namaFile || !(cek.jumlahOk && cek.jumlahOk > 0)}
          className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B] disabled:opacity-50"
        >
          {pSimpan ? "Menyimpan..." : `2. Impor ${cek.jumlahOk ?? 0} ${label}`}
        </button>
      </div>

      {cek.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{cek.error}</div>}
      {simpan.error && <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{simpan.error}</div>}
      {simpan.sukses && <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{simpan.sukses}</div>}

      {cek.baris && (
        <div className="space-y-2 text-sm">
          <p>
            <b>{cek.jumlahOk}</b> baris siap diimpor, <b>{salah.length}</b> baris bermasalah.
            Baris yang namanya sudah ada di aplikasi akan dilewati otomatis saat impor.
          </p>
          {salah.length > 0 && (
            <ul className="max-h-64 space-y-1 overflow-y-auto rounded-md border bg-slate-50 p-2 text-xs">
              {salah.slice(0, 200).map((b) => (
                <li key={b.no}><b>Baris {b.no}:</b> {b.pesan}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
