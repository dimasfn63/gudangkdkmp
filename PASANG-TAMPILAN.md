# Paket Tampilan: sidebar baru, HP + laptop, mode gelap

Tidak perlu SQL. Tidak ada variabel lingkungan baru.

1. Ekstrak zip ke `D:\WEB\kdkmp\gudangkdkmp` dan pilih "Replace" untuk berkas yang sama.
   Isi zip hanya 5 berkas (jangan menimpa `app/layout.tsx`, `components/ui`, `lib/supabase`, `.env.local`):
   - `app/tema-gelap.css` (baru)
   - `app/cooperative/layout.tsx`
   - `app/super-admin/layout.tsx` (baru)
   - `components/layout/sidebar-koperasi.tsx`
   - `components/layout/tema.tsx` (baru)
2. Jika ikon tidak muncul / error "lucide-react": `npm install lucide-react`
3. `npm run build`, lalu commit dan push.

Cara pakai
- Tombol panah di kepala sidebar: ciutkan / lebarkan (pilihan diingat).
- Ikon bulan/matahari: mode gelap / terang (diingat lewat cookie, tanpa kedip).
- Di HP: tombol garis tiga di kiri atas membuka menu; tutup dengan tombol X, Escape, atau ketuk menu.
- Mode gelap berlaku di menu koperasi dan Super Admin (di Super Admin tombolnya melayang di kanan bawah).
