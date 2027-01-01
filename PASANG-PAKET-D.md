# Paket D: Pengajuan akses + tautan undangan + loading screen berlogo

Pasang paket sebelumnya lebih dulu (sampai perbaikan-tinggi). Paket ini menimpa beberapa file yang sudah ada.

## 1. Supabase (SQL Editor, satu kali)
1. Buka `supabase/lengkap/PEMBARUAN-PAKET-D.sql`, salin semua isinya, jalankan (Run).
2. Jalankan `supabase/lengkap/PEMERIKSAAN-PAKET-D.sql`. Harus muncul 15 baris, semuanya `true`.

## 2. Kode
Salin semua folder/file di zip ini ke proyek, timpa file bernama sama. Tidak ada variabel environment baru
(memakai `SUPABASE_SECRET_KEY` yang sudah ada di `.env.local` dan di Vercel). Restart `npm run dev`, tekan Ctrl+Shift+R.

## 3. Alur
1. Calon pengguna membuka `/daftar` (tombol "Ajukan Akses" di beranda dan login), mengisi data, lalu mengirim. Belum ada akun yang dibuat.
2. Super Admin membuka **Pengajuan akses** (tombol di Dashboard Super Admin). Pilih Setujui atau Tolak (dengan alasan).
3. Saat Setujui: koperasi dibuat dan muncul **tautan undangan** untuk manajer. Tautan hanya tampil sekali: salin, atau klik "Kirim lewat WhatsApp".
4. Penerima membuka tautan, mengisi kata sandinya sendiri, lalu masuk lewat `/login`. Tautan berlaku 7 hari dan sekali pakai.
5. Menu **Undangan**: daftar undangan, "Buat tautan baru" (tautan lama otomatis mati), "Cabut", dan "Undang langsung" untuk menambah pengguna di koperasi yang sudah ada.

## 4. Keamanan
- Pengajuan publik masuk lewat server saja; tabel tidak bisa ditulis dari browser. Batas: 5 pengajuan per jaringan per jam, 1 pengajuan menunggu per email, ada kolom jebakan bot.
- Token undangan disimpan sebagai hash (SHA-256), bukan teks asli. Super Admin pun tidak bisa melihat tautan lama; buat tautan baru bila hilang.
- Pengajuan dan undangan hanya bisa dibaca Super Admin. Email undangan harus sama dengan email akun yang dibuat.
- Email tidak dikirim otomatis (belum ada layanan email). Tautan dibagikan lewat WhatsApp/salin.

## 5. Loading screen
Logo aplikasi dengan cincin berputar tampil saat halaman dimuat (layar penuh) dan di dalam area konten saat pindah menu. Mengikuti mode terang/gelap perangkat; animasi mati bila pengguna memilih "kurangi gerakan".
File baru: `components/layout/memuat.tsx`, `app/memuat.css`, `app/loading.tsx`, `app/cooperative/loading.tsx`, `app/super-admin/loading.tsx`.
Teks "Memuat..." lama di semua halaman diganti komponen ini (itu sebabnya banyak file berubah).
