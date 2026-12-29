# Logo Gudang KDKMP

Salin ke proyek (timpa file bernama sama):
- public/logo-gudang.png (BARU, logo transparan 512 px)
- app/favicon.ico, app/icon.png, app/apple-icon.png (BARU/menggantikan; Next.js memakainya otomatis sebagai favicon)
- components/layout/sidebar-koperasi.tsx (versi Anda, hanya logo diganti gambar)
- app/shell-koperasi.css (versi Anda, ditambah kelas .gk-logo-img)
- app/page.tsx, app/login/page.tsx (logo di halaman depan dan masuk)

Jika app/page.tsx atau app/login/page.tsx sudah Anda ubah sendiri, jangan ditimpa; cukup tambahkan
<img src="/logo-gudang.png" alt="" width={36} height={36} /> di tempat yang diinginkan.

Setelah itu hentikan npm run dev, jalankan lagi, dan tekan Ctrl+Shift+R.
Favicon sering tertahan cache browser: bila masih lama, buka di jendela privat atau hapus cache situs.
