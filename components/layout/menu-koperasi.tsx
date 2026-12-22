import Link from "next/link";

export function MenuKoperasi({ aktif }: { aktif: "dashboard" | "umkm" }) {
  const kelas = (nama: string) =>
    `rounded-md px-3 py-1.5 text-sm font-medium ${
      aktif === nama
        ? "bg-[#C8102E] text-white"
        : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <nav className="flex gap-2 border-b bg-white px-4 py-2">
      <Link href="/cooperative/dashboard" className={kelas("dashboard")}>
        Dashboard
      </Link>
      <Link href="/cooperative/umkm" className={kelas("umkm")}>
        Data UMKM
      </Link>
    </nav>
  );
}
