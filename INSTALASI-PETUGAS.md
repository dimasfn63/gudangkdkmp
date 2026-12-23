# Tahap 6: Kelola petugas

1. Ekstrak zip. Salin folder `app`, `lib`, `components`, `supabase` ke root proyek (timpa jika ditanya).
   File lama yang diganti: `components/layout/menu-koperasi.tsx`.
2. Supabase -> SQL Editor -> jalankan SEKALI `supabase/migrations/20261223000600_petugas.sql`.
3. Restart `npm run dev`. Masuk sebagai manajer -> menu Petugas.
4. Uji: buat akun kasir, masuk di jendela/penyamaran lain; kasir hanya melihat Dashboard, Kasir, Penjualan.
5. `npm run build`, commit, push.

Peran: Kasir = jual + lihat penjualan (tidak bisa batalkan). Petugas gudang = catat stok masuk/keluar.
Petugas nonaktif langsung tidak bisa memakai aplikasi.
