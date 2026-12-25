# Daftar kekurangan yang diketahui (untuk dievaluasi)

Sudah selesai di tahap 8: shift kasir, penerimaan dari pemasok, retur, stok opname,
diskon per barang, struk WhatsApp, dashboard Super Admin, sidebar.

Masih belum ada:
1. Impor format Agrinas (sistem Agrinas tidak bisa di-screenshot; pakai format umum).
2. Transfer/QRIS hanya label, tanpa pencocokan mutasi.
3. Retur belum bisa dibatalkan; koreksi dengan transaksi baru.
4. Pembatalan penerimaan ditolak jika stok sudah terpakai (perlu opname/koreksi).
5. Belum ada hutang ke pemasok dan pembayaran faktur.
6. Belum ada pindah stok antar gudang/koperasi.
7. Belum ada kas masuk/keluar di dalam shift (misal beli bensin dari laci).
8. Struk dicetak lewat browser (bukan printer thermal khusus); WhatsApp lewat tautan, bukan otomatis.
9. Laba kotor belum memperhitungkan biaya operasional.
10. Retur tunai memotong laci pada shift petugas yang memproses.
11. Mode offline belum ada (sengaja ditunda).
12. Tidak ada tes otomatis aplikasi; pengujian lewat skrip SQL dan uji manual.
13. Cadangan data: andalkan fitur backup Supabase.
