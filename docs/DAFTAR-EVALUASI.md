# Daftar kekurangan yang diketahui (untuk dievaluasi)

Belum ada / perlu keputusan:
1. Impor format Agrinas: saat ini format umum. Perlu contoh file Agrinas.
2. Pembayaran Transfer/QRIS hanya label, belum ada pencocokan mutasi.
3. Belum ada shift/modal laci kasir dan tutup kas.
4. Belum ada batas subsidi per NIK (sengaja tidak menyimpan NIK).
5. Belum ada retur barang dari pelanggan selain pembatalan seluruh transaksi.
6. Belum ada pembelian/penerimaan dari pemasok (barang masuk dicatat manual per barang).
7. Belum ada stok opname (koreksi massal); koreksi lewat catatan masuk/keluar.
8. Belum ada kirim struk lewat WhatsApp dan cetak printer thermal khusus (hanya cetak browser).
9. Diskon per barang belum ada (diskon per transaksi saja).
10. Laba kotor memakai harga beli saat transaksi; belum ada biaya operasional.
11. Dashboard Super Admin masih sederhana (belum ada ringkasan lintas koperasi).
12. Cadangan data: andalkan fitur backup Supabase (cek paket Supabase Anda).
13. Belum ada tes otomatis aplikasi; pengujian dilakukan manual dan lewat skrip SQL.
14. Impor maksimal 1000 baris/800 KB per file; untuk lebih, pecah file.
15. Mode offline penuh (kasir tetap jalan tanpa internet) belum ada.
