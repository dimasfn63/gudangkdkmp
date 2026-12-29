"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Clock,
  Receipt,
  Boxes,
  PackagePlus,
  Truck,
  ClipboardCheck,
  CalendarClock,
  HandCoins,
  PiggyBank,
  PieChart,
  Landmark,
  Store,
  FileBarChart,
  FileUp,
  Users,
  Zap,
  Package,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  LogOut,
  KeyRound,
  ArrowLeft,
  Search,
  Circle,
  FileCheck,
  FileText,
  Mail,
  Stamp,
  type LucideIcon,
} from "lucide-react";
import { TombolTema } from "@/components/layout/tema";
import { PaletMenu } from "@/components/layout/palet-menu";
import { GulirHalaman } from "@/components/layout/gulir-halaman";
import { Portal } from "@/components/layout/portal";

// Ikon dikirim dari server sebagai nama (teks), karena fungsi tidak bisa dilempar ke komponen klien.
const IKON: Record<string, LucideIcon> = {
  ringkasan: LayoutDashboard,
  kasir: ShoppingCart,
  shift: Clock,
  riwayat: Receipt,
  stok: Boxes,
  penerimaan: PackagePlus,
  pemasok: Truck,
  opname: ClipboardCheck,
  kedaluwarsa: CalendarClock,
  anggota: PiggyBank,
  pinjaman: HandCoins,
  shu: PieChart,
  setoran: Landmark,
  umkm: Store,
  laporan: FileBarChart,
  impor: FileUp,
  petugas: Users,
  stb: FileCheck,
  surat: FileText,
  kop: Stamp,
  g_surat: Mail,
  // ikon kelompok
  g_harian: Zap,
  g_barang: Package,
  g_data: BarChart3,
  g_simpan: PiggyBank,
  g_atur: Settings,
};

export type ItemMenu = { href: string; teks: string; ikon?: string; desc?: string };
export type KelompokMenu = { judul?: string; ikon?: string; item: ItemMenu[] };

function inisial(teks: string) {
  const kata = teks.trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return "?";
  if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
  return (kata[0][0] + kata[1][0]).toUpperCase();
}

const simpanKuki = (nama: string, nilai: string) => {
  document.cookie = `${nama}=${encodeURIComponent(nilai)}; path=/; max-age=31536000; samesite=lax`;
};

function JamWib() {
  const [teks, setTeks] = useState("");
  useEffect(() => {
    const perbarui = () => {
      const d = new Date();
      const tgl = d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" });
      const jam = d.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).replace(":", ".");
      setTeks(`${tgl} · ${jam} WIB`);
    };
    perbarui();
    const id = window.setInterval(perbarui, 30000);
    return () => window.clearInterval(id);
  }, []);
  return <>{teks ? ` · ${teks}` : ""}</>;
}

