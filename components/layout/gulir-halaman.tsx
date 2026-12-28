"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

// Tombol gulir ke atas/bawah dengan persentase posisi halaman.
export function GulirHalaman() {
  const [persen, setPersen] = useState(0);
  const [panjang, setPanjang] = useState(false);

  useEffect(() => {
    function hitung() {
      const el = document.documentElement;
      const sisa = el.scrollHeight - el.clientHeight;
      setPanjang(sisa > 400);
      setPersen(sisa > 0 ? Math.min(100, Math.round((el.scrollTop / sisa) * 100)) : 0);
    }
    hitung();
    window.addEventListener("scroll", hitung, { passive: true });
    window.addEventListener("resize", hitung);
    return () => {
      window.removeEventListener("scroll", hitung);
      window.removeEventListener("resize", hitung);
    };
  }, []);

  if (!panjang) return null;
  const diAtas = persen < 50;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: diAtas ? document.documentElement.scrollHeight : 0, behavior: "smooth" })}
      aria-label={diAtas ? "Ke bawah halaman" : "Ke atas halaman"}
      title={diAtas ? "Ke bawah" : "Ke atas"}
      className="gk-gulir"
    >
      {diAtas ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
      <span>{persen}%</span>
    </button>
  );
}
