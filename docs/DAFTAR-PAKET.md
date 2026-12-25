# Daftar paket dan urutan pemasangan Gudang KDKMP

## A. Urutan SQL (Supabase SQL Editor, SEKALI per file)
Proyek Anda sudah menjalankan nomor 1-7. Tinggal nomor 8.

| No | File | Isi |
|----|------|-----|
| 1 | 20261220000100_tahap1a_fondasi.sql | profil, koperasi, keanggotaan, RLS |
| 2 | 20261222000200_izin_tabel.sql | GRANT tabel |
| 3 | 20261222000300_umkm.sql | tabel UMKM |
| 4 | 20261222000400_stok.sql | barang, buku stok, view stok |
| 5 | 20261223000500_kasir.sql | penjualan, create_sale, void_sale |
| 6 | 20261223000600_petugas.sql | kasir boleh jual, gudang boleh stok, list_staff |
| 7 | 20261224000700_laporan.sql | fungsi laporan |
| 8 | 20261225000800_tahap8.sql | shift, diskon barang, retur, pemasok, penerimaan, opname, ringkasan Super Admin, laporan baru |

Proyek Supabase BARU/kosong: jalankan cukup `00-SETUP-LENGKAP.sql` (berisi 1-8 berurutan),
lalu jadikan akun Anda Super Admin:
```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'EMAIL_ANDA@contoh.com';
```
(buat akunnya dulu di Authentication -> Users, centang Auto Confirm)

Cek kelengkapan kapan saja: jalankan `PEMERIKSAAN.sql`.

## B. Paket npm
next, react, react-dom, @supabase/supabase-js, @supabase/ssr, zod, exceljs,
tailwindcss, lucide-react, shadcn/ui (Button). Tahap 8 TIDAK menambah paket baru.
Jika pernah menambah paket: commit `package.json` DAN `package-lock.json`.

## C. Variabel lingkungan (.env.local dan Vercel)
- NEXT_PUBLIC_SUPABASE_URL (https://xxxx.supabase.co, tanpa garis miring di akhir)
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- SUPABASE_SECRET_KEY (RAHASIA, server saja, jangan di-commit)
Setelah mengubah variabel di Vercel: Redeploy.

## D. Kebiasaan aman
- Jangan matikan RLS. Jangan commit `.env.local`. `npm run build` sebelum push.
- Kata sandi awal petugas disampaikan pribadi.
