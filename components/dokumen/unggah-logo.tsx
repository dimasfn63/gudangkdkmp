"use client";

import { useRef, useState } from "react";

// Memilih gambar, mengecilkannya (maks 300 px) di browser, lalu menyimpannya sebagai teks.
export function UnggahLogo({ awal }: { awal: string | null }) {
  const [data, setData] = useState<string>("");
  const [hapus, setHapus] = useState(false);
  const [galat, setGalat] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const tampil = hapus ? "" : data || awal || "";

  function pilih(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setGalat("");
    if (!f) return;
    if (!f.type.startsWith("image/")) return setGalat("File harus berupa gambar (PNG atau JPG).");
    if (f.size > 8_000_000) return setGalat("Gambar terlalu besar (maksimal 8 MB).");
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const skala = Math.min(1, 300 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * skala));
      c.height = Math.max(1, Math.round(img.height * skala));
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      let hasil = c.toDataURL("image/png");
      if (hasil.length > 350_000) hasil = c.toDataURL("image/jpeg", 0.85);
      URL.revokeObjectURL(url);
      if (hasil.length > 390_000) return setGalat("Gambar masih terlalu besar. Pakai gambar yang lebih sederhana.");
      setData(hasil);
      setHapus(false);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setGalat("Gambar tidak bisa dibaca.");
    };
    img.src = url;
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name="logo" value={data} />
      <input type="hidden" name="hapus_logo" value={hapus ? "1" : ""} />
      <div className="flex items-center gap-3">
        <div className="flex h-20 w-20 items-center justify-center rounded-md border bg-white p-1">
          {tampil ? <img src={tampil} alt="Logo" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /> : <span className="text-xs text-slate-400">Belum ada</span>}
        </div>
        <div className="space-y-1">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={pilih} className="block text-sm" />
          {(tampil || awal) && (
            <button type="button" onClick={() => { setHapus(true); setData(""); if (input.current) input.current.value = ""; }} className="text-xs text-[#C8102E] hover:underline">
              Hapus logo
            </button>
          )}
        </div>
      </div>
      {galat && <p role="alert" className="text-xs text-red-700">{galat}</p>}
    </div>
  );
}
