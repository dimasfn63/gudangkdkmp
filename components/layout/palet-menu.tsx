"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, CornerDownLeft } from "lucide-react";

export type PilihanPalet = { href: string; teks: string; grup?: string; desc?: string };

// Pencarian cepat menu (Ctrl+K). Hanya menu yang boleh diakses peran pengguna.
export function PaletMenu({
  buka,
  tutup,
  pilihan,
}: {
  buka: boolean;
  tutup: () => void;
  pilihan: PilihanPalet[];
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasil = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return pilihan;
    return pilihan.filter((p) => `${p.teks} ${p.grup ?? ""} ${p.desc ?? ""}`.toLowerCase().includes(t));
  }, [q, pilihan]);

  useEffect(() => {
    if (buka) {
      setQ("");
      setIdx(0);
      const id = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
  }, [buka]);

  if (!buka) return null;

  function pergi(p: PilihanPalet | undefined) {
    if (!p) return;
    tutup();
    router.push(p.href);
  }

  function tombol(e: React.KeyboardEvent) {
    if (e.key === "Escape") tutup();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((i) => Math.min(i + 1, Math.max(hasil.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pergi(hasil[idx]);
    }
  }

  return (
    <div className="gk-modal" role="dialog" aria-modal="true" aria-label="Cari menu">
      <button type="button" aria-label="Tutup pencarian" onClick={tutup} className="gk-scrim" style={{ zIndex: 0 }} />
      <div className="gk-modal-isi" onKeyDown={tombol}>
        <div className="gk-modal-cari">
          <Search size={16} aria-hidden />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            placeholder="Cari menu, mis. kasir, stok, pinjaman"
            aria-label="Cari menu"
          />
        </div>
        <ul className="gk-modal-hasil" role="listbox">
          {hasil.length === 0 && <li className="gk-modal-kosong">Menu tidak ditemukan.</li>}
          {hasil.map((p, i) => (
            <li key={p.href} role="option" aria-selected={i === idx}>
              <button type="button" onClick={() => pergi(p)} onMouseMove={() => setIdx(i)} className="gk-modal-item" data-on={i === idx ? "true" : "false"}>
                <span>
                  <b style={{ fontWeight: 500 }}>{p.teks}</b>
                  {p.grup && <small>{p.grup}</small>}
                </span>
                {i === idx && <CornerDownLeft size={16} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        <p className="gk-modal-kaki">Panah untuk memilih, Enter untuk membuka, Esc untuk menutup.</p>
      </div>
    </div>
  );
}
