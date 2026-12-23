import Link from "next/link";

type Menu = "dashboard" | "kasir" | "penjualan" | "umkm" | "stok";

export function MenuKoperasi({ aktif }: { aktif: Menu }) {
  const kelas = (nama: Menu) =>
    `shrink-0 rounded-md px-3 py-1.5 text-sm font-medium ${
      aktif === nama
        ? "bg-[#C8102E] text-white"
        : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <nav className="flex gap-2 overflow-x-auto border-b bg-white px-4 py-2 print:hidden">
      <Link href="/cooperative/dashboard" className={kelas("dashboard")}>
        Dashboard
      </Link>
      <Link href="/cooperative/kasir" className={kelas("kasir")}>
        Kasir
      </Link>
      <Link href="/cooperative/penjualan" className={kelas("penjualan")}>
        Penjualan
      </Link>
      <Link href="/cooperative/umkm" className={kelas("umkm")}>
        Data UMKM
      </Link>
      <Link href="/cooperative/stok" className={kelas("stok")}>
        Stok
      </Link>
    </nav>
  );
}
