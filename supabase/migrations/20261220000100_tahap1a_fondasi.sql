-- =====================================================================
-- SI-KDKMP — Tahap 1A: Fondasi database multi-koperasi
-- Jalankan SEKALI di Supabase: SQL Editor -> New query -> tempel -> Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Fungsi umum: mengisi kolom updated_at otomatis
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Tabel
-- ---------------------------------------------------------------------

-- Profil pengguna (kata sandi TIDAK disimpan di sini; dikelola Supabase Auth)
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  username    text,
  whatsapp    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_.]{3,30}$')
);
create unique index profiles_username_key
  on public.profiles (lower(username)) where username is not null;

-- Daftar Super Admin (pengelola pusat). Diisi manual lewat SQL, bukan lewat aplikasi.
create table public.platform_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- Koperasi (tenant)
create table public.cooperatives (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  village      text not null,
  district     text not null,
  regency      text not null,
  province     text not null,
  postal_code  text,
  address      text,
  phone        text,
  email        text,
  logo_path    text,
  status       text not null default 'pending'
    check (status in ('pending', 'active', 'inactive', 'rejected')),
  created_by   uuid references auth.users (id) on delete set null,
  updated_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint cooperatives_postal_code_format
    check (postal_code is null or postal_code ~ '^[0-9]{5}$')
);
-- Cegah koperasi ganda (nama + desa + kecamatan + kabupaten yang sama)
create unique index cooperatives_identity_key
  on public.cooperatives (lower(name), lower(village), lower(district), lower(regency));
create index cooperatives_status_idx on public.cooperatives (status);

