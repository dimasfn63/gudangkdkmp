import Link from "next/link";
import {
  ClipboardList,
  FileSpreadsheet,
  Package,
  ShoppingCart,
} from "lucide-react";

export const metadata = {
  title: "Gudang KDKMP",
  description:
    "Sistem informasi pendamping untuk manajer Koperasi Desa/Kelurahan Merah Putih.",
};

const FITUR = [
  {
    ikon: ClipboardList,
    judul: "Pendataan UMKM",
    isi: "Catat pelaku UMKM dan pelanggan koperasi dalam satu data terpusat.",
  },
  {
    ikon: Package,
    judul: "Stok barang",
    isi: "Pantau barang masuk, barang keluar, dan sisa stok gerai.",
  },
  {
    ikon: ShoppingCart,
    judul: "Kasir pendamping",
    isi: "Catat penjualan harian sebagai cadangan aplikasi utama.",
  },
  {
    ikon: FileSpreadsheet,
    judul: "Laporan dan Excel",
    isi: "Rekap yang mudah dicocokkan dengan aplikasi utama.",
  },
];

export default function BerandaPage() {
  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#263238]">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <span className="text-lg font-bold text-[#C8102E]">Gudang KDKMP</span>
          <Link
            href="/login"
            className="rounded-md bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8F001B]"
          >
            Masuk
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 py-14 text-center sm:py-20">
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
            Sistem informasi pendamping
            <br className="hidden sm:block" /> untuk manajer KDKMP
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-slate-600">
            Gudang KDKMP membantu manajer Koperasi Desa/Kelurahan Merah Putih
            mencatat data UMKM, stok, dan penjualan sebagai cadangan dan
            pendamping aplikasi utama.
          </p>
          <div className="mt-8">
            <Link
              href="/login"
              className="inline-block rounded-md bg-[#C8102E] px-6 py-3 font-semibold text-white hover:bg-[#8F001B]"
            >
              Masuk ke akun
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-14">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FITUR.map(({ ikon: Ikon, judul, isi }) => (
              <div key={judul} className="rounded-xl border bg-white p-5">
                <Ikon className="text-[#C8102E]" size={26} />
                <h2 className="mt-3 font-semibold">{judul}</h2>
                <p className="mt-1 text-sm text-slate-600">{isi}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-slate-500">
            Aplikasi dikembangkan bertahap. Saat ini tersedia masuk akun dan
            pengelolaan koperasi oleh admin; fitur lain menyusul.
          </p>
        </section>
      </main>

      <footer className="border-t bg-white py-4 text-center text-xs text-slate-500">
        Gudang KDKMP &middot; Akun dibuat oleh admin aplikasi
      </footer>
    </div>
  );
}
