import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ambilKoperasiSaya } from "@/lib/auth/koperasi";
import { ambilPeranSaya, adalahManajer, type PeranKoperasi } from "@/lib/auth/peran";
import { logout } from "@/lib/auth/actions";
import "@/app/tema-gelap.css";
import "@/app/shell-koperasi.css";
import { PembungkusTema } from "@/components/layout/tema";
import { SidebarKoperasi, type KelompokMenu } from "@/components/layout/sidebar-koperasi";
import { Memuat } from "@/components/layout/memuat";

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
    { item: [{ href: "/cooperative/dashboard", teks: "Ringkasan", ikon: "ringkasan", desc: "Omzet, stok menipis, dan aktivitas terbaru" }] },
  ];
  if (jual) {
    kelompok.push({
      judul: "Harian",
      ikon: "g_harian",
      item: [
        { href: "/cooperative/kasir", teks: "Kasir", ikon: "kasir", desc: "Catat penjualan, diskon, dan cetak struk" },
        { href: "/cooperative/shift", teks: "Shift kasir", ikon: "shift", desc: "Buka dan tutup shift, kas masuk dan keluar" },
        { href: "/cooperative/penjualan", teks: "Riwayat penjualan", ikon: "riwayat", desc: "Cari nota, struk, retur, dan pembatalan" },
      ],
    });
  }
  if (gudang) {
    kelompok.push({
      judul: "Barang",
      ikon: "g_barang",
      item: [
        { href: "/cooperative/stok", teks: "Stok barang", ikon: "stok", desc: "Daftar barang, harga, dan stok" },
        { href: "/cooperative/penerimaan", teks: "Penerimaan barang", ikon: "penerimaan", desc: "Barang masuk dari pemasok" },
        { href: "/cooperative/pemasok", teks: "Pemasok", ikon: "pemasok", desc: "Daftar pemasok" },
        { href: "/cooperative/opname", teks: "Stok opname", ikon: "opname", desc: "Hitung ulang stok fisik" },
        { href: "/cooperative/kedaluwarsa", teks: "Kedaluwarsa", ikon: "kedaluwarsa", desc: "Barang yang segera atau sudah kedaluwarsa" },
        { href: "/cooperative/stb", teks: "Surat terima barang", ikon: "stb", desc: "Buat dan cetak STB" },
      ],
    });
  }
  if (manajer) {
    kelompok.push({
      judul: "Data dan laporan",
      ikon: "g_data",
      item: [
        { href: "/cooperative/umkm", teks: "Data UMKM", ikon: "umkm", desc: "Pendataan UMKM desa" },
        { href: "/cooperative/laporan", teks: "Laporan", ikon: "laporan", desc: "Laporan penjualan, laba, dan Excel" },
        { href: "/cooperative/impor", teks: "Impor Excel", ikon: "impor", desc: "Impor barang dan UMKM dari Excel" },
      ],
    });
    kelompok.push({
      judul: "Simpan pinjam",
      ikon: "g_simpan",
      item: [
        { href: "/cooperative/anggota", teks: "Anggota dan simpanan", ikon: "anggota", desc: "Data anggota, simpanan pokok, wajib, sukarela" },
        { href: "/cooperative/pinjaman", teks: "Pinjaman", ikon: "pinjaman", desc: "Pencairan, jadwal, dan angsuran" },
        { href: "/cooperative/shu", teks: "SHU / RAT", ikon: "shu", desc: "Hitung dan bagikan SHU" },
        { href: "/cooperative/setoran", teks: "Setoran Agrinas", ikon: "setoran", desc: "Catat setoran uang ke Agrinas" },
      ],
    });
    kelompok.push({
      judul: "Surat",
      ikon: "g_surat",
      item: [
        { href: "/cooperative/surat", teks: "Generator surat", ikon: "surat", desc: "Tulis, simpan, dan cetak surat" },
        { href: "/cooperative/surat/kop", teks: "Kop surat", ikon: "kop", desc: "Logo, nama, alamat, dan penandatangan" },
      ],
    });
    kelompok.push({
      judul: "Pengaturan",
      ikon: "g_atur",
      item: [{ href: "/cooperative/petugas", teks: "Petugas", ikon: "petugas", desc: "Tambah, nonaktifkan, dan reset sandi petugas" }],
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
  const grupTutup = decodeURIComponent(kuki.get("grup")?.value ?? "").split("|").filter(Boolean);
  const menu = susunMenu(peran);
  const bisaJual = adalahManajer(peran) || peran === "cashier";

  return (
    <PembungkusTema awalGelap={gelap}>
      <SidebarKoperasi
        kelompok={menu}
        awalGrupTutup={grupTutup}
        aksiUtama={bisaJual ? { href: "/cooperative/kasir", teks: "Kasir", ikon: "kasir" } : undefined}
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
    <Suspense fallback={<Memuat varian="layar" />}>
      <Cangkang>{children}</Cangkang>
    </Suspense>
  );
}
