# Tahap 7: laporan, impor Excel, dashboard per peran

## Pasang (proyek Anda yang sudah berjalan)
1. Ekstrak zip. Salin folder `app`, `lib`, `components` ke root proyek (timpa jika ditanya).
   File lama yang diganti: `components/layout/menu-koperasi.tsx`,
   `app/cooperative/dashboard/page.tsx`, `app/cooperative/penjualan/page.tsx`.
2. Supabase -> SQL Editor -> jalankan SEKALI isi `supabase/lengkap/PEMBARUAN-TAHAP-7.sql`
   (sama dengan `supabase/migrations/20261224000700_laporan.sql`, pilih salah satu).
   JANGAN jalankan `00-SETUP-LENGKAP.sql` di proyek yang sudah berjalan.
3. Jalankan `supabase/lengkap/PEMERIKSAAN.sql` di SQL Editor: kolom "ada" harus true semua (30 baris).
4. Tidak ada paket npm baru. Cukup `npm install` jika diminta.
5. `npm run dev`, uji, lalu `npm run build`, commit, push.

## Cara uji
- Manajer: menu Laporan (pilih Hari ini / 7 hari / Bulan ini), unduh Excel.
- Manajer: menu Impor -> unduh template barang -> isi -> Periksa file -> Impor.
- Dashboard: grafik 7 hari muncul untuk manajer; kasir hanya melihat tombol Kasir.
- Penjualan: kolom Cari (nomor transaksi atau nama pelanggan).

## Jika error "Could not find the function ... report_summary"
Jalankan: `notify pgrst, 'reload schema';` lalu muat ulang halaman.
