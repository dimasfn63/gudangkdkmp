# Homepage Gudang-KDKMP

Syarat: paket-sidebar-v2 dan paket-logo sudah terpasang (memakai app/shell-koperasi.css, app/tema-gelap.css,
components/layout/tema.tsx, dan public/logo-gudang.png).

Salin ke proyek (timpa file bernama sama):
- app/page.tsx (ditulis ulang), app/beranda.css (BARU)
- components/beranda/* (BARU: navbar, bagian, mockup-dashboard, data, logo, tahun)
- lib/supabase/proxy.ts (satu perubahan: pengguna yang sudah login dan membuka "/" diarahkan ke /dashboard)

Tidak ada SQL. Tidak menyentuh /login, /cooperative/*, Supabase, atau app/layout.tsx.
Restart npm run dev, lalu buka http://localhost:3000.
Ubah teks fitur dan menu di components/beranda/data.ts.
