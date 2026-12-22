# SI-KDKMP: instalasi dan konfigurasi

## 1. Kebutuhan
- Node.js LTS, Git, VS Code (atau GitHub Codespaces)
- Akun GitHub, Supabase, dan Vercel

## 2. Variabel environment
Salin `.env.example` menjadi `.env.local`, lalu isi tiga nilainya dari Supabase
(Project Settings -> API Keys):

| Variabel | Sifat |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Boleh publik. Bentuk: `https://xxxx.supabase.co` (tanpa `/` di akhir) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Boleh publik (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | **RAHASIA** (`sb_secret_...`). Hanya server. Jangan commit |

Isi ketiganya juga di Vercel: Project -> Settings -> Environment Variables,
lalu **Redeploy**.

## 3. Database
1. Supabase -> SQL Editor -> New query.
2. Tempel isi `supabase/migrations/20261220000100_tahap1a_fondasi.sql`, klik Run (sekali saja).
3. Jadikan akun Anda Super Admin (buat dulu di Authentication -> Users, centang Auto Confirm):
   ```sql
   insert into public.platform_admins (user_id)
   select id from auth.users where email = 'EMAIL_ANDA@contoh.com';
   ```
4. Jangan menonaktifkan RLS pada tabel mana pun.

## 4. Menjalankan
```
npm install
npm run dev      # http://localhost:3000
npm run build    # cek sebelum push
```

## 5. GitHub Codespaces
1. Di repositori GitHub: Code -> Codespaces -> Create codespace.
2. Buat `.env.local` di terminal Codespaces (isi seperti `.env.example`).
3. `npm install`, lalu `npm run dev`. Buka tab Ports untuk melihat alamatnya.
4. Secrets bisa disimpan di GitHub -> Settings -> Codespaces -> Secrets.

## 6. Alur akun
- Super Admin membuat koperasi dan akun manajer di `/super-admin/koperasi/baru`.
- Manajer masuk di `/login` dan menggantinya lewat menu "Ganti kata sandi".
- Tidak ada pendaftaran publik.
