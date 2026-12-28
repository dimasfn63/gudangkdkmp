"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Moon, Sun } from "lucide-react";

type NilaiTema = { gelap: boolean; ganti: () => void };

const KonteksTema = createContext<NilaiTema>({ gelap: false, ganti: () => {} });

export const useTema = () => useContext(KonteksTema);

// Pembungkus halaman: kelas "tema-gelap" mengikuti cookie "tema" yang dibaca di server,
// jadi tidak ada kedipan terang-gelap saat halaman dimuat.
export function PembungkusTema({
  awalGelap,
  children,
}: {
  awalGelap: boolean;
  children: React.ReactNode;
}) {
  const [gelap, setGelap] = useState(awalGelap);

  const ganti = useCallback(() => {
    setGelap((g) => {
      const baru = !g;
      document.cookie = `tema=${baru ? "gelap" : "terang"}; path=/; max-age=31536000; samesite=lax`;
      return baru;
    });
  }, []);

  const nilai = useMemo(() => ({ gelap, ganti }), [gelap, ganti]);

  return (
    <KonteksTema.Provider value={nilai}>
      <div className={`gk-vars ${gelap ? "tema-gelap" : ""}`} style={{ minHeight: "100vh" }}>{children}</div>
    </KonteksTema.Provider>
  );
}

export function TombolTema({ className = "" }: { className?: string }) {
  const { gelap, ganti } = useTema();
  return (
    <button
      type="button"
      onClick={ganti}
      aria-label={gelap ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      title={gelap ? "Mode terang" : "Mode gelap"}
      className={`gk-btn ${className}`}
    >
      {gelap ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

// Tombol mengambang untuk halaman tanpa sidebar (mis. Super Admin).
export function TombolTemaMengambang() {
  return (
    <div className="fixed bottom-4 right-4 z-30 print:hidden">
      <TombolTema className="border bg-white shadow-sm" />
    </div>
  );
}
