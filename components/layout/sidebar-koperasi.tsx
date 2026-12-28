"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  KeyRound,
  Circle,
  type LucideIcon,
} from "lucide-react";
import { TombolTema } from "@/components/layout/tema";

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
};

export type ItemMenu = { href: string; teks: string; ikon?: string };
export type KelompokMenu = { judul?: string; item: ItemMenu[] };

function inisial(teks: string) {
  const kata = teks.trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return "?";
  if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
  return (kata[0][0] + kata[1][0]).toUpperCase();
}

export function SidebarKoperasi({
  kelompok,
  namaKoperasi,
  namaPengguna,
  namaPeran,
  awalCiut,
  keluar,
  children,
}: {
  kelompok: KelompokMenu[];
  namaKoperasi: string;
  namaPengguna: string;
  namaPeran: string;
  awalCiut: boolean;
  keluar: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [ciut, setCiut] = useState(awalCiut);
  const [laci, setLaci] = useState(false);

  const aktif = (href: string) =>
    href === "/cooperative/dashboard" ? path === href : path === href || path.startsWith(`${href}/`);

  function gantiCiut() {
    setCiut((c) => {
      const baru = !c;
      document.cookie = `sidebar=${baru ? "ciut" : "lebar"}; path=/; max-age=31536000; samesite=lax`;
      return baru;
    });
  }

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

  // Isi sidebar. "mini" = hanya ikon (hanya di layar lebar).
  function isi(mini: boolean) {
    return (
      <div className="flex h-full flex-col">
        {/* Kepala: identitas koperasi + tombol ciutkan */}
        <div className={`border-b ${mini ? "flex flex-col items-center gap-2 px-2 py-3" : "flex items-center gap-3 px-4 py-4"}`}>
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#C8102E] text-sm font-bold text-white"
            title={namaKoperasi}
            aria-hidden={!mini}
          >
            {inisial(namaKoperasi)}
          </div>
          {!mini && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-tight" title={namaKoperasi}>
                {namaKoperasi}
              </p>
              <p className="text-xs text-slate-500">Gudang KDKMP</p>
            </div>
          )}
          {laci ? (
            <button
              type="button"
              onClick={() => setLaci(false)}
              aria-label="Tutup menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
          {!laci && (
            <button
              type="button"
              onClick={gantiCiut}
              aria-label={mini ? "Lebarkan sidebar" : "Ciutkan sidebar"}
              title={mini ? "Lebarkan sidebar" : "Ciutkan sidebar"}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 md:inline-flex"
            >
              {mini ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </button>
          )}
        </div>

        {/* Menu */}
        <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Menu utama">
          {kelompok.map((k, i) => (
            <div key={k.judul ?? i} className={i > 0 ? "mt-4" : ""}>
              {k.judul &&
                (mini ? (
                  <div className="mx-3 mb-2 border-t" aria-hidden />
                ) : (
                  <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {k.judul}
                  </p>
                ))}
              <ul className="space-y-0.5">
                {k.item.map((m) => {
                  const Ikon = (m.ikon && IKON[m.ikon]) || Circle;
                  const sedangAktif = aktif(m.href);
                  return (
                    <li key={m.href}>
                      <Link
                        href={m.href}
                        onClick={() => setLaci(false)}
                        title={mini ? m.teks : undefined}
                        aria-label={mini ? m.teks : undefined}
                        aria-current={sedangAktif ? "page" : undefined}
                        className={`relative flex items-center rounded-md py-2.5 text-sm font-medium md:py-2 ${
                          mini ? "justify-center px-0" : "gap-3 px-3"
                        } ${
                          sedangAktif
                            ? "bg-red-50 text-[#C8102E]"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {sedangAktif && (
                          <span
                            aria-hidden
                            className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-[#C8102E]"
                          />
                        )}
                        <Ikon className="h-[18px] w-[18px] shrink-0" />
                        {!mini && <span className="truncate">{m.teks}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Kaki: profil pengguna */}
        <div className="border-t px-2 py-3">
          <div className={`mb-2 flex items-center ${mini ? "flex-col gap-1" : "gap-1 px-1"}`}>
            <TombolTema />
            <Link
              href="/akun/ganti-sandi"
              title="Ganti kata sandi"
              aria-label="Ganti kata sandi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
            >
              <KeyRound className="h-[18px] w-[18px]" />
            </Link>
          </div>
          <div className={`flex items-center ${mini ? "flex-col gap-2" : "gap-3 px-1"}`}>
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700"
              title={mini ? `${namaPengguna} (${namaPeran})` : undefined}
            >
              {inisial(namaPengguna)}
            </div>
            {!mini && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium leading-tight" title={namaPengguna}>
                  {namaPengguna}
                </p>
                <p className="text-xs text-slate-500">{namaPeran}</p>
              </div>
            )}
            <form action={keluar}>
              <button
                type="submit"
                title="Keluar"
                aria-label="Keluar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-red-50 hover:text-[#C8102E]"
              >
                <LogOut className="h-[18px] w-[18px]" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen md:flex">
      {/* Bilah atas (ponsel) */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-white px-3 py-2 md:hidden print:hidden">
        <button
          type="button"
          onClick={() => setLaci(true)}
          aria-label="Buka menu"
          aria-expanded={laci}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
        >
          <Menu className="h-6 w-6" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{namaKoperasi}</p>
          <p className="text-xs text-slate-500">Gudang KDKMP</p>
        </div>
        <TombolTema />
      </header>

      {/* Sidebar laptop */}
      <aside
        className={`hidden shrink-0 border-r bg-white transition-[width] duration-200 md:sticky md:top-0 md:block md:h-screen print:hidden ${
          ciut ? "w-[4.5rem]" : "w-64"
        }`}
      >
        {isi(ciut)}
      </aside>

      {/* Laci ponsel */}
      {laci && (
        <div className="fixed inset-0 z-40 md:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setLaci(false)}
            className="absolute inset-0 bg-black/40"
          />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85%] bg-white shadow-xl">
            {isi(false)}
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1 bg-slate-50">{children}</div>
    </div>
  );
}
