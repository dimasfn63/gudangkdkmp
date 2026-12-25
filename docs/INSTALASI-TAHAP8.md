# Tahap 8: Gudang KDKMP (sidebar, shift, retur, penerimaan, opname, dll.)

## Pasang di proyek yang sudah berjalan
1. Ekstrak zip. Salin folder `app`, `lib`, `components` ke root proyek `gudangkdkmp` (timpa jika ditanya).
   Zip ini TIDAK menyentuh `app/layout.tsx`, `components/ui`, `lib/supabase`, dan `.env.local`.
2. Supabase -> SQL Editor -> jalankan SEKALI isi `supabase/lengkap/PEMBARUAN-TAHAP-8.sql`
   (sama dengan `supabase/migrations/20261225000800_tahap8.sql`, pilih salah satu).
   JANGAN jalankan `00-SETUP-LENGKAP.sql` di proyek yang sudah berjalan.
3. Jalankan `supabase/lengkap/PEMERIKSAAN.sql`: semua baris kolom "ada" harus true (54 baris).
4. Tidak ada paket npm baru.
5. `npm run dev`, uji (di bawah), lalu `npm run build`, commit, push.

## PENTING: perubahan perilaku
- Setiap transaksi kasir sekarang WAJIB punya shift terbuka. Saat pertama membuka menu Kasir,
  isi modal laci (boleh 0) dan tekan Buka shift. Tutup shift lewat menu Shift kasir.
- Penjualan lama tetap aman (tidak punya shift; tidak masuk hitungan laci).
- Transaksi yang sudah punya retur tidak bisa dibatalkan seluruhnya.
- Menu sekarang di sidebar kiri (ponsel: tombol Menu di atas).

## Cara uji
1. Kasir -> buka shift -> jual dengan diskon per barang + diskon transaksi + PPN -> cek struk.
2. Struk -> tombol WhatsApp (nomor otomatis terisi jika pelanggan UMKM punya telepon).
3. Struk (manajer) -> Retur sebagian -> cek stok bertambah dan laporan berkurang.
4. Shift kasir -> tutup shift -> cek selisih.
5. Pemasok -> tambah; Penerimaan barang -> buat; cek stok naik; batalkan.
6. Stok opname -> isi hasil hitung -> cek stok dikoreksi.
7. Masuk sebagai Super Admin -> ringkasan lintas koperasi.

## Jika muncul "Could not find the function ..."
Jalankan `notify pgrst, 'reload schema';` lalu muat ulang.
