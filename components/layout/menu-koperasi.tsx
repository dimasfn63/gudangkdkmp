import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer } from "@/lib/auth/peran";

type Menu = "dashboard" | "kasir" | "penjualan" | "laporan" | "umkm" | "stok" | "impor" | "petugas";

// Menu menyesuaikan peran: manajer melihat semua, kasir hanya Kasir dan
// Penjualan, petugas gudang hanya Stok. (Hak akses sebenarnya dijaga database.)
export async function MenuKoperasi({ aktif }: { aktif: Menu }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const koperasi = data?.claims ? await ambilKoperasiSaya(supabase) : null;
  const peran =
    koperasi && data?.claims
      ? await ambilPeranSaya(supabase, koperasi.id, data.claims.sub)
      : null;

  const manajer = adalahManajer(peran);
  const semua: { menu: Menu; href: string; teks: string; boleh: boolean }[] = [
    { menu: "dashboard", href: "/cooperative/dashboard", teks: "Dashboard", boleh: true },
    { menu: "kasir", href: "/cooperative/kasir", teks: "Kasir", boleh: manajer || peran === "cashier" },
    { menu: "penjualan", href: "/cooperative/penjualan", teks: "Penjualan", boleh: manajer || peran === "cashier" },
    { menu: "laporan", href: "/cooperative/laporan", teks: "Laporan", boleh: manajer },
    { menu: "umkm", href: "/cooperative/umkm", teks: "Data UMKM", boleh: manajer || peran === null },
    { menu: "stok", href: "/cooperative/stok", teks: "Stok", boleh: manajer || peran === "warehouse" },
    { menu: "impor", href: "/cooperative/impor", teks: "Impor", boleh: manajer },
    { menu: "petugas", href: "/cooperative/petugas", teks: "Petugas", boleh: manajer },
  ];

  const kelas = (nama: Menu) =>
    `shrink-0 rounded-md px-3 py-1.5 text-sm font-medium ${
      aktif === nama ? "bg-[#C8102E] text-white" : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <nav className="flex gap-2 overflow-x-auto border-b bg-white px-4 py-2 print:hidden">
      {semua
        .filter((m) => m.boleh)
        .map((m) => (
          <Link key={m.menu} href={m.href} className={kelas(m.menu)}>
            {m.teks}
          </Link>
        ))}
    </nav>
  );
}
