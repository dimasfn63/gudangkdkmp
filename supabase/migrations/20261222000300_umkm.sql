-- =====================================================================
-- SI-KDKMP Tahap 3: pendataan UMKM per koperasi
-- Jalankan SEKALI di Supabase SQL Editor.
-- =====================================================================

create table public.umkm (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  business_name  text not null
    check (char_length(business_name) between 2 and 120),
  business_type  text not null
    check (business_type in ('kuliner','pertanian','kerajinan','perdagangan','jasa','lainnya')),
  description    text check (description is null or char_length(description) <= 500),
  owner_name     text not null
    check (char_length(owner_name) between 2 and 100),
  phone          text check (phone is null or phone ~ '^[0-9+() -]{8,20}$'),
  address        text check (address is null or char_length(address) <= 200),
  rt             text check (rt is null or rt ~ '^[0-9]{1,3}$'),
  rw             text check (rw is null or rw ~ '^[0-9]{1,3}$'),
  village        text check (village is null or char_length(village) <= 80),
  status         text not null default 'active'
    check (status in ('active','inactive')),
  notes          text check (notes is null or char_length(notes) <= 500),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Cegah data ganda dalam satu koperasi (nama usaha + pemilik yang sama)
create unique index umkm_unik_per_koperasi
  on public.umkm (cooperative_id, lower(business_name), lower(owner_name));
create index umkm_cooperative_idx on public.umkm (cooperative_id);

create trigger umkm_set_updated_at
  before update on public.umkm
  for each row execute function public.set_updated_at();

-- Keamanan: RLS aktif. Anggota koperasi boleh melihat; hanya admin koperasi
-- dan manajer yang boleh menambah/mengubah. Tidak ada kebijakan hapus
-- (gunakan status "nonaktif").
alter table public.umkm enable row level security;

create policy "umkm_select"
  on public.umkm for select to authenticated
  using (
    public.is_platform_admin()
    or public.is_cooperative_member(cooperative_id)
  );

create policy "umkm_insert"
  on public.umkm for insert to authenticated
  with check (
    public.has_cooperative_role(cooperative_id, array['cooperative_admin', 'manager'])
    and created_by = (select auth.uid())
  );

create policy "umkm_update"
  on public.umkm for update to authenticated
  using (
    public.has_cooperative_role(cooperative_id, array['cooperative_admin', 'manager'])
  )
  with check (
    public.has_cooperative_role(cooperative_id, array['cooperative_admin', 'manager'])
  );

-- Izin tabel (GRANT)
grant select, insert, update on public.umkm to authenticated;
grant all on public.umkm to service_role;