export function SidebarKoperasi({
  kelompok,
  namaKoperasi,
  namaPengguna,
  namaPeran,
  awalCiut,
  awalGrupTutup,
  aksiUtama,
  keluar,
  children,
}: {
  kelompok: KelompokMenu[];
  namaKoperasi: string;
  namaPengguna: string;
  namaPeran: string;
  awalCiut: boolean;
  awalGrupTutup: string[];
  aksiUtama?: { href: string; teks: string; ikon?: string };
  keluar: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const [ciut, setCiut] = useState(awalCiut);
  const [laci, setLaci] = useState(false);
  const [palet, setPalet] = useState(false);
  const [grupTutup, setGrupTutup] = useState<string[]>(awalGrupTutup);

  const semuaItem = useMemo(
    () => kelompok.flatMap((k) => k.item.map((m) => ({ ...m, grup: k.judul }))),
    [kelompok]
  );

  // Item aktif = href terpanjang yang cocok dengan alamat saat ini.
  const aktifHref = useMemo(() => {
    const cocok = semuaItem.filter((m) => path === m.href || path.startsWith(`${m.href}/`));
    cocok.sort((a, b) => b.href.length - a.href.length);
    return cocok[0]?.href ?? null;
  }, [path, semuaItem]);
  const judulHalaman = semuaItem.find((m) => m.href === aktifHref)?.teks ?? "Gudang KDKMP";

  // Menu cepat di bilah bawah (ponsel).
  const cepat = useMemo(() => {
    const urut = ["/cooperative/dashboard", "/cooperative/kasir", "/cooperative/stok", "/cooperative/laporan", "/cooperative/shift", "/cooperative/penjualan"];
    return urut.map((h) => semuaItem.find((m) => m.href === h)).filter(Boolean).slice(0, 4) as typeof semuaItem;
  }, [semuaItem]);

  function gantiCiut() {
    setCiut((c) => {
      simpanKuki("sidebar", c ? "lebar" : "ciut");
      return !c;
    });
  }

  function gantiGrup(judul: string) {
    setGrupTutup((g) => {
      const baru = g.includes(judul) ? g.filter((x) => x !== judul) : [...g, judul];
      simpanKuki("grup", baru.join("|"));
      return baru;
    });
  }

  // Pintasan keyboard: Ctrl+K (cari menu) dan Ctrl+\ (tutup/buka sidebar).
  useEffect(() => {
    function tombol(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalet((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        gantiCiut();
      }
    }
    document.addEventListener("keydown", tombol);
    return () => document.removeEventListener("keydown", tombol);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Laci ponsel: tutup dengan Escape, kunci gulir latar belakang.
  useEffect(() => {
    if (!laci) return;
    const tombol = (e: KeyboardEvent) => e.key === "Escape" && setLaci(false);
    document.addEventListener("keydown", tombol);
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tombol);
      document.body.style.overflow = lama;
    };
  }, [laci]);

  // Isi sidebar. "mini" = hanya ikon (hanya di layar lebar). "dalamLaci" = versi laci ponsel.
  function isi(mini: boolean, dalamLaci: boolean) {
    return (
      <div className="gk-panel" data-mini={mini ? "true" : "false"}>
        <div className="gk-head">
          <Link href="/cooperative/dashboard" onClick={() => setLaci(false)} aria-label="Ke halaman ringkasan" className="gk-brand">
            <img src="/logo-gudang.png" alt="Gudang KDKMP" width={40} height={40} className="gk-logo-img" title={namaKoperasi} />
            <span className="gk-brand-teks">
              <span className="gk-brand-nama" title={namaKoperasi}>{namaKoperasi}</span>
              <span className="gk-brand-sub">Gudang KDKMP</span>
            </span>
          </Link>
          {dalamLaci && (
            <button
              type="button"
              onClick={() => setLaci(false)}
              aria-label="Tutup menu"
              className="gk-btn">
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="gk-nav" aria-label="Menu utama">
          {kelompok.map((k, i) => {
            const tertutup = !mini && !!k.judul && grupTutup.includes(k.judul);
            const GIkon = (k.ikon && IKON[k.ikon]) || null;
            const adaAktif = k.item.some((m) => m.href === aktifHref);
            return (
              <div key={k.judul ?? i} className="gk-grup">
                {k.judul &&
                  (mini ? (
                    <div className="gk-garis" aria-hidden />
                  ) : (
                    <button
                      type="button"
                      onClick={() => gantiGrup(k.judul!)}
                      aria-expanded={!tertutup}
                      className="gk-grup-btn"
                    >
                      {GIkon && <GIkon size={14} aria-hidden />}
                      <span className="gk-grup-nama">{k.judul}</span>
                      {tertutup && <span className="gk-badge" data-aktif={adaAktif ? "true" : "false"}>{k.item.length}</span>}
                      {tertutup ? <ChevronRight size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
                    </button>
                  ))}
                {!tertutup && (
                  <ul className="gk-list">
                    {k.item.map((m) => {
                      const Ikon = (m.ikon && IKON[m.ikon]) || Circle;
                      const sedangAktif = m.href === aktifHref;
                      return (
                        <li key={m.href}>
                          <Link
                            href={m.href}
                            onClick={() => setLaci(false)}
                            title={mini ? m.teks : undefined}
                            aria-label={mini ? m.teks : undefined}
                            aria-current={sedangAktif ? "page" : undefined}
                            className="gk-link"
                          >
                            <Ikon size={18} />
                            <span className="gk-teks">{m.teks}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        <div className="gk-foot">
          <Link href="/akun/ganti-sandi" title="Ganti kata sandi" aria-label="Ganti kata sandi" className="gk-sandi">
            <KeyRound size={16} />
            <span className="gk-sandi-teks">Ganti kata sandi</span>
          </Link>
          <div className="gk-profil">
            <div className="gk-avatar" title={mini ? `${namaPengguna} (${namaPeran})` : undefined}>{inisial(namaPengguna)}</div>
            <div className="gk-profil-teks">
              <span className="gk-profil-nama" title={namaPengguna}>{namaPengguna}</span>
              <span className="gk-profil-peran">{namaPeran}</span>
            </div>
            <form action={keluar}>
              <button type="submit" title="Keluar" aria-label="Keluar" className="gk-btn gk-btn-bahaya">
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const AksiIkon = (aksiUtama?.ikon && IKON[aksiUtama.ikon]) || ShoppingCart;

  return (
    <div className="gk-shell">
      {/* Sidebar laptop (tersembunyi di ponsel lewat CSS) */}
      <aside className="gk-sidebar" data-ciut={ciut ? "true" : "false"}>
        {isi(ciut, false)}
      </aside>

      <div className="gk-main">
        <header className="gk-topbar">
          <button type="button" onClick={() => setLaci(true)} aria-label="Buka menu" aria-expanded={laci} className="gk-btn gk-btn-mobile">
            <Menu size={22} />
          </button>
          <button type="button" onClick={gantiCiut} aria-label="Tutup atau buka sidebar" title="Tutup/buka sidebar (Ctrl + \\)" className="gk-btn gk-btn-desktop">
            {ciut ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
          </button>
          <button type="button" onClick={() => router.back()} aria-label="Kembali ke halaman sebelumnya" title="Kembali" className="gk-btn">
            <ArrowLeft size={18} />
          </button>
          <div className="gk-judul">
            <b>{judulHalaman}</b>
            <span>
              {namaKoperasi}
              <JamWib />
            </span>
          </div>
          <button type="button" onClick={() => setPalet(true)} aria-label="Cari menu (Ctrl+K)" className="gk-cari">
            <Search size={16} />
            <span className="gk-cari-teks">Cari menu…</span>
            <kbd>Ctrl K</kbd>
          </button>
          {aksiUtama && (
            <Link href={aksiUtama.href} className="gk-aksi">
              <AksiIkon size={16} /> {aksiUtama.teks}
            </Link>
          )}
          <TombolTema />
        </header>

        <div className="gk-content">{children}</div>

        <footer className="gk-footer">© 2026 Gudang KDKMP · {namaKoperasi}</footer>
      </div>

      <Portal>
        {laci && (
          <>
            <button type="button" aria-label="Tutup menu" onClick={() => setLaci(false)} className="gk-scrim" />
            <aside className="gk-laci" role="dialog" aria-modal="true" aria-label="Menu">
              {isi(false, true)}
            </aside>
          </>
        )}

        <nav className="gk-bottombar" aria-label="Menu cepat" style={{ gridTemplateColumns: `repeat(${cepat.length + 1}, minmax(0, 1fr))` }}>
          {cepat.map((m) => {
            const Ikon = (m.ikon && IKON[m.ikon]) || Circle;
            return (
              <Link key={m.href} href={m.href} aria-current={m.href === aktifHref ? "page" : undefined} className="gk-bb">
                <Ikon size={20} />
                <span>{m.teks.split(" ")[0]}</span>
              </Link>
            );
          })}
          <button type="button" onClick={() => setLaci(true)} aria-label="Semua menu" className="gk-bb">
            <Menu size={20} />
            <span>Menu</span>
          </button>
        </nav>

        <GulirHalaman />
        <PaletMenu
          buka={palet}
          tutup={() => setPalet(false)}
          pilihan={semuaItem.map((m) => ({ href: m.href, teks: m.teks, grup: m.grup, desc: m.desc }))}
        />
      </Portal>
    </div>
  );
}
