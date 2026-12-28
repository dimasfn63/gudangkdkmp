# Paket Sidebar baru (gaya Lumbung Guyub)

Tidak perlu SQL. Tidak ada variabel lingkungan baru. Ekstrak ke folder proyek, pilih Replace, lalu `npm run build`, commit, push.
Berkas: `app/cooperative/layout.tsx`, `components/layout/sidebar-koperasi.tsx`, `components/layout/palet-menu.tsx` (baru), `components/layout/gulir-halaman.tsx` (baru).

Fitur
- Sidebar: kepala koperasi + tombol ciutkan (juga Ctrl + \), grup menu bisa dilipat (ikon, jumlah menu saat terlipat, diingat), menu dengan tooltip penjelasan, penanda menu aktif, profil + keluar di bawah.
- Bilah atas: tombol kembali, judul halaman, nama koperasi + tanggal dan jam WIB, pencarian menu (Ctrl + K), tombol Kasir, tombol tema gelap.
- Ponsel: bilah menu cepat di bawah (Ringkasan, Kasir, Stok, Laporan/Shift + Menu) dan menu geser.
- Tombol gulir atas/bawah dengan persentase, dan footer.
Pilihan ciut dan grup tersimpan lewat cookie, jadi tidak berkedip saat halaman dimuat.
