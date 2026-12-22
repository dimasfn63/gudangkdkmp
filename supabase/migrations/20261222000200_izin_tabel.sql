-- =====================================================================
-- SI-KDKMP: izin tabel (GRANT). Jalankan SEKALI di Supabase SQL Editor.
-- RLS tetap aktif; GRANT hanya membuka pintu, RLS yang memilah baris.
-- =====================================================================

-- Peran server (dipakai SUPABASE_SECRET_KEY)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Tabel baru di masa depan otomatis boleh diakses peran server
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- Pengguna yang sudah login (dibatasi RLS per baris)
grant usage on schema public to authenticated;
grant select, insert, update on public.cooperatives to authenticated;
grant select, insert, update on public.cooperative_registrations to authenticated;
grant select, insert, update on public.cooperative_memberships to authenticated;
grant select, update on public.profiles to authenticated;
-- platform_admins sengaja TIDAK diberi izin: hanya dibaca lewat is_platform_admin().
