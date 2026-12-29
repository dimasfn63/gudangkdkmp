# Paket C: Surat Terima Barang (STB) dan Generator Surat

Pasang paket-sidebar-v2.zip lebih dulu (bila belum), baru paket ini.

## 1. Supabase (SQL Editor, satu kali)
1. Buka `supabase/lengkap/PEMBARUAN-PAKET-C.sql`, salin semua isinya, jalankan (Run).
2. Jalankan `supabase/lengkap/PEMERIKSAAN-PAKET-C.sql`. Harus muncul 15 baris, semuanya `true`.

## 2. Kode
Salin semua folder/file di zip ini ke proyek, timpa file bernama sama.
File lama yang berubah: `app/cooperative/layout.tsx`, `components/layout/sidebar-koperasi.tsx`, `lib/pesan-db.ts`.
Lalu restart `npm run dev`, tekan Ctrl+Shift+R.

## 3. Cara pakai
- Menu Barang > Surat terima barang: buat STB, pratinjau, tombol "Cetak / simpan PDF" (pilih "Simpan sebagai PDF" di jendela cetak). Bisa diubah, dibatalkan dengan alasan.
- Menu Surat > Kop surat (manajer): isi logo, nama, alamat, kota, kode nomor surat, penandatangan. Dipakai di STB dan surat.
- Menu Surat > Generator surat (manajer): tulis surat bebas, nomor otomatis bila dikosongkan (001/KODE/XII/2026), status Draf/Final/Arsip, cari dan filter.
- Hak akses: STB untuk manajer/admin dan petugas gudang; kop dan surat hanya manajer/admin.
- STB tidak mengubah stok.
