# Paket B: anggota + simpanan, pinjaman, SHU/RAT, setoran ke Agrinas

Pasang Paket A lebih dulu (SQL dan kode). Paket B butuh SQL Paket A sudah dijalankan.

## 1. SQL (Supabase > SQL Editor)
1. Salin seluruh isi `supabase/lengkap/PEMBARUAN-PAKET-B.sql`, jalankan (Run).
2. Jalankan `supabase/lengkap/PEMERIKSAAN-PAKET-B.sql`. Semua baris harus `true` (24 baris).
(Proyek Supabase BARU yang kosong: cukup `00-SETUP-LENGKAP.sql`, sudah termasuk Paket A dan B.)

## 2. Kode
Ekstrak zip ke `D:\WEB\kdkmp\gudangkdkmp`, pilih Replace. Lalu `npm run build`, commit, push.
Menu baru "Simpan pinjam" muncul untuk manajer/admin koperasi saja (kasir dan petugas gudang tidak melihatnya dan ditolak oleh database).

## Cara kerja
- **Anggota dan simpanan**: tambah anggota (nomor A-0001 dst, tanpa NIK). Simpanan pokok, wajib, sukarela: setor dan tarik. Pokok dan wajib hanya bisa ditarik bila anggota nonaktif; sukarela kapan saja selama saldo cukup. Salah input dibatalkan, tidak dihapus.
- **Pinjaman**: jasa flat per bulan dari pokok awal (mis. 1.000.000, 2%/bulan, 5 bulan = jasa 100.000, total 1.100.000, angsuran 220.000). Jadwal angsuran dibuat otomatis; selisih pembulatan di angsuran terakhir. Status Terlambat/menunggak dihitung otomatis dari jatuh tempo. Pembayaran tidak boleh melebihi sisa; lunas otomatis.
- **SHU/RAT**: manajer mengisi total SHU dan persentase komponen (harus 100%). Jasa simpanan dibagi sesuai saldo simpanan per 31 Desember tahun buku; jasa usaha dibagi sesuai jasa pinjaman yang dibayar anggota selama tahun buku. Bisa diunduh Excel. Hasil bisa dibatalkan dan dihitung ulang.
- **Setoran Agrinas**: pencatatan setoran uang (tanggal, jumlah, cara, nomor bukti), lalu tandai Dikonfirmasi atau Batalkan.

## Batasan (jujur)
- Pencairan pinjaman, simpanan, dan setoran Agrinas hanya pencatatan; tidak mengubah laci kasir maupun laporan penjualan.
- Total SHU diisi manual dari laporan keuangan koperasi; aplikasi belum menghitung laba bersih.
- Penjualan belum terhubung ke anggota, jadi jasa usaha dibagi dari jasa pinjaman (cocok untuk unit simpan pinjam), bukan dari belanja anggota.
- Belum ada denda keterlambatan, jasa menurun, bunga simpanan, maupun unggah foto bukti setoran (hanya nomor bukti).
- Bagian SHU yang tidak punya dasar pembagian (mis. tidak ada jasa pinjaman) ditampilkan sebagai "belum terbagi" untuk diputuskan di RAT.
- Tidak ada uji otomatis di sisi aplikasi; aturan uang diuji pada SQL (anggota, simpanan, pinjaman, SHU, setoran, hak akses).
