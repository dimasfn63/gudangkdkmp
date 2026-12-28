# Paket A: kas shift, batal retur, struk thermal, kedaluwarsa

## 1. SQL (Supabase > SQL Editor)
Prasyarat: SQL tahap 8 sudah dijalankan.
1. Buka `supabase/lengkap/PEMBARUAN-PAKET-A.sql`, salin seluruh isinya, jalankan (Run).
2. Jalankan `supabase/lengkap/PEMERIKSAAN-PAKET-A.sql`. Harus 8 baris, semua `true`.
(Proyek Supabase BARU yang masih kosong: cukup jalankan `00-SETUP-LENGKAP.sql`, sudah termasuk Paket A.)

## 2. Kode
Ekstrak zip ke `D:\WEB\kdkmp\gudangkdkmp`, pilih Replace. Lalu `npm run build`, commit, push.

## Cara pakai
- Shift kasir: bagian "Kas masuk / keluar" untuk uang di luar penjualan. Ikut dihitung pada "seharusnya ada di laci". Kas keluar tidak boleh melebihi isi laci. Kesalahan input dikoreksi dengan catatan lawannya.
- Batal retur (manajer): di struk, di bawah daftar Retur. Stok kembali berkurang dan uang retur tidak dihitung lagi di laporan dan shift. Retur tunai hanya bisa dibatalkan selama shift-nya masih terbuka. Setelah retur dibatalkan, transaksi bisa diretur ulang atau dibatalkan penuh.
- Struk thermal: di halaman struk pilih Thermal 80 mm / 58 mm / A4, lalu Cetak struk, dan pilih printer thermal di jendela cetak (printer perlu terpasang di komputer/HP).
- Kedaluwarsa: isi tanggal saat Penerimaan barang (per baris) atau di Ubah barang. Menu Barang > Kedaluwarsa menampilkan yang lewat dan yang segera (7/30/90 hari).

## Batasan (jujur)
- Tanggal kedaluwarsa disimpan satu per barang (yang terdekat dari stok yang ada), bukan per batch. Setelah batch lama habis, perbarui lewat Ubah barang bila perlu.
- Pembatalan kas masuk/keluar belum ada; koreksi dengan catatan lawannya.
- Cetak langsung ke printer Bluetooth tanpa dialog cetak belum ada.
