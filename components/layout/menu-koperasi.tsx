import Link from "next/link";

type Menu = "dashboard" | "umkm" | "stok";

export function MenuKoperasi({ aktif }: { aktif: Menu }) {
  const kelas = (nama: Menu) =>
    `rounded-md px-3 py-1.5 text-sm font-medium ${
      aktif === nama
        ? "bg-[#C8102E] text-white"
        : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <nav className="flex gap-2 overflow-x-auto border-b bg-white px-4 py-2">
      <Link href="/cooperative/dashboard" className={kelas("dashboard")}>
        Dashboard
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
