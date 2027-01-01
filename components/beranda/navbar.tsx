"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { TombolTema } from "@/components/layout/tema";
import { Logo } from "./logo";
import { MENU, TAGLINE } from "./data";

function gulirKe(href: string) {
  const el = document.getElementById(href.replace("#", ""));
  if (!el) return;
  const kurang = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: kurang ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", href);
}

// halamanLain=true dipakai di halaman selain beranda (mis. /login): menu menuju ke beranda, tombol Login disembunyikan.
export function Navbar({ halamanLain = false }: { halamanLain?: boolean }) {
  const [solid, setSolid] = useState(false);
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    const cek = () => setSolid(window.scrollY > 16);
    cek();
    window.addEventListener("scroll", cek, { passive: true });
    return () => window.removeEventListener("scroll", cek);
  }, []);

  useEffect(() => {
    if (!buka) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [buka]);

  const alamat = (href: string) => (halamanLain ? `/${href}` : href);

  function klik(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
    setBuka(false);
    if (halamanLain) return; // biarkan browser membuka beranda pada bagian yang dituju
    e.preventDefault();
    gulirKe(href);
  }

  return (
    <header className="bd-nav" data-solid={solid || buka ? "true" : "false"}>
      <div className="bd-nav-isi">
        <a href={alamat("#beranda")} onClick={(e) => klik(e, "#beranda")} className="bd-nav-merek" aria-label="Gudang-KDKMP, ke atas halaman">
          <Logo />
          <span className="bd-tagline">{TAGLINE}</span>
        </a>

        <nav className="bd-nav-menu" aria-label="Navigasi halaman">
          {MENU.map((m) => (
            <a key={m.href} href={alamat(m.href)} onClick={(e) => klik(e, m.href)}>{m.teks}</a>
          ))}
        </nav>

        <div className="bd-nav-aksi">
          <TombolTema />
          {!halamanLain && <Link href="/login" className="bd-btn bd-btn-garis bd-hanya-lebar">Login</Link>}
          {!halamanLain && <Link href="/daftar" className="bd-btn bd-btn-utama bd-hanya-lebar">Ajukan Akses</Link>}
          <button type="button" className="gk-btn bd-hanya-kecil" onClick={() => setBuka((b) => !b)} aria-label={buka ? "Tutup menu" : "Buka menu"} aria-expanded={buka}>
            {buka ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {buka && (
        <div className="bd-nav-laci">
          <nav aria-label="Navigasi seluler">
            {MENU.map((m) => (
              <a key={m.href} href={alamat(m.href)} onClick={(e) => klik(e, m.href)}>{m.teks}</a>
            ))}
          </nav>
          {!halamanLain && (
            <div className="bd-nav-laci-aksi">
              <Link href="/login" className="bd-btn bd-btn-garis">Login</Link>
              <Link href="/daftar" className="bd-btn bd-btn-utama">Ajukan Akses</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
