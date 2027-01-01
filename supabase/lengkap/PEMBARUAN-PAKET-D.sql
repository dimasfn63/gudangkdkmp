-- =====================================================================
-- PAKET D: Pengajuan akses, undangan, dan pendaftaran lewat tautan
-- Jalankan SETELAH Paket C. Aman dijalankan lebih dari sekali.
-- Pengiriman pengajuan publik hanya lewat server (service_role); tabel hanya bisa dibaca Super Admin.
-- =====================================================================

-- =====================================================================
-- PAKET D: Pengajuan akses + tautan undangan
-- Jalankan SETELAH Paket C. Aman dijalankan lebih dari sekali.
-- Alur: calon pengguna mengisi form /daftar (tidak membuat akun) ->
--       Super Admin menyetujui -> koperasi dan tautan undangan dibuat ->
--       penerima membuka tautan dan membuat kata sandinya sendiri.
-- Token undangan tidak pernah disimpan; hanya hash SHA-256-nya.
-- =====================================================================

-- 1. Tabel ------------------------------------------------------------------
create table if not exists public.access_requests (
  id               uuid primary key default gen_random_uuid(),
  full_name        text not null check (char_length(btrim(full_name)) between 3 and 100),
  cooperative_name text not null check (char_length(btrim(cooperative_name)) between 3 and 120),
  village          text not null check (char_length(btrim(village)) between 2 and 80),
  district         text not null check (char_length(btrim(district)) between 2 and 80),
  regency          text not null check (char_length(btrim(regency)) between 2 and 80),
  province         text not null check (char_length(btrim(province)) between 2 and 80),
  whatsapp         text not null check (whatsapp ~ '^[0-9]{9,15}$'),
  email            text not null check (char_length(email) <= 150 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  status           text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason    text check (reject_reason is null or char_length(reject_reason) <= 300),
  ip_hash          text,
  cooperative_id   uuid references public.cooperatives (id) on delete set null,
  reviewed_by      uuid references auth.users (id) on delete set null,
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now()
);
create unique index if not exists access_requests_pending_email_uq
  on public.access_requests (lower(email)) where status = 'pending';
create index if not exists access_requests_status_idx on public.access_requests (status, created_at desc);
create index if not exists access_requests_ip_idx on public.access_requests (ip_hash, created_at);

create table if not exists public.invitations (
  id             uuid primary key default gen_random_uuid(),
  token_hash     text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  role           text not null check (role in ('cooperative_admin','manager','cashier','warehouse')),
  email          text not null check (char_length(email) <= 150),
  full_name      text not null check (char_length(btrim(full_name)) between 3 and 100),
  whatsapp       text check (whatsapp is null or whatsapp ~ '^[0-9]{9,15}$'),
  request_id     uuid references public.access_requests (id) on delete set null,
  status         text not null default 'pending' check (status in ('pending','used','revoked')),
  expires_at     timestamptz not null,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  used_at        timestamptz,
  used_by        uuid references auth.users (id) on delete set null
);
create index if not exists invitations_coop_idx on public.invitations (cooperative_id, created_at desc);
create index if not exists invitations_email_idx on public.invitations (lower(email), status);

-- 2. RLS: hanya Super Admin yang boleh membaca; tidak ada tulis langsung -------------
alter table public.access_requests enable row level security;
alter table public.invitations enable row level security;

drop policy if exists access_requests_select on public.access_requests;
create policy access_requests_select on public.access_requests for select to authenticated
  using (public.is_platform_admin());
drop policy if exists invitations_select on public.invitations;
create policy invitations_select on public.invitations for select to authenticated
  using (public.is_platform_admin());

revoke all on public.access_requests, public.invitations from anon, authenticated;
grant select on public.access_requests, public.invitations to authenticated;
grant all on public.access_requests, public.invitations to service_role;

-- 3. Fungsi publik (hanya service_role, dipanggil dari Server Action) --------------------
create or replace function public.submit_access_request(
  p_full_name text, p_coop_name text, p_village text, p_district text, p_regency text,
  p_province text, p_whatsapp text, p_email text, p_ip_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
begin
  if p_full_name is null or char_length(btrim(p_full_name)) not between 3 and 100
     or p_coop_name is null or char_length(btrim(p_coop_name)) not between 3 and 120
     or p_village is null or char_length(btrim(p_village)) not between 2 and 80
     or p_district is null or char_length(btrim(p_district)) not between 2 and 80
     or p_regency is null or char_length(btrim(p_regency)) not between 2 and 80
     or p_province is null or char_length(btrim(p_province)) not between 2 and 80
     or p_whatsapp is null or p_whatsapp !~ '^[0-9]{9,15}$'
     or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(v_email) > 150 then
    raise exception 'DATA_TIDAK_VALID';
  end if;

  -- Batas penyalahgunaan: per alamat (hash) 5 per jam, seluruhnya 300 per hari, antrean menunggu 500.
  if p_ip_hash is not null and (
       select count(*) from public.access_requests
        where ip_hash = p_ip_hash and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'TERLALU_BANYAK';
  end if;
  if (select count(*) from public.access_requests where created_at > now() - interval '1 day') >= 300
     or (select count(*) from public.access_requests where status = 'pending') >= 500 then
    raise exception 'ANTRIAN_PENUH';
  end if;
  if exists (select 1 from public.access_requests where lower(email) = v_email and status = 'pending') then
    raise exception 'SUDAH_DIAJUKAN';
  end if;

  insert into public.access_requests
    (full_name, cooperative_name, village, district, regency, province, whatsapp, email, ip_hash)
  values (btrim(p_full_name), btrim(p_coop_name), btrim(p_village), btrim(p_district), btrim(p_regency),
          btrim(p_province), p_whatsapp, v_email, p_ip_hash)
  returning id into v_id;
  return v_id;
end;
$$;

-- 4. Fungsi Super Admin ---------------------------------------------------------------------
create or replace function public.approve_access_request(
  p_request_id uuid, p_token_hash text, p_expires_at timestamptz, p_cooperative_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  r public.access_requests;
  v_coop uuid := p_cooperative_id;
  v_inv uuid;
begin
  if v_user is null or not public.is_platform_admin() then raise exception 'TIDAK_BERHAK'; end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' or p_expires_at is null or p_expires_at <= now() then
    raise exception 'DATA_TIDAK_VALID';
  end if;

  select * into r from public.access_requests where id = p_request_id for update;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if r.status <> 'pending' then raise exception 'SUDAH_DIPROSES'; end if;
  if exists (select 1 from auth.users where lower(email) = lower(r.email)) then
    raise exception 'EMAIL_SUDAH_TERDAFTAR';
  end if;

  if v_coop is null then
    begin
      insert into public.cooperatives (name, village, district, regency, province, status, created_by)
      values (r.cooperative_name, r.village, r.district, r.regency, r.province, 'active', v_user)
      returning id into v_coop;
    exception when unique_violation then
      raise exception 'KOPERASI_SUDAH_ADA';
    end;
  elsif not exists (select 1 from public.cooperatives where id = v_coop) then
    raise exception 'DATA_TIDAK_DITEMUKAN';
  end if;

  insert into public.invitations (token_hash, cooperative_id, role, email, full_name, whatsapp, request_id, expires_at, created_by)
  values (p_token_hash, v_coop, 'manager', lower(r.email), r.full_name, r.whatsapp, r.id, p_expires_at, v_user)
  returning id into v_inv;

  update public.access_requests
     set status = 'approved', cooperative_id = v_coop, reviewed_by = v_user, reviewed_at = now()
   where id = r.id;

  return jsonb_build_object('invitation_id', v_inv, 'cooperative_id', v_coop);
end;
$$;

create or replace function public.reject_access_request(p_request_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_status text;
begin
  if v_user is null or not public.is_platform_admin() then raise exception 'TIDAK_BERHAK'; end if;
  select status into v_status from public.access_requests where id = p_request_id for update;
  if v_status is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_status <> 'pending' then raise exception 'SUDAH_DIPROSES'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 300 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  update public.access_requests
     set status = 'rejected', reject_reason = btrim(p_reason), reviewed_by = v_user, reviewed_at = now()
   where id = p_request_id;
end;
$$;

-- Undangan langsung (tanpa pengajuan), atau tautan baru untuk undangan yang hilang/kedaluwarsa.
create or replace function public.create_invitation(
  p_cooperative_id uuid, p_role text, p_email text, p_full_name text, p_whatsapp text,
  p_token_hash text, p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_wa text := nullif(btrim(coalesce(p_whatsapp, '')), '');
  v_id uuid;
begin
  if v_user is null or not public.is_platform_admin() then raise exception 'TIDAK_BERHAK'; end if;
  if p_role not in ('cooperative_admin','manager','cashier','warehouse')
     or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(v_email) > 150
     or p_full_name is null or char_length(btrim(p_full_name)) not between 3 and 100
     or (v_wa is not null and v_wa !~ '^[0-9]{9,15}$')
     or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_expires_at is null or p_expires_at <= now() then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  if not exists (select 1 from public.cooperatives where id = p_cooperative_id) then
    raise exception 'DATA_TIDAK_DITEMUKAN';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'EMAIL_SUDAH_TERDAFTAR';
  end if;

  -- tautan lama untuk email dan koperasi yang sama dicabut, hanya satu yang aktif.
  update public.invitations set status = 'revoked'
   where cooperative_id = p_cooperative_id and lower(email) = v_email and status = 'pending';

  insert into public.invitations (token_hash, cooperative_id, role, email, full_name, whatsapp, expires_at, created_by)
  values (p_token_hash, p_cooperative_id, p_role, v_email, btrim(p_full_name), v_wa, p_expires_at, v_user)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.revoke_invitation(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_status text;
begin
  if (select auth.uid()) is null or not public.is_platform_admin() then raise exception 'TIDAK_BERHAK'; end if;
  select status into v_status from public.invitations where id = p_id for update;
  if v_status is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_status <> 'pending' then raise exception 'SUDAH_DIPROSES'; end if;
  update public.invitations set status = 'revoked' where id = p_id;
end;
$$;

-- 5. Fungsi penerima undangan (hanya service_role) ---------------------------------------------
create or replace function public.get_invitation(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare r record;
begin
  select i.id, i.email, i.full_name, i.role, i.status, i.expires_at, c.name as cooperative_name
    into r
    from public.invitations i join public.cooperatives c on c.id = i.cooperative_id
   where i.token_hash = p_token_hash;
  if not found or r.status <> 'pending' or r.expires_at <= now() then return null; end if;
  return jsonb_build_object('id', r.id, 'email', r.email, 'full_name', r.full_name,
                            'role', r.role, 'cooperative_name', r.cooperative_name);
end;
$$;

create or replace function public.accept_invitation(p_token_hash text, p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare r public.invitations;
begin
  select * into r from public.invitations where token_hash = p_token_hash for update;
  if not found or r.status <> 'pending' or r.expires_at <= now() then raise exception 'UNDANGAN_TIDAK_VALID'; end if;
  if not exists (select 1 from auth.users where id = p_user_id and lower(email) = lower(r.email)) then
    raise exception 'UNDANGAN_TIDAK_VALID';
  end if;

  insert into public.cooperative_memberships (cooperative_id, user_id, role, status)
  values (r.cooperative_id, p_user_id, r.role, 'active');

  if r.whatsapp is not null then
    update public.profiles set whatsapp = r.whatsapp where id = p_user_id;
  end if;
  update public.invitations set status = 'used', used_at = now(), used_by = p_user_id where id = r.id;
  return r.cooperative_id;
end;
$$;

-- 6. Hak eksekusi -------------------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'submit_access_request(text,text,text,text,text,text,text,text,text)',
    'get_invitation(text)',
    'accept_invitation(text,uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array[
    'approve_access_request(uuid,text,timestamptz,uuid)',
    'reject_access_request(uuid,text)',
    'create_invitation(uuid,text,text,text,text,text,timestamptz)',
    'revoke_invitation(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
