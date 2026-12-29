import {
  Boxes, CalendarClock, ClipboardCheck, Clock, FileBarChart, FileCheck, FileUp, HandCoins, LayoutDashboard,
  Landmark, PackagePlus, PieChart, PiggyBank, ShoppingCart, Store, Truck, Users,
  Building2, ListChecks, ShieldCheck, Gauge, Layers, Search, FileText, Rocket,
  type LucideIcon,
} from "lucide-react";

export type Fitur = { ikon: LucideIcon; judul: string; isi: string };
export type KategoriFitur = { id: string; nama: string; fitur: Fitur[] };

export const NAMA_APP = "Gudang-KDKMP";
export const TAGLINE = "Kelola Koperasi Lebih Mudah, Terstruktur, dan Digital.";

export const MENU = [
  { href: "#beranda", teks: "Beranda" },
  { href: "#tentang", teks: "Tentang Aplikasi" },
  { href: "#fitur", teks: "Fitur" },
  { href: "#manfaat", teks: "Manfaat" },
  { href: "#cara-kerja", teks: "Cara Kerja" },
] as const;

export const KEUNGGULAN: Fitur[] = [
  { ikon: Building2, judul: "Pengelolaan Terpusat", isi: "Berbagai aktivitas koperasi dikelola dalam satu sistem." },
  { ikon: ListChecks, judul: "Informasi Terstruktur", isi: "Data operasional tersusun dan mudah ditelusuri." },
  { ikon: ShieldCheck, judul: "Akses Berbasis Peran", isi: "Pengguna memperoleh akses sesuai tanggung jawabnya." },
];

export const KATEGORI: KategoriFitur[] = [
  {
    id: "harian",
    nama: "Operasional Harian",
    fitur: [
      { ikon: LayoutDashboard, judul: "Ringkasan Dashboard", isi: "Menampilkan ringkasan aktivitas dan informasi operasional koperasi." },
      { ikon: ShoppingCart, judul: "Kasir dan Penjualan", isi: "Pencatatan transaksi penjualan, pengelolaan diskon dan struk, serta riwayat transaksi." },
      { ikon: Clock, judul: "Manajemen Shift", isi: "Pencatatan pembukaan dan penutupan shift, serta pemantauan kas masuk dan keluar." },
    ],
  },
  {
    id: "gudang",
    nama: "Persediaan dan Gudang",
    fitur: [
      { ikon: Boxes, judul: "Manajemen Stok Barang", isi: "Pengelolaan daftar barang, pemantauan jumlah persediaan, dan informasi harga barang." },
      { ikon: PackagePlus, judul: "Penerimaan Barang", isi: "Pencatatan barang masuk dan dokumentasi penerimaan dari pemasok." },
      { ikon: Truck, judul: "Manajemen Pemasok", isi: "Pengelolaan informasi pemasok dan riwayat hubungan dengan pemasok." },
      { ikon: ClipboardCheck, judul: "Stok Opname", isi: "Pencocokan stok sistem dengan stok fisik dan dokumentasi hasil pemeriksaan." },
      { ikon: CalendarClock, judul: "Pemantauan Kedaluwarsa", isi: "Identifikasi barang yang mendekati atau sudah melewati tanggal kedaluwarsa." },
    ],
  },
  {
    id: "data",
    nama: "Data dan Pelaporan",
    fitur: [
      { ikon: Store, judul: "Manajemen UMKM", isi: "Pendataan UMKM dan pengelolaan informasi usaha." },
      { ikon: FileBarChart, judul: "Laporan", isi: "Laporan penjualan, informasi laba, dan ekspor laporan." },
      { ikon: FileUp, judul: "Impor Excel", isi: "Membantu memasukkan data barang dan UMKM melalui file Excel." },
    ],
  },
  {
    id: "simpan-pinjam",
    nama: "Keanggotaan dan Simpan Pinjam",
    fitur: [
      { ikon: PiggyBank, judul: "Anggota dan Simpanan", isi: "Pengelolaan data anggota serta pencatatan simpanan pokok, wajib, dan sukarela." },
      { ikon: HandCoins, judul: "Pinjaman", isi: "Pencatatan pinjaman serta pengelolaan jadwal dan angsuran." },
      { ikon: PieChart, judul: "SHU / RAT", isi: "Pengelolaan informasi Sisa Hasil Usaha dan dukungan administrasi pembagian SHU serta RAT." },
      { ikon: Landmark, judul: "Setoran Agrinas", isi: "Pencatatan setoran uang ke Agrinas." },
    ],
  },
  {
    id: "administrasi",
    nama: "Administrasi dan Pengaturan",
    fitur: [
      { ikon: Users, judul: "Manajemen Petugas", isi: "Pengelolaan akun petugas dan pengaturan akses berdasarkan peran." },
      { ikon: FileCheck, judul: "Surat Terima Barang", isi: "Pembuatan dan pencetakan surat terima barang dengan kop koperasi." },
      { ikon: FileText, judul: "Generator Surat", isi: "Penulisan, penomoran, dan pencetakan surat koperasi." },
    ],
  },
];

export const MANFAAT: Fitur[] = [
  { ikon: ListChecks, judul: "Mempermudah pencatatan operasional", isi: "Aktivitas harian dicatat di satu tempat." },
  { ikon: Boxes, judul: "Membantu pemantauan persediaan", isi: "Jumlah barang dan masa kedaluwarsa lebih mudah dipantau." },
  { ikon: Layers, judul: "Memusatkan informasi", isi: "Data tersimpan dalam satu sistem, bukan tersebar di banyak catatan." },
  { ikon: FileBarChart, judul: "Memudahkan penyusunan laporan", isi: "Laporan dapat dilihat dan diekspor dari data yang sudah tercatat." },
  { ikon: Users, judul: "Membantu pembagian tugas", isi: "Hak akses mengikuti peran masing-masing pengguna." },
  { ikon: Rocket, judul: "Mendukung digitalisasi koperasi", isi: "Langkah praktis beralih dari pencatatan manual ke digital." },
];

export const LANGKAH: { judul: string; isi: string; ikon: LucideIcon }[] = [
  { ikon: Gauge, judul: "Login ke aplikasi", isi: "Masuk dengan akun yang dibuat oleh admin aplikasi." },
  { ikon: ShieldCheck, judul: "Masuk sesuai hak akses", isi: "Menu yang tampil menyesuaikan akun dan perannya." },
  { ikon: Search, judul: "Pilih modul", isi: "Buka modul sesuai kebutuhan kerja." },
  { ikon: ListChecks, judul: "Kelola dan catat aktivitas", isi: "Catat transaksi, barang, anggota, dan kegiatan lainnya." },
  { ikon: LayoutDashboard, judul: "Pantau informasi dan laporan", isi: "Lihat ringkasan melalui dashboard dan laporan." },
];
