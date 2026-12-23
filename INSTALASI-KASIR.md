# Tahap 5: Kasir (diskon + PPN)

1. Ekstrak zip. Salin folder `app`, `lib`, `components`, `supabase` ke root proyek (timpa jika ditanya).
   File yang diganti: `components/layout/menu-koperasi.tsx` dan `app/cooperative/dashboard/page.tsx`.
2. Supabase -> SQL Editor -> jalankan SEKALI isi `supabase/migrations/20261223000500_kasir.sql`.
   Jika nanti muncul PGRST205/PGRST202, jalankan: `notify pgrst, 'reload schema';`
3. Restart `npm run dev`, lalu uji sebagai manajer.
4. `npm run build`, lalu commit dan push.

Tarif PPN: ubah `TARIF_PPN` di `lib/kasir.ts` (default 11).
Harga jual dianggap belum termasuk PPN.