-- Pendaftaran koperasi
create table public.cooperative_registrations (
  id                   uuid primary key default gen_random_uuid(),
  registration_number  text not null unique,
  cooperative_id       uuid not null references public.cooperatives (id) on delete cascade,
  applicant_user_id    uuid not null references auth.users (id) on delete cascade,
  chairman_name        text not null,
  chairman_nik         text not null check (chairman_nik ~ '^[0-9]{16}$'),
  chairman_phone       text,
  chairman_email       text,
  chairman_position    text,
  person_in_charge     text,
  status               text not null default 'pending_email_verification'
    check (status in (
      'pending_email_verification',
      'pending_admin_review',
      'approved',
      'needs_revision',
      'rejected'
    )),
  rejection_reason     text,
  reviewed_by          uuid references auth.users (id) on delete set null,
  reviewed_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index cooperative_registrations_applicant_idx
  on public.cooperative_registrations (applicant_user_id);
create index cooperative_registrations_cooperative_idx
  on public.cooperative_registrations (cooperative_id);

-- Keanggotaan pengguna pada koperasi, beserta peran
create table public.cooperative_memberships (
  id              uuid primary key default gen_random_uuid(),
  cooperative_id  uuid not null references public.cooperatives (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  role            text not null
    check (role in ('cooperative_admin', 'manager', 'cashier', 'warehouse')),
  status          text not null default 'active'
    check (status in ('active', 'inactive')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (cooperative_id, user_id)
);
create index cooperative_memberships_user_idx
  on public.cooperative_memberships (user_id);

-- ---------------------------------------------------------------------
-- 3. Trigger updated_at
-- ---------------------------------------------------------------------
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger cooperatives_set_updated_at
  before update on public.cooperatives
  for each row execute function public.set_updated_at();

create trigger cooperative_registrations_set_updated_at
  before update on public.cooperative_registrations
  for each row execute function public.set_updated_at();

create trigger cooperative_memberships_set_updated_at
  before update on public.cooperative_memberships
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. Fungsi pemeriksa akses (dipakai oleh kebijakan RLS)
--    SECURITY DEFINER agar tidak terjadi kebijakan yang saling memanggil.
-- ---------------------------------------------------------------------
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins
    where user_id = (select auth.uid())
  );
$$;

-- Anggota aktif dari koperasi yang berstatus aktif
create or replace function public.is_cooperative_member(p_cooperative_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cooperative_memberships m
    join public.cooperatives c on c.id = m.cooperative_id
    where m.cooperative_id = p_cooperative_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and c.status = 'active'
  );
$$;

-- Anggota aktif dengan salah satu peran tertentu
create or replace function public.has_cooperative_role(p_cooperative_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cooperative_memberships m
    join public.cooperatives c on c.id = m.cooperative_id
    where m.cooperative_id = p_cooperative_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and c.status = 'active'
      and m.role = any (p_roles)
  );
$$;

revoke execute on function public.is_platform_admin() from public, anon;
revoke execute on function public.is_cooperative_member(uuid) from public, anon;
revoke execute on function public.has_cooperative_role(uuid, text[]) from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_cooperative_member(uuid) to authenticated;
grant execute on function public.has_cooperative_role(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Profil otomatis saat pengguna mendaftar
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
  v_full_name text;
  v_whatsapp text;
begin
  v_username  := lower(nullif(trim(new.raw_user_meta_data ->> 'username'), ''));
  v_full_name := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_whatsapp  := nullif(trim(new.raw_user_meta_data ->> 'whatsapp'), '');

  if v_username is not null and v_username !~ '^[a-z0-9_.]{3,30}$' then
    v_username := null;
  end if;

  begin
    insert into public.profiles (id, full_name, username, whatsapp)
    values (new.id, v_full_name, v_username, v_whatsapp);
  exception when unique_violation then
    -- username sudah dipakai: tetap buat profil tanpa username
    insert into public.profiles (id, full_name, username, whatsapp)
    values (new.id, v_full_name, null, v_whatsapp);
  end;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 6. Row Level Security (RLS): semua tabel terkunci secara bawaan
-- ---------------------------------------------------------------------
alter table public.profiles                 enable row level security;
alter table public.platform_admins          enable row level security;
alter table public.cooperatives             enable row level security;
alter table public.cooperative_registrations enable row level security;
alter table public.cooperative_memberships  enable row level security;

-- platform_admins: sengaja TANPA kebijakan -> tidak bisa diakses langsung
-- dari aplikasi; hanya dibaca lewat fungsi is_platform_admin().

-- profiles
create policy "profiles_select_own_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_platform_admin());

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- cooperatives
create policy "cooperatives_select"
  on public.cooperatives for select to authenticated
  using (
    public.is_platform_admin()
    or public.is_cooperative_member(id)
    or exists (
      select 1 from public.cooperative_registrations r
      where r.cooperative_id = cooperatives.id
        and r.applicant_user_id = (select auth.uid())
    )
  );

create policy "cooperatives_insert_platform_admin"
  on public.cooperatives for insert to authenticated
  with check (public.is_platform_admin());

create policy "cooperatives_update_platform_admin"
  on public.cooperatives for update to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

-- cooperative_registrations
create policy "registrations_select_own_or_admin"
  on public.cooperative_registrations for select to authenticated
  using (applicant_user_id = (select auth.uid()) or public.is_platform_admin());

create policy "registrations_insert_platform_admin"
  on public.cooperative_registrations for insert to authenticated
  with check (public.is_platform_admin());

create policy "registrations_update_platform_admin"
  on public.cooperative_registrations for update to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

-- cooperative_memberships
create policy "memberships_select"
  on public.cooperative_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_platform_admin()
    or public.has_cooperative_role(cooperative_id, array['cooperative_admin', 'manager'])
  );

create policy "memberships_insert_platform_admin"
  on public.cooperative_memberships for insert to authenticated
  with check (public.is_platform_admin());

create policy "memberships_update_platform_admin"
  on public.cooperative_memberships for update to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

-- Catatan: pendaftaran koperasi oleh publik dan pengelolaan petugas oleh
-- Admin Koperasi akan dibuat lewat fungsi database khusus (RPC) pada tahap
-- berikutnya, bukan dengan membuka akses tabel secara langsung.
