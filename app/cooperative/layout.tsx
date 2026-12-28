import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer, type PeranKoperasi } from "@/lib/auth/peran";
import { logout } from "@/lib/auth/actions";
import "@/app/tema-gelap.css";
import { PembungkusTema } from "@/components/layout/tema";
import { SidebarKoperasi, type KelompokMenu } from "@/components/layout/sidebar-koperasi";

export const metadata = {
  title: { default: "Gudang KDKMP", template: "%s | Gudang KDKMP" },
};

const NAMA_PERAN: Record<PeranKoperasi, string> = {
  cooperative_admin: "Admin koperasi",
  manager: "Manajer",
  cashier: "Kasir",
  warehouse: "Petugas gudang",
};

function susunMenu(peran: PeranKoperasi | null): KelompokMenu[] {
  const manajer = adalahManajer(peran);
  const jual = manajer || peran === "cashier";
  const gudang = manajer || peran === "warehouse";

  const kelompok: KelompokMenu[] = [
    { item: [{ href: "/cooperative/dashboard", teks: "Ringkasan", ikon: "ringkasan" }] },
  ];
  if (jual) {
    kelompok.push({
      judul: "Harian",
      item: [
        { href: "/cooperative/kasir", teks: "Kasir", ikon: "kasir" },
        { href: "/cooperative/shift", teks: "Shift kasir", ikon: "shift" },
        { href: "/cooperative/penjualan", teks: "Riwayat penjualan", ikon: "riwayat" },
      ],
    });
  }
  if (gudang) {
    kelompok.push({
      judul: "Barang",
      item: [
        { href: "/cooperative/stok", teks: "Stok barang", ikon: "stok" },
        { href: "/cooperative/penerimaan", teks: "Penerimaan barang", ikon: "penerimaan" },
        { href: "/cooperative/pemasok", teks: "Pemasok", ikon: "pemasok" },
        { href: "/cooperative/opname", teks: "Stok opname", ikon: "opname" },
        { href: "/cooperative/kedaluwarsa", teks: "Kedaluwarsa", ikon: "kedaluwarsa" },
      ],
    });
  }
  if (manajer) {
    kelompok.push({
      judul: "Data dan laporan",
      item: [
        { href: "/cooperative/umkm", teks: "Data UMKM", ikon: "umkm" },
        { href: "/cooperative/laporan", teks: "Laporan", ikon: "laporan" },
        { href: "/cooperative/impor", teks: "Impor Excel", ikon: "impor" },
      ],
    });
    kelompok.push({
      judul: "Simpan pinjam",
      item: [
        { href: "/cooperative/anggota", teks: "Anggota dan simpanan", ikon: "anggota" },
        { href: "/cooperative/pinjaman", teks: "Pinjaman", ikon: "pinjaman" },
        { href: "/cooperative/shu", teks: "SHU / RAT", ikon: "shu" },
        { href: "/cooperative/setoran", teks: "Setoran Agrinas", ikon: "setoran" },
      ],
    });
    kelompok.push({
      judul: "Pengaturan",
      item: [{ href: "/cooperative/petugas", teks: "Petugas", ikon: "petugas" }],
    });
  }
  return kelompok;
}

async function Cangkang({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const koperasi = await ambilKoperasiSaya(supabase);
  if (!koperasi) return <>{children}</>; // halaman anak yang mengarahkan

  const peran = await ambilPeranSaya(supabase, koperasi.id, data.claims.sub);

  const { data: profil } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", data.claims.sub)
    .maybeSingle();
  const namaPengguna =
    (profil?.full_name as string | null | undefined)?.trim() || data.claims.email || "Pengguna";

  const kuki = await cookies();
  const gelap = kuki.get("tema")?.value === "gelap";
  const ciut = kuki.get("sidebar")?.value === "ciut";

  return (
    <PembungkusTema awalGelap={gelap}>
      <SidebarKoperasi
        kelompok={susunMenu(peran)}
        namaKoperasi={koperasi.name}
        namaPengguna={namaPengguna}
        namaPeran={peran ? NAMA_PERAN[peran] : "Anggota"}
        awalCiut={ciut}
        keluar={logout}
      >
        {children}
      </SidebarKoperasi>
    </PembungkusTema>
  );
}

export default function CooperativeLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="p-8">Memuat...</p>}>
      <Cangkang>{children}</Cangkang>
    </Suspense>
  );
}
