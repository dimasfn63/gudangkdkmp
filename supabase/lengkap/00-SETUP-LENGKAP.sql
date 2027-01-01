-- ============================================================
-- 00-SETUP-LENGKAP.sql  (Gudang KDKMP tahap 1 s/d 8)
-- HANYA untuk proyek Supabase BARU/KOSONG. Jalankan SEKALI, utuh.
-- Untuk proyek yang sudah berjalan, JANGAN dipakai: pakai PEMBARUAN-TAHAP-8.sql.
-- Setelah itu buat Super Admin (lihat docs/DAFTAR-PAKET.md).
-- ============================================================

-- >>>>>> 20261220000100_tahap1a_fondasi.sql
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

-- >>>>>> 20261222000200_izin_tabel.sql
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

-- >>>>>> 20261222000300_umkm.sql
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

-- >>>>>> 20261222000400_stok.sql
-- =====================================================================
-- SI-KDKMP Tahap 4: stok barang
-- Jalankan SEKALI di Supabase SQL Editor.
-- Stok TIDAK diketik manual: dihitung dari catatan barang masuk/keluar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabel
-- ---------------------------------------------------------------------
create table public.items (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  name           text not null check (char_length(name) between 2 and 120),
  category       text check (category is null or char_length(category) <= 50),
  unit           text not null check (char_length(unit) between 1 and 20),
  buy_price      numeric(14,2) not null default 0 check (buy_price >= 0),
  sell_price     numeric(14,2) not null default 0 check (sell_price >= 0),
  min_stock      numeric(14,3) not null default 0 check (min_stock >= 0),
  status         text not null default 'active' check (status in ('active','inactive')),
  notes          text check (notes is null or char_length(notes) <= 500),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index items_nama_unik_per_koperasi
  on public.items (cooperative_id, lower(name));
create index items_cooperative_idx on public.items (cooperative_id);

create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

-- Catatan pergerakan stok: tidak dapat diubah/dihapus (buku besar).
create table public.stock_movements (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  item_id        uuid not null references public.items (id) on delete restrict,
  movement_type  text not null check (movement_type in ('in','out')),
  quantity       numeric(14,3) not null check (quantity > 0),
  moved_at       date not null default current_date,
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index stock_movements_item_idx on public.stock_movements (item_id);
create index stock_movements_coop_date_idx
  on public.stock_movements (cooperative_id, moved_at desc);

-- ---------------------------------------------------------------------
-- 2. Trigger: koperasi harus cocok dan stok tidak boleh minus
--    Baris barang dikunci (FOR UPDATE) agar dua pencatatan serentak
--    tidak bisa sama-sama lolos.
-- ---------------------------------------------------------------------
create or replace function public.check_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coop  uuid;
  v_stock numeric;
begin
  select cooperative_id into v_coop
  from public.items
  where id = new.item_id
  for update;

  if v_coop is null then
    raise exception 'BARANG_TIDAK_DITEMUKAN';
  end if;
  if v_coop <> new.cooperative_id then
    raise exception 'KOPERASI_TIDAK_COCOK';
  end if;

  if new.movement_type = 'out' then
    select coalesce(sum(case when movement_type = 'in' then quantity else -quantity end), 0)
      into v_stock
    from public.stock_movements
    where item_id = new.item_id;

    if v_stock < new.quantity then
      raise exception 'STOK_TIDAK_CUKUP';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.check_stock_movement() from public, anon, authenticated;

create trigger stock_movements_check
  before insert on public.stock_movements
  for each row execute function public.check_stock_movement();

-- ---------------------------------------------------------------------
-- 3. View stok saat ini (mengikuti RLS pengguna yang membaca)
-- ---------------------------------------------------------------------
create view public.items_stock
with (security_invoker = true) as
select
  i.*,
  coalesce(
    sum(case when m.movement_type = 'in' then m.quantity else -m.quantity end),
    0
  ) as stock
from public.items i
left join public.stock_movements m on m.item_id = i.id
group by i.id;

-- ---------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------
alter table public.items           enable row level security;
alter table public.stock_movements enable row level security;

create policy "items_select"
  on public.items for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));

create policy "items_insert"
  on public.items for insert to authenticated
  with check (
    public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager'])
    and created_by = (select auth.uid())
  );

create policy "items_update"
  on public.items for update to authenticated
  using (public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager']))
  with check (public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager']));

create policy "movements_select"
  on public.stock_movements for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));

create policy "movements_insert"
  on public.stock_movements for insert to authenticated
  with check (
    public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager'])
    and created_by = (select auth.uid())
  );
-- Sengaja tanpa kebijakan update/delete pada stock_movements.

-- ---------------------------------------------------------------------
-- 5. Izin tabel (GRANT)
-- ---------------------------------------------------------------------
grant select, insert, update on public.items to authenticated;
grant select, insert on public.stock_movements to authenticated;
grant select on public.items_stock to authenticated;
grant all on public.items, public.stock_movements, public.items_stock to service_role;

-- >>>>>> 20261223000500_kasir.sql
-- =====================================================================
-- SI-KDKMP Tahap 5: kasir pendamping (diskon + PPN)
-- Jalankan SEKALI di Supabase SQL Editor.
-- Semua perhitungan dilakukan di database, bukan di browser.
-- Penjualan hanya dibuat/dibatalkan lewat fungsi (tidak bisa diubah langsung).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabel
-- ---------------------------------------------------------------------
create table public.sales (
  id              uuid primary key default gen_random_uuid(),
  cooperative_id  uuid not null references public.cooperatives (id) on delete cascade,
  sale_number     text not null,
  sold_at         timestamptz not null default now(),
  umkm_id         uuid references public.umkm (id) on delete set null,
  customer_name   text,
  subtotal        numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_type   text not null default 'none'
    check (discount_type in ('none','percent','amount')),
  discount_value  numeric(14,2) not null default 0 check (discount_value >= 0),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0),
  tax_rate        numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 25),
  tax_amount      numeric(14,2) not null default 0 check (tax_amount >= 0),
  total           numeric(14,2) not null default 0 check (total >= 0),
  payment_method  text not null check (payment_method in ('cash','transfer','qris')),
  paid_amount     numeric(14,2) not null default 0 check (paid_amount >= 0),
  change_amount   numeric(14,2) not null default 0 check (change_amount >= 0),
  note            text check (note is null or char_length(note) <= 200),
  status          text not null default 'completed' check (status in ('completed','voided')),
  voided_at       timestamptz,
  voided_by       uuid references auth.users (id) on delete set null,
  void_reason     text,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint sales_discount_le_subtotal check (discount_amount <= subtotal)
);
create unique index sales_nomor_unik on public.sales (cooperative_id, sale_number);
create index sales_coop_tanggal_idx on public.sales (cooperative_id, sold_at desc);

create table public.sale_items (
  id             uuid primary key default gen_random_uuid(),
  sale_id        uuid not null references public.sales (id) on delete restrict,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  item_id        uuid not null references public.items (id) on delete restrict,
  item_name      text not null,
  unit           text not null,
  quantity       numeric(14,3) not null check (quantity > 0),
  unit_price     numeric(14,2) not null check (unit_price >= 0),
  buy_price      numeric(14,2) not null default 0,
  line_total     numeric(14,2) not null check (line_total >= 0)
);
create index sale_items_sale_idx on public.sale_items (sale_id);

-- Tautan pergerakan stok ke penjualan (untuk jejak dan pembatalan)
alter table public.stock_movements
  add column sale_id uuid references public.sales (id) on delete restrict;
create index stock_movements_sale_idx on public.stock_movements (sale_id);

-- ---------------------------------------------------------------------
-- 2. RLS: hanya baca. Tulis HANYA lewat fungsi di bawah.
-- ---------------------------------------------------------------------
alter table public.sales      enable row level security;
alter table public.sale_items enable row level security;

create policy "sales_select"
  on public.sales for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));

create policy "sale_items_select"
  on public.sale_items for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));

grant select on public.sales, public.sale_items to authenticated;
grant all on public.sales, public.sale_items to service_role;

-- ---------------------------------------------------------------------
-- 3. Fungsi: buat penjualan (atomik)
--    Gagal di mana pun => seluruh transaksi dibatalkan.
-- ---------------------------------------------------------------------
create or replace function public.create_sale(
  p_cooperative_id uuid,
  p_umkm_id        uuid,
  p_lines          jsonb,
  p_discount_type  text,
  p_discount_value numeric,
  p_tax_rate       numeric,
  p_payment_method text,
  p_paid_amount    numeric,
  p_note           text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user      uuid := (select auth.uid());
  v_line      record;
  v_item      record;
  v_stock     numeric;
  v_line_tot  numeric;
  v_subtotal  numeric := 0;
  v_discount  numeric := 0;
  v_base      numeric;
  v_tax       numeric := 0;
  v_total     numeric;
  v_paid      numeric;
  v_change    numeric := 0;
  v_customer  text;
  v_sale_id   uuid;
  v_number    text;
  v_day       text;
  v_seq       int;
  v_today     date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user is null
     or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;
  if p_discount_type not in ('none','percent','amount') or coalesce(p_discount_value, 0) < 0 then
    raise exception 'DISKON_TIDAK_VALID';
  end if;
  if p_tax_rate is null or p_tax_rate < 0 or p_tax_rate > 25 then
    raise exception 'TARIF_TIDAK_VALID';
  end if;
  if p_payment_method not in ('cash','transfer','qris') then
    raise exception 'METODE_TIDAK_VALID';
  end if;

  if p_umkm_id is not null then
    select business_name into v_customer
    from public.umkm
    where id = p_umkm_id and cooperative_id = p_cooperative_id;
    if not found then
      raise exception 'PELANGGAN_TIDAK_DITEMUKAN';
    end if;
  end if;

  -- Nomor transaksi per koperasi per hari (diserialkan dengan kunci)
  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.sales
  where cooperative_id = p_cooperative_id
    and sale_number like 'TRX-' || v_day || '-%';
  v_number := 'TRX-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.sales (
    cooperative_id, sale_number, umkm_id, customer_name,
    payment_method, note, created_by
  ) values (
    p_cooperative_id, v_number, p_umkm_id, v_customer,
    p_payment_method, nullif(trim(p_note), ''), v_user
  ) returning id into v_sale_id;

  -- Baris barang (digabung per barang, urut agar penguncian konsisten)
  for v_line in
    select (e ->> 'item_id')::uuid as item_id,
           sum((e ->> 'quantity')::numeric) as qty
    from jsonb_array_elements(p_lines) e
    group by 1
    order by 1
  loop
    if v_line.qty is null or v_line.qty <= 0 then
      raise exception 'JUMLAH_TIDAK_VALID';
    end if;

    select id, name, unit, sell_price, buy_price, status
      into v_item
    from public.items
    where id = v_line.item_id and cooperative_id = p_cooperative_id;
    if not found then
      raise exception 'BARANG_TIDAK_DITEMUKAN';
    end if;
    if v_item.status <> 'active' then
      raise exception 'BARANG_NONAKTIF:%', v_item.name;
    end if;

    select coalesce(sum(case when movement_type = 'in' then quantity else -quantity end), 0)
      into v_stock
    from public.stock_movements
    where item_id = v_line.item_id;
    if v_stock < v_line.qty then
      raise exception 'STOK_TIDAK_CUKUP:%', v_item.name;
    end if;

    v_line_tot := round(v_line.qty * v_item.sell_price, 0);

    insert into public.sale_items (
      sale_id, cooperative_id, item_id, item_name, unit,
      quantity, unit_price, buy_price, line_total
    ) values (
      v_sale_id, p_cooperative_id, v_item.id, v_item.name, v_item.unit,
      v_line.qty, v_item.sell_price, v_item.buy_price, v_line_tot
    );

    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, sale_id
    ) values (
      p_cooperative_id, v_item.id, 'out', v_line.qty, v_today,
      'Penjualan ' || v_number, v_user, v_sale_id
    );

    v_subtotal := v_subtotal + v_line_tot;
  end loop;

  -- Diskon, PPN (dihitung dari harga setelah diskon), total
  if p_discount_type = 'percent' then
    if p_discount_value > 100 then raise exception 'DISKON_TIDAK_VALID'; end if;
    v_discount := round(v_subtotal * p_discount_value / 100, 0);
  elsif p_discount_type = 'amount' then
    v_discount := round(p_discount_value, 0);
  end if;
  if v_discount > v_subtotal then
    raise exception 'DISKON_TIDAK_VALID';
  end if;

  v_base  := v_subtotal - v_discount;
  v_tax   := round(v_base * p_tax_rate / 100, 0);
  v_total := v_base + v_tax;

  if p_payment_method = 'cash' then
    if p_paid_amount is null or p_paid_amount < v_total then
      raise exception 'UANG_KURANG';
    end if;
    v_paid   := p_paid_amount;
    v_change := p_paid_amount - v_total;
  else
    v_paid := v_total;
  end if;

  update public.sales
     set subtotal        = v_subtotal,
         discount_type   = p_discount_type,
         discount_value  = coalesce(p_discount_value, 0),
         discount_amount = v_discount,
         tax_rate        = p_tax_rate,
         tax_amount      = v_tax,
         total           = v_total,
         paid_amount     = v_paid,
         change_amount   = v_change
   where id = v_sale_id;

  return v_sale_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Fungsi: batalkan penjualan (stok dikembalikan lewat catatan masuk)
-- ---------------------------------------------------------------------
create or replace function public.void_sale(p_sale_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_sale  record;
  v_row   record;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id, cooperative_id, sale_number, status
    into v_sale
  from public.sales
  where id = p_sale_id
  for update;

  if not found then
    raise exception 'TRANSAKSI_TIDAK_DITEMUKAN';
  end if;
  if v_user is null
     or not public.has_cooperative_role(v_sale.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_sale.status <> 'completed' then
    raise exception 'SUDAH_DIBATALKAN';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  update public.sales
     set status = 'voided',
         voided_at = now(),
         voided_by = v_user,
         void_reason = trim(p_reason)
   where id = p_sale_id;

  for v_row in
    select item_id, quantity
    from public.sale_items
    where sale_id = p_sale_id
    order by item_id
  loop
    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, sale_id
    ) values (
      v_sale.cooperative_id, v_row.item_id, 'in', v_row.quantity, v_today,
      'Pembatalan ' || v_sale.sale_number, v_user, p_sale_id
    );
  end loop;
end;
$$;

revoke execute on function public.create_sale(uuid, uuid, jsonb, text, numeric, numeric, text, numeric, text) from public, anon;
revoke execute on function public.void_sale(uuid, text) from public, anon;
grant execute on function public.create_sale(uuid, uuid, jsonb, text, numeric, numeric, text, numeric, text) to authenticated;
grant execute on function public.void_sale(uuid, text) to authenticated;

-- >>>>>> 20261223000600_petugas.sql
-- =====================================================================
-- SI-KDKMP Tahap 6: kelola petugas
-- Jalankan SEKALI di Supabase SQL Editor (sesudah migrasi kasir).
--  1. Kasir (cashier) boleh membuat penjualan. Membatalkan tetap hanya manajer.
--  2. Petugas gudang (warehouse) boleh mencatat pergerakan stok.
--  3. Manajer melihat daftar petugas dan menonaktifkan/mengaktifkan
--     kasir atau petugas gudang lewat fungsi khusus.
-- =====================================================================

-- 1. Kasir boleh membuat penjualan (fungsi yang sama, daftar peran diperluas)
create or replace function public.create_sale(
  p_cooperative_id uuid,
  p_umkm_id        uuid,
  p_lines          jsonb,
  p_discount_type  text,
  p_discount_value numeric,
  p_tax_rate       numeric,
  p_payment_method text,
  p_paid_amount    numeric,
  p_note           text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user      uuid := (select auth.uid());
  v_line      record;
  v_item      record;
  v_stock     numeric;
  v_line_tot  numeric;
  v_subtotal  numeric := 0;
  v_discount  numeric := 0;
  v_base      numeric;
  v_tax       numeric := 0;
  v_total     numeric;
  v_paid      numeric;
  v_change    numeric := 0;
  v_customer  text;
  v_sale_id   uuid;
  v_number    text;
  v_day       text;
  v_seq       int;
  v_today     date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user is null
     or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','cashier']) then
    raise exception 'TIDAK_BERHAK';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;
  if p_discount_type not in ('none','percent','amount') or coalesce(p_discount_value, 0) < 0 then
    raise exception 'DISKON_TIDAK_VALID';
  end if;
  if p_tax_rate is null or p_tax_rate < 0 or p_tax_rate > 25 then
    raise exception 'TARIF_TIDAK_VALID';
  end if;
  if p_payment_method not in ('cash','transfer','qris') then
    raise exception 'METODE_TIDAK_VALID';
  end if;

  if p_umkm_id is not null then
    select business_name into v_customer
    from public.umkm
    where id = p_umkm_id and cooperative_id = p_cooperative_id;
    if not found then
      raise exception 'PELANGGAN_TIDAK_DITEMUKAN';
    end if;
  end if;

  -- Nomor transaksi per koperasi per hari (diserialkan dengan kunci)
  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.sales
  where cooperative_id = p_cooperative_id
    and sale_number like 'TRX-' || v_day || '-%';
  v_number := 'TRX-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.sales (
    cooperative_id, sale_number, umkm_id, customer_name,
    payment_method, note, created_by
  ) values (
    p_cooperative_id, v_number, p_umkm_id, v_customer,
    p_payment_method, nullif(trim(p_note), ''), v_user
  ) returning id into v_sale_id;

  -- Baris barang (digabung per barang, urut agar penguncian konsisten)
  for v_line in
    select (e ->> 'item_id')::uuid as item_id,
           sum((e ->> 'quantity')::numeric) as qty
    from jsonb_array_elements(p_lines) e
    group by 1
    order by 1
  loop
    if v_line.qty is null or v_line.qty <= 0 then
      raise exception 'JUMLAH_TIDAK_VALID';
    end if;

    select id, name, unit, sell_price, buy_price, status
      into v_item
    from public.items
    where id = v_line.item_id and cooperative_id = p_cooperative_id;
    if not found then
      raise exception 'BARANG_TIDAK_DITEMUKAN';
    end if;
    if v_item.status <> 'active' then
      raise exception 'BARANG_NONAKTIF:%', v_item.name;
    end if;

    select coalesce(sum(case when movement_type = 'in' then quantity else -quantity end), 0)
      into v_stock
    from public.stock_movements
    where item_id = v_line.item_id;
    if v_stock < v_line.qty then
      raise exception 'STOK_TIDAK_CUKUP:%', v_item.name;
    end if;

    v_line_tot := round(v_line.qty * v_item.sell_price, 0);

    insert into public.sale_items (
      sale_id, cooperative_id, item_id, item_name, unit,
      quantity, unit_price, buy_price, line_total
    ) values (
      v_sale_id, p_cooperative_id, v_item.id, v_item.name, v_item.unit,
      v_line.qty, v_item.sell_price, v_item.buy_price, v_line_tot
    );

    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, sale_id
    ) values (
      p_cooperative_id, v_item.id, 'out', v_line.qty, v_today,
      'Penjualan ' || v_number, v_user, v_sale_id
    );

    v_subtotal := v_subtotal + v_line_tot;
  end loop;

  -- Diskon, PPN (dihitung dari harga setelah diskon), total
  if p_discount_type = 'percent' then
    if p_discount_value > 100 then raise exception 'DISKON_TIDAK_VALID'; end if;
    v_discount := round(v_subtotal * p_discount_value / 100, 0);
  elsif p_discount_type = 'amount' then
    v_discount := round(p_discount_value, 0);
  end if;
  if v_discount > v_subtotal then
    raise exception 'DISKON_TIDAK_VALID';
  end if;

  v_base  := v_subtotal - v_discount;
  v_tax   := round(v_base * p_tax_rate / 100, 0);
  v_total := v_base + v_tax;

  if p_payment_method = 'cash' then
    if p_paid_amount is null or p_paid_amount < v_total then
      raise exception 'UANG_KURANG';
    end if;
    v_paid   := p_paid_amount;
    v_change := p_paid_amount - v_total;
  else
    v_paid := v_total;
  end if;

  update public.sales
     set subtotal        = v_subtotal,
         discount_type   = p_discount_type,
         discount_value  = coalesce(p_discount_value, 0),
         discount_amount = v_discount,
         tax_rate        = p_tax_rate,
         tax_amount      = v_tax,
         total           = v_total,
         paid_amount     = v_paid,
         change_amount   = v_change
   where id = v_sale_id;

  return v_sale_id;
end;
$$;

-- 2. Petugas gudang boleh mencatat pergerakan stok
drop policy if exists "movements_insert" on public.stock_movements;
create policy "movements_insert"
  on public.stock_movements for insert to authenticated
  with check (
    public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse'])
    and created_by = (select auth.uid())
  );

-- 3a. Daftar petugas satu koperasi (hanya manajer/admin koperasi)
create or replace function public.list_staff(p_cooperative_id uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  role text,
  status text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;

  return query
  select m.user_id,
         coalesce(p.full_name, ''),
         coalesce(u.email, '')::text,
         m.role,
         m.status,
         m.created_at
  from public.cooperative_memberships m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.cooperative_id = p_cooperative_id
  order by case m.role when 'cooperative_admin' then 0 when 'manager' then 1 else 2 end,
           m.created_at;
end;
$$;

-- 3b. Aktif/nonaktifkan kasir atau petugas gudang
create or replace function public.set_staff_status(
  p_cooperative_id uuid,
  p_user_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_status not in ('active','inactive') then
    raise exception 'STATUS_TIDAK_VALID';
  end if;

  select role into v_role
  from public.cooperative_memberships
  where cooperative_id = p_cooperative_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'PETUGAS_TIDAK_DITEMUKAN';
  end if;
  if v_role not in ('cashier','warehouse') then
    raise exception 'PERAN_TIDAK_BOLEH_DIUBAH';
  end if;

  update public.cooperative_memberships
     set status = p_status
   where cooperative_id = p_cooperative_id and user_id = p_user_id;
end;
$$;

revoke execute on function public.list_staff(uuid) from public, anon;
revoke execute on function public.set_staff_status(uuid, uuid, text) from public, anon;
grant execute on function public.list_staff(uuid) to authenticated;
grant execute on function public.set_staff_status(uuid, uuid, text) to authenticated;

-- >>>>>> 20261224000700_laporan.sql
-- =====================================================================
-- SI-KDKMP Tahap 7: laporan penjualan
-- Jalankan SEKALI di Supabase SQL Editor (sesudah migrasi petugas).
-- Hanya manajer/admin koperasi yang boleh melihat laporan (ada laba).
-- Tanggal dihitung menurut waktu Jakarta. Transaksi dibatalkan tidak dihitung.
-- Laba kotor = subtotal - diskon - harga beli barang. PPN tidak dihitung
-- sebagai pendapatan (dititipkan ke negara).
-- =====================================================================

create or replace function public.report_summary(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (
  trx_count bigint, subtotal numeric, discount numeric, tax numeric,
  total numeric, cost numeric, gross_profit numeric, voided_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with s as (
    select id, status, subtotal, discount_amount, tax_amount, total
    from public.sales
    where cooperative_id = p_cooperative_id and sold_at >= v_start and sold_at < v_end
  ),
  c as (
    select i.sale_id, sum(i.quantity * i.buy_price) as cost
    from public.sale_items i
    where i.sale_id in (select id from s where status = 'completed')
    group by i.sale_id
  )
  select
    count(*) filter (where s.status = 'completed'),
    coalesce(sum(s.subtotal) filter (where s.status = 'completed'), 0),
    coalesce(sum(s.discount_amount) filter (where s.status = 'completed'), 0),
    coalesce(sum(s.tax_amount) filter (where s.status = 'completed'), 0),
    coalesce(sum(s.total) filter (where s.status = 'completed'), 0),
    coalesce(sum(c.cost), 0),
    coalesce(sum(s.subtotal - s.discount_amount - coalesce(c.cost, 0))
             filter (where s.status = 'completed'), 0),
    count(*) filter (where s.status = 'voided')
  from s left join c on c.sale_id = s.id;
end;
$$;

create or replace function public.report_daily(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (day date, trx_count bigint, total numeric, gross_profit numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with s as (
    select id, (sold_at at time zone 'Asia/Jakarta')::date as d,
           subtotal, discount_amount, total
    from public.sales
    where cooperative_id = p_cooperative_id and status = 'completed'
      and sold_at >= v_start and sold_at < v_end
  ),
  c as (
    select i.sale_id, sum(i.quantity * i.buy_price) as cost
    from public.sale_items i
    where i.sale_id in (select id from s)
    group by i.sale_id
  )
  select g.d::date,
         count(s.id),
         coalesce(sum(s.total), 0),
         coalesce(sum(s.subtotal - s.discount_amount - coalesce(c.cost, 0)), 0)
  from generate_series(p_from, p_to, interval '1 day') as g(d)
  left join s on s.d = g.d::date
  left join c on c.sale_id = s.id
  group by g.d
  order by g.d;
end;
$$;

create or replace function public.report_top_items(
  p_cooperative_id uuid, p_from date, p_to date, p_limit int default 10
)
returns table (item_name text, unit text, quantity numeric, revenue numeric, profit numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  select i.item_name, i.unit,
         sum(i.quantity),
         sum(i.line_total),
         sum(i.line_total - i.quantity * i.buy_price)
  from public.sale_items i
  join public.sales s on s.id = i.sale_id
  where s.cooperative_id = p_cooperative_id and s.status = 'completed'
    and s.sold_at >= v_start and s.sold_at < v_end
  group by i.item_name, i.unit
  order by sum(i.line_total) desc, i.item_name
  limit greatest(1, least(coalesce(p_limit, 10), 100));
end;
$$;

create or replace function public.report_by_method(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (payment_method text, trx_count bigint, total numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  select s.payment_method, count(*), sum(s.total)
  from public.sales s
  where s.cooperative_id = p_cooperative_id and s.status = 'completed'
    and s.sold_at >= v_start and s.sold_at < v_end
  group by s.payment_method
  order by sum(s.total) desc;
end;
$$;

revoke execute on function public.report_summary(uuid, date, date) from public, anon;
revoke execute on function public.report_daily(uuid, date, date) from public, anon;
revoke execute on function public.report_top_items(uuid, date, date, int) from public, anon;
revoke execute on function public.report_by_method(uuid, date, date) from public, anon;
grant execute on function public.report_summary(uuid, date, date) to authenticated;
grant execute on function public.report_daily(uuid, date, date) to authenticated;
grant execute on function public.report_top_items(uuid, date, date, int) to authenticated;
grant execute on function public.report_by_method(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';

-- >>>>>> 20261225000800_tahap8.sql
-- =====================================================================
-- Gudang KDKMP Tahap 8
--  1. Shift kasir (modal laci, tutup kas, selisih)
--  2. Diskon per barang pada penjualan
--  3. Retur barang (sebagian atau seluruh baris)
--  4. Pemasok + penerimaan barang per faktur
--  5. Stok opname
--  6. Ringkasan lintas koperasi untuk Super Admin
--  7. Laporan diperbarui (memperhitungkan retur)
-- Jalankan SEKALI di Supabase SQL Editor (sesudah migrasi tahap 7).
-- Penulisan data hanya lewat fungsi; tabel hanya bisa dibaca langsung.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Tabel baru
-- ---------------------------------------------------------------------
create table public.cash_shifts (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  opened_by      uuid references auth.users (id) on delete set null,
  opened_at      timestamptz not null default now(),
  opening_cash   numeric(14,2) not null check (opening_cash >= 0),
  status         text not null default 'open' check (status in ('open','closed')),
  closed_at      timestamptz,
  closed_by      uuid references auth.users (id) on delete set null,
  counted_cash   numeric(14,2) check (counted_cash is null or counted_cash >= 0),
  expected_cash  numeric(14,2),
  difference     numeric(14,2),
  close_note     text check (close_note is null or char_length(close_note) <= 200)
);
create unique index cash_shifts_satu_terbuka
  on public.cash_shifts (cooperative_id, opened_by) where status = 'open';
create index cash_shifts_coop_idx on public.cash_shifts (cooperative_id, opened_at desc);

alter table public.sales add column shift_id uuid references public.cash_shifts (id) on delete restrict;
create index sales_shift_idx on public.sales (shift_id);

-- Diskon per barang
alter table public.sale_items
  add column gross_total      numeric(14,2),
  add column discount_type    text not null default 'none'
    check (discount_type in ('none','percent','amount')),
  add column discount_value   numeric(14,2) not null default 0,
  add column discount_amount  numeric(14,2) not null default 0 check (discount_amount >= 0);
update public.sale_items set gross_total = line_total where gross_total is null;
alter table public.sale_items alter column gross_total set not null;

-- Retur
create table public.sale_returns (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  sale_id        uuid not null references public.sales (id) on delete restrict,
  return_number  text not null,
  returned_at    timestamptz not null default now(),
  reason         text not null check (char_length(reason) between 3 and 200),
  refund_method  text not null check (refund_method in ('cash','transfer','qris')),
  refund_amount  numeric(14,2) not null check (refund_amount >= 0),
  net_amount     numeric(14,2) not null check (net_amount >= 0),
  tax_amount     numeric(14,2) not null check (tax_amount >= 0),
  cost_amount    numeric(14,2) not null check (cost_amount >= 0),
  shift_id       uuid references public.cash_shifts (id) on delete restrict,
  created_by     uuid references auth.users (id) on delete set null
);
create unique index sale_returns_nomor_unik on public.sale_returns (cooperative_id, return_number);
create index sale_returns_sale_idx on public.sale_returns (sale_id);
create index sale_returns_coop_tgl_idx on public.sale_returns (cooperative_id, returned_at desc);

create table public.sale_return_items (
  id             uuid primary key default gen_random_uuid(),
  return_id      uuid not null references public.sale_returns (id) on delete restrict,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  sale_item_id   uuid not null references public.sale_items (id) on delete restrict,
  item_id        uuid not null references public.items (id) on delete restrict,
  item_name      text not null,
  unit           text not null,
  quantity       numeric(14,3) not null check (quantity > 0),
  buy_price      numeric(14,2) not null default 0,
  line_total     numeric(14,2) not null check (line_total >= 0)
);
create index sale_return_items_return_idx on public.sale_return_items (return_id);
create index sale_return_items_sitem_idx on public.sale_return_items (sale_item_id);

-- Pemasok dan penerimaan barang
create table public.suppliers (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  name           text not null check (char_length(name) between 2 and 120),
  phone          text check (phone is null or char_length(phone) <= 20),
  address        text check (address is null or char_length(address) <= 200),
  notes          text check (notes is null or char_length(notes) <= 500),
  status         text not null default 'active' check (status in ('active','inactive')),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index suppliers_nama_unik on public.suppliers (cooperative_id, lower(name));
create trigger suppliers_set_updated_at
  before update on public.suppliers
  for each row execute function public.set_updated_at();

create table public.goods_receipts (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  receipt_number text not null,
  supplier_id    uuid references public.suppliers (id) on delete set null,
  supplier_name  text,
  invoice_number text check (invoice_number is null or char_length(invoice_number) <= 60),
  received_at    date not null,
  note           text check (note is null or char_length(note) <= 200),
  total_cost     numeric(14,2) not null default 0 check (total_cost >= 0),
  status         text not null default 'completed' check (status in ('completed','voided')),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  void_reason    text,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create unique index goods_receipts_nomor_unik on public.goods_receipts (cooperative_id, receipt_number);
create index goods_receipts_coop_tgl_idx on public.goods_receipts (cooperative_id, received_at desc);

create table public.goods_receipt_items (
  id             uuid primary key default gen_random_uuid(),
  receipt_id     uuid not null references public.goods_receipts (id) on delete restrict,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  item_id        uuid not null references public.items (id) on delete restrict,
  item_name      text not null,
  unit           text not null,
  quantity       numeric(14,3) not null check (quantity > 0),
  unit_cost      numeric(14,2) not null check (unit_cost >= 0),
  line_total     numeric(14,2) not null check (line_total >= 0)
);
create index goods_receipt_items_receipt_idx on public.goods_receipt_items (receipt_id);

-- Stok opname
create table public.stock_counts (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  count_number   text not null,
  counted_at     date not null,
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create unique index stock_counts_nomor_unik on public.stock_counts (cooperative_id, count_number);

create table public.stock_count_items (
  id             uuid primary key default gen_random_uuid(),
  count_id       uuid not null references public.stock_counts (id) on delete restrict,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  item_id        uuid not null references public.items (id) on delete restrict,
  item_name      text not null,
  unit           text not null,
  system_qty     numeric(14,3) not null,
  counted_qty    numeric(14,3) not null check (counted_qty >= 0),
  difference     numeric(14,3) not null
);
create index stock_count_items_count_idx on public.stock_count_items (count_id);

-- Tautan buku stok ke dokumen asal
alter table public.stock_movements
  add column return_id  uuid references public.sale_returns (id) on delete restrict,
  add column receipt_id uuid references public.goods_receipts (id) on delete restrict,
  add column count_id   uuid references public.stock_counts (id) on delete restrict;

-- ---------------------------------------------------------------------
-- 1. RLS dan izin (baca langsung; tulis lewat fungsi, kecuali pemasok)
-- ---------------------------------------------------------------------
alter table public.cash_shifts         enable row level security;
alter table public.sale_returns        enable row level security;
alter table public.sale_return_items   enable row level security;
alter table public.suppliers           enable row level security;
alter table public.goods_receipts      enable row level security;
alter table public.goods_receipt_items enable row level security;
alter table public.stock_counts        enable row level security;
alter table public.stock_count_items   enable row level security;

create policy "shifts_select" on public.cash_shifts for select to authenticated
  using (
    public.is_platform_admin()
    or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager'])
    or (opened_by = (select auth.uid()) and public.is_cooperative_member(cooperative_id))
  );

create policy "returns_select" on public.sale_returns for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));
create policy "return_items_select" on public.sale_return_items for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));

create policy "suppliers_select" on public.suppliers for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));
create policy "suppliers_insert" on public.suppliers for insert to authenticated
  with check (
    public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse'])
    and created_by = (select auth.uid())
  );
create policy "suppliers_update" on public.suppliers for update to authenticated
  using (public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']))
  with check (public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']));

create policy "receipts_select" on public.goods_receipts for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));
create policy "receipt_items_select" on public.goods_receipt_items for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));
create policy "counts_select" on public.stock_counts for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));
create policy "count_items_select" on public.stock_count_items for select to authenticated
  using (public.is_platform_admin() or public.is_cooperative_member(cooperative_id));

grant select on public.cash_shifts, public.sale_returns, public.sale_return_items,
  public.goods_receipts, public.goods_receipt_items,
  public.stock_counts, public.stock_count_items to authenticated;
grant select, insert, update on public.suppliers to authenticated;
grant all on public.cash_shifts, public.sale_returns, public.sale_return_items,
  public.suppliers, public.goods_receipts, public.goods_receipt_items,
  public.stock_counts, public.stock_count_items to service_role;

-- ---------------------------------------------------------------------
-- 2. Shift kasir
-- ---------------------------------------------------------------------
-- Uang tunai yang seharusnya ada di laci (internal, tidak dipanggil dari aplikasi)
create or replace function public._shift_expected(p_shift_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select s.opening_cash
    + coalesce((select sum(x.total) from public.sales x
                where x.shift_id = s.id and x.status = 'completed'
                  and x.payment_method = 'cash'), 0)
    - coalesce((select sum(r.refund_amount) from public.sale_returns r
                where r.shift_id = s.id and r.refund_method = 'cash'), 0)
  from public.cash_shifts s where s.id = p_shift_id;
$$;
revoke execute on function public._shift_expected(uuid) from public, anon, authenticated;

create or replace function public.open_shift(p_cooperative_id uuid, p_opening_cash numeric)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
begin
  if v_user is null
     or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','cashier']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_opening_cash is null or p_opening_cash < 0 or p_opening_cash > 1000000000 then
    raise exception 'UANG_TIDAK_VALID';
  end if;
  if exists (select 1 from public.cash_shifts
             where cooperative_id = p_cooperative_id and opened_by = v_user and status = 'open') then
    raise exception 'SHIFT_SUDAH_ADA';
  end if;

  insert into public.cash_shifts (cooperative_id, opened_by, opening_cash)
  values (p_cooperative_id, v_user, round(p_opening_cash, 0))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.close_shift(p_shift_id uuid, p_counted_cash numeric, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_shift record;
  v_expected numeric;
begin
  select id, cooperative_id, opened_by, status into v_shift
  from public.cash_shifts where id = p_shift_id for update;
  if not found then raise exception 'SHIFT_TIDAK_DITEMUKAN'; end if;

  if v_user is null or not (
       v_shift.opened_by = v_user
       or public.has_cooperative_role(v_shift.cooperative_id, array['cooperative_admin','manager'])
     ) or not public.is_cooperative_member(v_shift.cooperative_id) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_shift.status <> 'open' then raise exception 'SHIFT_SUDAH_DITUTUP'; end if;
  if p_counted_cash is null or p_counted_cash < 0 or p_counted_cash > 1000000000 then
    raise exception 'UANG_TIDAK_VALID';
  end if;

  v_expected := public._shift_expected(p_shift_id);
  update public.cash_shifts
     set status = 'closed', closed_at = now(), closed_by = v_user,
         counted_cash = round(p_counted_cash, 0), expected_cash = v_expected,
         difference = round(p_counted_cash, 0) - v_expected,
         close_note = nullif(trim(p_note), '')
   where id = p_shift_id;
end;
$$;

create or replace function public.shift_summary(p_shift_id uuid)
returns table (
  opening_cash numeric, trx_count bigint, cash_sales numeric,
  other_sales numeric, cash_refunds numeric, expected_cash numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := (select auth.uid());
  v_shift record;
begin
  select id, cooperative_id, opened_by, opening_cash into v_shift
  from public.cash_shifts where id = p_shift_id;
  if not found then raise exception 'SHIFT_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not (
       v_shift.opened_by = v_user
       or public.has_cooperative_role(v_shift.cooperative_id, array['cooperative_admin','manager'])
     ) then
    raise exception 'TIDAK_BERHAK';
  end if;

  return query
  select v_shift.opening_cash,
         (select count(*) from public.sales x where x.shift_id = p_shift_id and x.status = 'completed'),
         coalesce((select sum(x.total) from public.sales x
                   where x.shift_id = p_shift_id and x.status = 'completed' and x.payment_method = 'cash'), 0),
         coalesce((select sum(x.total) from public.sales x
                   where x.shift_id = p_shift_id and x.status = 'completed' and x.payment_method <> 'cash'), 0),
         coalesce((select sum(r.refund_amount) from public.sale_returns r
                   where r.shift_id = p_shift_id and r.refund_method = 'cash'), 0),
         public._shift_expected(p_shift_id);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Penjualan: wajib shift terbuka + diskon per barang
--    Baris keranjang: {"item_id","quantity","discount_type","discount_value"}
-- ---------------------------------------------------------------------
create or replace function public.create_sale(
  p_cooperative_id uuid,
  p_umkm_id        uuid,
  p_lines          jsonb,
  p_discount_type  text,
  p_discount_value numeric,
  p_tax_rate       numeric,
  p_payment_method text,
  p_paid_amount    numeric,
  p_note           text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user      uuid := (select auth.uid());
  v_g         record;
  v_l         record;
  v_item      record;
  v_stock     numeric;
  v_gross     numeric;
  v_ldisc     numeric;
  v_line_tot  numeric;
  v_subtotal  numeric := 0;
  v_discount  numeric := 0;
  v_base      numeric;
  v_tax       numeric := 0;
  v_total     numeric;
  v_paid      numeric;
  v_change    numeric := 0;
  v_customer  text;
  v_sale_id   uuid;
  v_number    text;
  v_day       text;
  v_seq       int;
  v_shift     uuid;
  v_today     date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user is null
     or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','cashier']) then
    raise exception 'TIDAK_BERHAK';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;
  if p_discount_type not in ('none','percent','amount') or coalesce(p_discount_value, 0) < 0 then
    raise exception 'DISKON_TIDAK_VALID';
  end if;
  if p_tax_rate is null or p_tax_rate < 0 or p_tax_rate > 25 then
    raise exception 'TARIF_TIDAK_VALID';
  end if;
  if p_payment_method not in ('cash','transfer','qris') then
    raise exception 'METODE_TIDAK_VALID';
  end if;

  select id into v_shift from public.cash_shifts
  where cooperative_id = p_cooperative_id and opened_by = v_user and status = 'open';
  if v_shift is null then
    raise exception 'SHIFT_BELUM_DIBUKA';
  end if;

  if p_umkm_id is not null then
    select business_name into v_customer
    from public.umkm
    where id = p_umkm_id and cooperative_id = p_cooperative_id;
    if not found then
      raise exception 'PELANGGAN_TIDAK_DITEMUKAN';
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.sales
  where cooperative_id = p_cooperative_id and sale_number like 'TRX-' || v_day || '-%';
  v_number := 'TRX-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.sales (
    cooperative_id, sale_number, umkm_id, customer_name,
    payment_method, note, created_by, shift_id
  ) values (
    p_cooperative_id, v_number, p_umkm_id, v_customer,
    p_payment_method, nullif(trim(p_note), ''), v_user, v_shift
  ) returning id into v_sale_id;

  -- Pemeriksaan stok per barang (jumlah seluruh baris barang yang sama)
  for v_g in
    select (e ->> 'item_id')::uuid as item_id,
           sum((e ->> 'quantity')::numeric) as qty
    from jsonb_array_elements(p_lines) e
    group by 1
    order by 1
  loop
    if v_g.qty is null or v_g.qty <= 0 then
      raise exception 'JUMLAH_TIDAK_VALID';
    end if;

    select id, name, status into v_item
    from public.items
    where id = v_g.item_id and cooperative_id = p_cooperative_id;
    if not found then raise exception 'BARANG_TIDAK_DITEMUKAN'; end if;
    if v_item.status <> 'active' then
      raise exception 'BARANG_NONAKTIF:%', v_item.name;
    end if;

    select coalesce(sum(case when movement_type = 'in' then quantity else -quantity end), 0)
      into v_stock
    from public.stock_movements where item_id = v_g.item_id;
    if v_stock < v_g.qty then
      raise exception 'STOK_TIDAK_CUKUP:%', v_item.name;
    end if;
  end loop;

  -- Baris penjualan
  for v_l in
    select (e ->> 'item_id')::uuid as item_id,
           (e ->> 'quantity')::numeric as qty,
           coalesce(e ->> 'discount_type', 'none') as dtype,
           coalesce((e ->> 'discount_value')::numeric, 0) as dval,
           ord
    from jsonb_array_elements(p_lines) with ordinality as t(e, ord)
    order by 1, ord
  loop
    if v_l.qty is null or v_l.qty <= 0 then raise exception 'JUMLAH_TIDAK_VALID'; end if;
    if v_l.dtype not in ('none','percent','amount') or v_l.dval < 0
       or (v_l.dtype = 'percent' and v_l.dval > 100) then
      raise exception 'DISKON_TIDAK_VALID';
    end if;

    select id, name, unit, sell_price, buy_price into v_item
    from public.items where id = v_l.item_id and cooperative_id = p_cooperative_id;

    v_gross := round(v_l.qty * v_item.sell_price, 0);
    v_ldisc := case v_l.dtype
      when 'percent' then round(v_gross * v_l.dval / 100, 0)
      when 'amount'  then round(v_l.dval, 0)
      else 0 end;
    if v_ldisc > v_gross then raise exception 'DISKON_TIDAK_VALID'; end if;
    v_line_tot := v_gross - v_ldisc;

    insert into public.sale_items (
      sale_id, cooperative_id, item_id, item_name, unit, quantity,
      unit_price, buy_price, gross_total, discount_type, discount_value,
      discount_amount, line_total
    ) values (
      v_sale_id, p_cooperative_id, v_item.id, v_item.name, v_item.unit, v_l.qty,
      v_item.sell_price, v_item.buy_price, v_gross,
      case when v_l.dtype = 'none' then 'none' else v_l.dtype end,
      case when v_l.dtype = 'none' then 0 else v_l.dval end,
      v_ldisc, v_line_tot
    );

    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, sale_id
    ) values (
      p_cooperative_id, v_item.id, 'out', v_l.qty, v_today,
      'Penjualan ' || v_number, v_user, v_sale_id
    );

    v_subtotal := v_subtotal + v_line_tot;
  end loop;

  if p_discount_type = 'percent' then
    if p_discount_value > 100 then raise exception 'DISKON_TIDAK_VALID'; end if;
    v_discount := round(v_subtotal * p_discount_value / 100, 0);
  elsif p_discount_type = 'amount' then
    v_discount := round(p_discount_value, 0);
  end if;
  if v_discount > v_subtotal then raise exception 'DISKON_TIDAK_VALID'; end if;

  v_base  := v_subtotal - v_discount;
  v_tax   := round(v_base * p_tax_rate / 100, 0);
  v_total := v_base + v_tax;

  if p_payment_method = 'cash' then
    if p_paid_amount is null or p_paid_amount < v_total then
      raise exception 'UANG_KURANG';
    end if;
    v_paid   := p_paid_amount;
    v_change := p_paid_amount - v_total;
  else
    v_paid := v_total;
  end if;

  update public.sales
     set subtotal = v_subtotal, discount_type = p_discount_type,
         discount_value = coalesce(p_discount_value, 0), discount_amount = v_discount,
         tax_rate = p_tax_rate, tax_amount = v_tax, total = v_total,
         paid_amount = v_paid, change_amount = v_change
   where id = v_sale_id;

  return v_sale_id;
end;
$$;

-- Pembatalan: tidak boleh jika sudah ada retur (cegah stok kembali dua kali)
create or replace function public.void_sale(p_sale_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_sale  record;
  v_row   record;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id, cooperative_id, sale_number, status into v_sale
  from public.sales where id = p_sale_id for update;

  if not found then raise exception 'TRANSAKSI_TIDAK_DITEMUKAN'; end if;
  if v_user is null
     or not public.has_cooperative_role(v_sale.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_sale.status <> 'completed' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if exists (select 1 from public.sale_returns where sale_id = p_sale_id) then
    raise exception 'SUDAH_ADA_RETUR';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  update public.sales
     set status = 'voided', voided_at = now(), voided_by = v_user, void_reason = trim(p_reason)
   where id = p_sale_id;

  for v_row in
    select item_id, quantity from public.sale_items where sale_id = p_sale_id order by item_id
  loop
    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, sale_id
    ) values (
      v_sale.cooperative_id, v_row.item_id, 'in', v_row.quantity, v_today,
      'Pembatalan ' || v_sale.sale_number, v_user, p_sale_id
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Retur. Baris: [{"sale_item_id","quantity"}]
--    Uang kembali = nilai barang diretur setelah diskon transaksi + PPN-nya.
-- ---------------------------------------------------------------------
create or replace function public.create_return(
  p_sale_id uuid, p_lines jsonb, p_reason text, p_refund_method text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_sale     record;
  v_g        record;
  v_si       record;
  v_done     numeric;
  v_line     numeric;
  v_lines    numeric := 0;
  v_cost     numeric := 0;
  v_net      numeric;
  v_tax      numeric;
  v_shift    uuid;
  v_number   text;
  v_day      text;
  v_seq      int;
  v_ret_id   uuid;
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id, cooperative_id, sale_number, status, subtotal, discount_amount, tax_rate
    into v_sale
  from public.sales where id = p_sale_id for update;
  if not found then raise exception 'TRANSAKSI_TIDAK_DITEMUKAN'; end if;

  if v_user is null
     or not public.has_cooperative_role(v_sale.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_sale.status <> 'completed' then raise exception 'TRANSAKSI_DIBATALKAN'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  if p_refund_method not in ('cash','transfer','qris') then raise exception 'METODE_TIDAK_VALID'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;

  select id into v_shift from public.cash_shifts
  where cooperative_id = v_sale.cooperative_id and opened_by = v_user and status = 'open';
  if p_refund_method = 'cash' and v_shift is null then
    raise exception 'SHIFT_BELUM_DIBUKA';
  end if;

  perform pg_advisory_xact_lock(hashtext('rt' || v_sale.cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.sale_returns
  where cooperative_id = v_sale.cooperative_id and return_number like 'RT-' || v_day || '-%';
  v_number := 'RT-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.sale_returns (
    cooperative_id, sale_id, return_number, reason, refund_method,
    refund_amount, net_amount, tax_amount, cost_amount, shift_id, created_by
  ) values (
    v_sale.cooperative_id, p_sale_id, v_number, trim(p_reason), p_refund_method,
    0, 0, 0, 0, v_shift, v_user
  ) returning id into v_ret_id;

  for v_g in
    select (e ->> 'sale_item_id')::uuid as sale_item_id,
           sum((e ->> 'quantity')::numeric) as qty
    from jsonb_array_elements(p_lines) e
    group by 1
    order by 1
  loop
    if v_g.qty is null or v_g.qty <= 0 then raise exception 'JUMLAH_TIDAK_VALID'; end if;

    select id, item_id, item_name, unit, quantity, buy_price, line_total into v_si
    from public.sale_items
    where id = v_g.sale_item_id and sale_id = p_sale_id;
    if not found then raise exception 'BARIS_TIDAK_DITEMUKAN'; end if;

    select coalesce(sum(quantity), 0) into v_done
    from public.sale_return_items where sale_item_id = v_si.id;
    if v_g.qty > v_si.quantity - v_done then
      raise exception 'JUMLAH_RETUR_LEBIH:%', v_si.item_name;
    end if;

    v_line := round(v_si.line_total * v_g.qty / v_si.quantity, 0);

    insert into public.sale_return_items (
      return_id, cooperative_id, sale_item_id, item_id, item_name, unit,
      quantity, buy_price, line_total
    ) values (
      v_ret_id, v_sale.cooperative_id, v_si.id, v_si.item_id, v_si.item_name, v_si.unit,
      v_g.qty, v_si.buy_price, v_line
    );

    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, return_id
    ) values (
      v_sale.cooperative_id, v_si.item_id, 'in', v_g.qty, v_today,
      'Retur ' || v_number, v_user, v_ret_id
    );

    v_lines := v_lines + v_line;
    v_cost  := v_cost + v_g.qty * v_si.buy_price;
  end loop;

  if v_sale.subtotal > 0 then
    v_net := round(v_lines * (v_sale.subtotal - v_sale.discount_amount) / v_sale.subtotal, 0);
  else
    v_net := 0;
  end if;
  v_tax := round(v_net * v_sale.tax_rate / 100, 0);

  update public.sale_returns
     set refund_amount = v_net + v_tax, net_amount = v_net, tax_amount = v_tax,
         cost_amount = round(v_cost, 0)
   where id = v_ret_id;

  return v_ret_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Pemasok dan penerimaan barang. Baris: [{"item_id","quantity","unit_cost"}]
-- ---------------------------------------------------------------------
create or replace function public.create_receipt(
  p_cooperative_id uuid, p_supplier_id uuid, p_invoice text, p_received_at date,
  p_lines jsonb, p_note text, p_update_buy_price boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_l        record;
  v_item     record;
  v_supplier text;
  v_rid      uuid;
  v_number   text;
  v_day      text;
  v_seq      int;
  v_line     numeric;
  v_total    numeric := 0;
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user is null
     or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','warehouse']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_received_at is null or p_received_at > v_today or p_received_at < v_today - 400 then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;

  if p_supplier_id is not null then
    select name into v_supplier from public.suppliers
    where id = p_supplier_id and cooperative_id = p_cooperative_id;
    if not found then raise exception 'PEMASOK_TIDAK_DITEMUKAN'; end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('bm' || p_cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.goods_receipts
  where cooperative_id = p_cooperative_id and receipt_number like 'BM-' || v_day || '-%';
  v_number := 'BM-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.goods_receipts (
    cooperative_id, receipt_number, supplier_id, supplier_name, invoice_number,
    received_at, note, created_by
  ) values (
    p_cooperative_id, v_number, p_supplier_id, v_supplier, nullif(trim(p_invoice), ''),
    p_received_at, nullif(trim(p_note), ''), v_user
  ) returning id into v_rid;

  for v_l in
    select (e ->> 'item_id')::uuid as item_id,
           (e ->> 'quantity')::numeric as qty,
           (e ->> 'unit_cost')::numeric as cost,
           ord
    from jsonb_array_elements(p_lines) with ordinality as t(e, ord)
    order by 1, ord
  loop
    if v_l.qty is null or v_l.qty <= 0 or v_l.qty > 1000000000 then
      raise exception 'JUMLAH_TIDAK_VALID';
    end if;
    if v_l.cost is null or v_l.cost < 0 or v_l.cost > 1000000000 then
      raise exception 'HARGA_TIDAK_VALID';
    end if;

    select id, name, unit into v_item
    from public.items where id = v_l.item_id and cooperative_id = p_cooperative_id
    for update;
    if not found then raise exception 'BARANG_TIDAK_DITEMUKAN'; end if;

    v_line := round(v_l.qty * v_l.cost, 0);
    insert into public.goods_receipt_items (
      receipt_id, cooperative_id, item_id, item_name, unit, quantity, unit_cost, line_total
    ) values (
      v_rid, p_cooperative_id, v_item.id, v_item.name, v_item.unit, v_l.qty, v_l.cost, v_line
    );

    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, receipt_id
    ) values (
      p_cooperative_id, v_item.id, 'in', v_l.qty, p_received_at,
      'Penerimaan ' || v_number, v_user, v_rid
    );

    if coalesce(p_update_buy_price, false) then
      update public.items set buy_price = v_l.cost where id = v_item.id;
    end if;
    v_total := v_total + v_line;
  end loop;

  update public.goods_receipts set total_cost = v_total where id = v_rid;
  return v_rid;
end;
$$;

create or replace function public.void_receipt(p_receipt_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_rc    record;
  v_row   record;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id, cooperative_id, receipt_number, status into v_rc
  from public.goods_receipts where id = p_receipt_id for update;
  if not found then raise exception 'PENERIMAAN_TIDAK_DITEMUKAN'; end if;
  if v_user is null
     or not public.has_cooperative_role(v_rc.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_rc.status <> 'completed' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  update public.goods_receipts
     set status = 'voided', voided_at = now(), voided_by = v_user, void_reason = trim(p_reason)
   where id = p_receipt_id;

  for v_row in
    select item_id, sum(quantity) as qty from public.goods_receipt_items
    where receipt_id = p_receipt_id group by item_id order by item_id
  loop
    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, receipt_id
    ) values (
      v_rc.cooperative_id, v_row.item_id, 'out', v_row.qty, v_today,
      'Pembatalan ' || v_rc.receipt_number, v_user, p_receipt_id
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Stok opname. Baris: [{"item_id","counted_qty"}]
-- ---------------------------------------------------------------------
create or replace function public.create_stock_count(
  p_cooperative_id uuid, p_counted_at date, p_lines jsonb, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_l      record;
  v_item   record;
  v_sys    numeric;
  v_diff   numeric;
  v_cid    uuid;
  v_number text;
  v_day    text;
  v_seq    int;
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user is null
     or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','warehouse']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_counted_at is null or p_counted_at > v_today or p_counted_at < v_today - 400 then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 2000 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;
  if (select count(distinct e ->> 'item_id') from jsonb_array_elements(p_lines) e)
     <> jsonb_array_length(p_lines) then
    raise exception 'BARANG_GANDA';
  end if;

  perform pg_advisory_xact_lock(hashtext('so' || p_cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.stock_counts
  where cooperative_id = p_cooperative_id and count_number like 'SO-' || v_day || '-%';
  v_number := 'SO-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.stock_counts (cooperative_id, count_number, counted_at, note, created_by)
  values (p_cooperative_id, v_number, p_counted_at, nullif(trim(p_note), ''), v_user)
  returning id into v_cid;

  for v_l in
    select (e ->> 'item_id')::uuid as item_id, (e ->> 'counted_qty')::numeric as counted
    from jsonb_array_elements(p_lines) e
    order by 1
  loop
    if v_l.counted is null or v_l.counted < 0 or v_l.counted > 1000000000 then
      raise exception 'JUMLAH_TIDAK_VALID';
    end if;

    select id, name, unit into v_item
    from public.items where id = v_l.item_id and cooperative_id = p_cooperative_id
    for update;
    if not found then raise exception 'BARANG_TIDAK_DITEMUKAN'; end if;

    select coalesce(sum(case when movement_type = 'in' then quantity else -quantity end), 0)
      into v_sys from public.stock_movements where item_id = v_item.id;
    v_diff := v_l.counted - v_sys;

    insert into public.stock_count_items (
      count_id, cooperative_id, item_id, item_name, unit, system_qty, counted_qty, difference
    ) values (
      v_cid, p_cooperative_id, v_item.id, v_item.name, v_item.unit, v_sys, v_l.counted, v_diff
    );

    if v_diff <> 0 then
      insert into public.stock_movements (
        cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, count_id
      ) values (
        p_cooperative_id, v_item.id, case when v_diff > 0 then 'in' else 'out' end,
        abs(v_diff), p_counted_at, 'Opname ' || v_number, v_user, v_cid
      );
    end if;
  end loop;

  return v_cid;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Ringkasan lintas koperasi (Super Admin saja)
-- ---------------------------------------------------------------------
create or replace function public.platform_overview()
returns table (
  cooperative_id uuid, name text, village text, regency text, status text,
  created_at timestamptz, umkm_count bigint, item_count bigint, staff_count bigint,
  sales_today_count bigint, sales_today_total numeric, sales_30d_total numeric,
  last_sale_at timestamptz, open_shifts bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_today_start timestamptz := ((now() at time zone 'Asia/Jakarta')::date)::timestamp at time zone 'Asia/Jakarta';
begin
  if not public.is_platform_admin() then raise exception 'TIDAK_BERHAK'; end if;

  return query
  select c.id, c.name, c.village, c.regency, c.status, c.created_at,
    (select count(*) from public.umkm u where u.cooperative_id = c.id),
    (select count(*) from public.items i where i.cooperative_id = c.id and i.status = 'active'),
    (select count(*) from public.cooperative_memberships m where m.cooperative_id = c.id and m.status = 'active'),
    (select count(*) from public.sales s where s.cooperative_id = c.id and s.status = 'completed' and s.sold_at >= v_today_start),
    coalesce((select sum(s.total) from public.sales s where s.cooperative_id = c.id and s.status = 'completed' and s.sold_at >= v_today_start), 0),
    coalesce((select sum(s.total) from public.sales s where s.cooperative_id = c.id and s.status = 'completed' and s.sold_at >= now() - interval '30 days'), 0),
    (select max(s.sold_at) from public.sales s where s.cooperative_id = c.id and s.status = 'completed'),
    (select count(*) from public.cash_shifts h where h.cooperative_id = c.id and h.status = 'open')
  from public.cooperatives c
  order by c.created_at desc;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Laporan diperbarui: memperhitungkan retur
--    Tanggal retur memakai tanggal pengembalian.
-- ---------------------------------------------------------------------
drop function if exists public.report_summary(uuid, date, date);
drop function if exists public.report_daily(uuid, date, date);
drop function if exists public.report_top_items(uuid, date, date, int);
drop function if exists public.report_by_method(uuid, date, date);

create or replace function public.report_summary(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (
  trx_count bigint, subtotal numeric, discount numeric, tax numeric,
  total numeric, cost numeric, gross_profit numeric, voided_count bigint,
  return_count bigint, return_amount numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with s as (
    select id, status, subtotal, discount_amount, tax_amount, total
    from public.sales
    where cooperative_id = p_cooperative_id and sold_at >= v_start and sold_at < v_end
  ),
  c as (
    select i.sale_id, sum(i.quantity * i.buy_price) as cost
    from public.sale_items i
    where i.sale_id in (select id from s where status = 'completed')
    group by i.sale_id
  ),
  a as (
    select
      count(*) filter (where s.status = 'completed') as n,
      coalesce(sum(s.subtotal) filter (where s.status = 'completed'), 0) as sub,
      coalesce(sum(s.discount_amount) filter (where s.status = 'completed'), 0) as disc,
      coalesce(sum(s.tax_amount) filter (where s.status = 'completed'), 0) as tx,
      coalesce(sum(s.total) filter (where s.status = 'completed'), 0) as tot,
      coalesce(sum(c.cost), 0) as cst,
      coalesce(sum(s.subtotal - s.discount_amount - coalesce(c.cost, 0))
               filter (where s.status = 'completed'), 0) as prf,
      count(*) filter (where s.status = 'voided') as vd
    from s left join c on c.sale_id = s.id
  ),
  r as (
    select count(*) as n,
           coalesce(sum(refund_amount), 0) as refund,
           coalesce(sum(tax_amount), 0) as tx,
           coalesce(sum(net_amount - cost_amount), 0) as prf,
           coalesce(sum(cost_amount), 0) as cst
    from public.sale_returns
    where cooperative_id = p_cooperative_id and returned_at >= v_start and returned_at < v_end
  )
  select a.n, a.sub, a.disc, a.tx - r.tx, a.tot, a.cst - r.cst, a.prf - r.prf, a.vd, r.n, r.refund
  from a, r;
end;
$$;

create or replace function public.report_daily(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (day date, trx_count bigint, total numeric, gross_profit numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with s as (
    select id, (sold_at at time zone 'Asia/Jakarta')::date as d, subtotal, discount_amount, total
    from public.sales
    where cooperative_id = p_cooperative_id and status = 'completed'
      and sold_at >= v_start and sold_at < v_end
  ),
  c as (
    select i.sale_id, sum(i.quantity * i.buy_price) as cost
    from public.sale_items i where i.sale_id in (select id from s) group by i.sale_id
  ),
  sd as (
    select s.d, count(*) as n, sum(s.total) as tot,
           sum(s.subtotal - s.discount_amount - coalesce(c.cost, 0)) as prf
    from s left join c on c.sale_id = s.id group by s.d
  ),
  rd as (
    select (returned_at at time zone 'Asia/Jakarta')::date as d,
           sum(refund_amount) as refund, sum(net_amount - cost_amount) as prf
    from public.sale_returns
    where cooperative_id = p_cooperative_id and returned_at >= v_start and returned_at < v_end
    group by 1
  )
  select g.d::date,
         coalesce(sd.n, 0),
         coalesce(sd.tot, 0) - coalesce(rd.refund, 0),
         coalesce(sd.prf, 0) - coalesce(rd.prf, 0)
  from generate_series(p_from, p_to, interval '1 day') as g(d)
  left join sd on sd.d = g.d::date
  left join rd on rd.d = g.d::date
  order by g.d;
end;
$$;

create or replace function public.report_top_items(
  p_cooperative_id uuid, p_from date, p_to date, p_limit int default 10
)
returns table (item_name text, unit text, quantity numeric, revenue numeric, profit numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with terjual as (
    select i.item_name, i.unit, sum(i.quantity) as q, sum(i.line_total) as rev,
           sum(i.line_total - i.quantity * i.buy_price) as prf
    from public.sale_items i
    join public.sales s on s.id = i.sale_id
    where s.cooperative_id = p_cooperative_id and s.status = 'completed'
      and s.sold_at >= v_start and s.sold_at < v_end
    group by i.item_name, i.unit
  ),
  diretur as (
    select ri.item_name, ri.unit, sum(ri.quantity) as q, sum(ri.line_total) as rev,
           sum(ri.line_total - ri.quantity * ri.buy_price) as prf
    from public.sale_return_items ri
    join public.sale_returns r on r.id = ri.return_id
    where r.cooperative_id = p_cooperative_id
      and r.returned_at >= v_start and r.returned_at < v_end
    group by ri.item_name, ri.unit
  )
  select t.item_name, t.unit,
         t.q - coalesce(d.q, 0),
         t.rev - coalesce(d.rev, 0),
         t.prf - coalesce(d.prf, 0)
  from terjual t
  left join diretur d on d.item_name = t.item_name and d.unit = t.unit
  order by t.rev - coalesce(d.rev, 0) desc, t.item_name
  limit greatest(1, least(coalesce(p_limit, 10), 100));
end;
$$;

create or replace function public.report_by_method(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (payment_method text, trx_count bigint, total numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with jual as (
    select s.payment_method as m, count(*) as n, sum(s.total) as tot
    from public.sales s
    where s.cooperative_id = p_cooperative_id and s.status = 'completed'
      and s.sold_at >= v_start and s.sold_at < v_end
    group by s.payment_method
  ),
  kembali as (
    select r.refund_method as m, sum(r.refund_amount) as refund
    from public.sale_returns r
    where r.cooperative_id = p_cooperative_id
      and r.returned_at >= v_start and r.returned_at < v_end
    group by r.refund_method
  )
  select coalesce(j.m, k.m), coalesce(j.n, 0), coalesce(j.tot, 0) - coalesce(k.refund, 0)
  from jual j full join kembali k on k.m = j.m
  order by 3 desc;
end;
$$;

-- ---------------------------------------------------------------------
-- 9. Izin eksekusi fungsi
-- ---------------------------------------------------------------------
revoke execute on function public.open_shift(uuid, numeric) from public, anon;
revoke execute on function public.close_shift(uuid, numeric, text) from public, anon;
revoke execute on function public.shift_summary(uuid) from public, anon;
revoke execute on function public.create_return(uuid, jsonb, text, text) from public, anon;
revoke execute on function public.create_receipt(uuid, uuid, text, date, jsonb, text, boolean) from public, anon;
revoke execute on function public.void_receipt(uuid, text) from public, anon;
revoke execute on function public.create_stock_count(uuid, date, jsonb, text) from public, anon;
revoke execute on function public.platform_overview() from public, anon;
revoke execute on function public.create_sale(uuid, uuid, jsonb, text, numeric, numeric, text, numeric, text) from public, anon;
revoke execute on function public.void_sale(uuid, text) from public, anon;
revoke execute on function public.report_summary(uuid, date, date) from public, anon;
revoke execute on function public.report_daily(uuid, date, date) from public, anon;
revoke execute on function public.report_top_items(uuid, date, date, int) from public, anon;
revoke execute on function public.report_by_method(uuid, date, date) from public, anon;

grant execute on function public.open_shift(uuid, numeric) to authenticated;
grant execute on function public.close_shift(uuid, numeric, text) to authenticated;
grant execute on function public.shift_summary(uuid) to authenticated;
grant execute on function public.create_return(uuid, jsonb, text, text) to authenticated;
grant execute on function public.create_receipt(uuid, uuid, text, date, jsonb, text, boolean) to authenticated;
grant execute on function public.void_receipt(uuid, text) to authenticated;
grant execute on function public.create_stock_count(uuid, date, jsonb, text) to authenticated;
grant execute on function public.platform_overview() to authenticated;
grant execute on function public.create_sale(uuid, uuid, jsonb, text, numeric, numeric, text, numeric, text) to authenticated;
grant execute on function public.void_sale(uuid, text) to authenticated;
grant execute on function public.report_summary(uuid, date, date) to authenticated;
grant execute on function public.report_daily(uuid, date, date) to authenticated;
grant execute on function public.report_top_items(uuid, date, date, int) to authenticated;
grant execute on function public.report_by_method(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';

-- =====================================================================
-- PAKET A: kas masuk/keluar dalam shift, pembatalan retur, kedaluwarsa barang
-- Jalankan SETELAH tahap 8. Aman dijalankan sekali saja.
-- =====================================================================

-- 0. Kolom dan tabel baru -----------------------------------------------
alter table public.items add column if not exists expiry_date date;
alter table public.goods_receipt_items add column if not exists expiry_date date;

alter table public.sale_returns
  add column if not exists voided_at timestamptz,
  add column if not exists voided_by uuid references auth.users (id) on delete set null,
  add column if not exists void_reason text check (void_reason is null or char_length(void_reason) <= 200);

-- View stok dibuat ulang supaya memuat kolom expiry_date
drop view if exists public.items_stock;
create view public.items_stock
with (security_invoker = true) as
select
  i.*,
  coalesce(
    sum(case when m.movement_type = 'in' then m.quantity else -m.quantity end),
    0
  ) as stock
from public.items i
left join public.stock_movements m on m.item_id = i.id
group by i.id;
grant select on public.items_stock to authenticated;
grant all on public.items_stock to service_role;

create table if not exists public.cash_movements (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  shift_id       uuid not null references public.cash_shifts (id) on delete restrict,
  kind           text not null check (kind in ('in','out')),
  amount         numeric(14,2) not null check (amount > 0),
  reason         text not null check (char_length(reason) between 3 and 100),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists cash_movements_shift_idx on public.cash_movements (shift_id, created_at);
create index if not exists items_expiry_idx on public.items (cooperative_id, expiry_date) where expiry_date is not null;

alter table public.cash_movements enable row level security;
drop policy if exists "cash_movements_select" on public.cash_movements;
create policy "cash_movements_select" on public.cash_movements for select to authenticated
  using (
    public.is_platform_admin()
    or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager'])
    or (created_by = (select auth.uid()) and public.is_cooperative_member(cooperative_id))
  );
grant select on public.cash_movements to authenticated;
grant all on public.cash_movements to service_role;

-- 1. Uang di laci memperhitungkan kas masuk/keluar dan mengabaikan retur yang dibatalkan
create or replace function public._shift_expected(p_shift_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select s.opening_cash
    + coalesce((select sum(x.total) from public.sales x
                where x.shift_id = s.id and x.status = 'completed'
                  and x.payment_method = 'cash'), 0)
    - coalesce((select sum(r.refund_amount) from public.sale_returns r
                where r.shift_id = s.id and r.refund_method = 'cash'
                  and r.voided_at is null), 0)
    + coalesce((select sum(c.amount) from public.cash_movements c
                where c.shift_id = s.id and c.kind = 'in'), 0)
    - coalesce((select sum(c.amount) from public.cash_movements c
                where c.shift_id = s.id and c.kind = 'out'), 0)
  from public.cash_shifts s where s.id = p_shift_id;
$$;
revoke execute on function public._shift_expected(uuid) from public, anon, authenticated;

drop function if exists public.shift_summary(uuid);
create or replace function public.shift_summary(p_shift_id uuid)
returns table (
  opening_cash numeric, trx_count bigint, cash_sales numeric,
  other_sales numeric, cash_refunds numeric, cash_in numeric, cash_out numeric,
  expected_cash numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := (select auth.uid());
  v_shift record;
begin
  select id, cooperative_id, opened_by, opening_cash into v_shift
  from public.cash_shifts where id = p_shift_id;
  if not found then raise exception 'SHIFT_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not (
       v_shift.opened_by = v_user
       or public.has_cooperative_role(v_shift.cooperative_id, array['cooperative_admin','manager'])
     ) then
    raise exception 'TIDAK_BERHAK';
  end if;

  return query
  select v_shift.opening_cash,
         (select count(*) from public.sales x where x.shift_id = p_shift_id and x.status = 'completed'),
         coalesce((select sum(x.total) from public.sales x
                   where x.shift_id = p_shift_id and x.status = 'completed' and x.payment_method = 'cash'), 0),
         coalesce((select sum(x.total) from public.sales x
                   where x.shift_id = p_shift_id and x.status = 'completed' and x.payment_method <> 'cash'), 0),
         coalesce((select sum(r.refund_amount) from public.sale_returns r
                   where r.shift_id = p_shift_id and r.refund_method = 'cash' and r.voided_at is null), 0),
         coalesce((select sum(c.amount) from public.cash_movements c
                   where c.shift_id = p_shift_id and c.kind = 'in'), 0),
         coalesce((select sum(c.amount) from public.cash_movements c
                   where c.shift_id = p_shift_id and c.kind = 'out'), 0),
         public._shift_expected(p_shift_id);
end;
$$;

-- 2. Catat kas masuk/keluar pada shift yang sedang terbuka (hanya pemilik shift)
create or replace function public.add_cash_movement(
  p_shift_id uuid, p_kind text, p_amount numeric, p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_shift  record;
  v_amount numeric;
  v_id     uuid;
begin
  select id, cooperative_id, opened_by, status into v_shift
  from public.cash_shifts where id = p_shift_id for update;
  if not found then raise exception 'SHIFT_TIDAK_DITEMUKAN'; end if;

  if v_user is null or v_shift.opened_by <> v_user
     or not public.has_cooperative_role(v_shift.cooperative_id, array['cooperative_admin','manager','cashier']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_shift.status <> 'open' then raise exception 'SHIFT_SUDAH_DITUTUP'; end if;
  if p_kind not in ('in','out') then raise exception 'JENIS_KAS_TIDAK_VALID'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 100 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  v_amount := round(p_amount, 0);
  if v_amount <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_kind = 'out' and v_amount > public._shift_expected(p_shift_id) then
    raise exception 'KAS_TIDAK_CUKUP';
  end if;

  insert into public.cash_movements (cooperative_id, shift_id, kind, amount, reason, created_by)
  values (v_shift.cooperative_id, p_shift_id, p_kind, v_amount, trim(p_reason), v_user)
  returning id into v_id;
  return v_id;
end;
$$;

-- 3. Batalkan retur (koreksi salah input). Stok kembali berkurang.
--    Retur dengan uang tunai hanya bisa dibatalkan selama shift-nya masih terbuka.
create or replace function public.void_return(p_return_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_ret   record;
  v_shift text;
  v_row   record;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id, cooperative_id, return_number, refund_method, shift_id, voided_at into v_ret
  from public.sale_returns where id = p_return_id for update;
  if not found then raise exception 'RETUR_TIDAK_DITEMUKAN'; end if;

  if v_user is null
     or not public.has_cooperative_role(v_ret.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_ret.voided_at is not null then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  if v_ret.refund_method = 'cash' and v_ret.shift_id is not null then
    select status into v_shift from public.cash_shifts where id = v_ret.shift_id;
    if v_shift <> 'open' then raise exception 'SHIFT_SUDAH_DITUTUP'; end if;
  end if;

  update public.sale_returns
     set voided_at = now(), voided_by = v_user, void_reason = trim(p_reason)
   where id = p_return_id;

  for v_row in
    select item_id, sum(quantity) as qty from public.sale_return_items
    where return_id = p_return_id group by item_id order by item_id
  loop
    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, return_id
    ) values (
      v_ret.cooperative_id, v_row.item_id, 'out', v_row.qty, v_today,
      'Pembatalan ' || v_ret.return_number, v_user, p_return_id
    );
  end loop;
end;
$$;

-- 4. Fungsi tahap 8 yang diperbarui (retur yang dibatalkan tidak dihitung; tanggal kedaluwarsa) ----
create or replace function public.void_sale(p_sale_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_sale  record;
  v_row   record;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id, cooperative_id, sale_number, status into v_sale
  from public.sales where id = p_sale_id for update;

  if not found then raise exception 'TRANSAKSI_TIDAK_DITEMUKAN'; end if;
  if v_user is null
     or not public.has_cooperative_role(v_sale.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_sale.status <> 'completed' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if exists (select 1 from public.sale_returns where sale_id = p_sale_id and voided_at is null) then
    raise exception 'SUDAH_ADA_RETUR';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  update public.sales
     set status = 'voided', voided_at = now(), voided_by = v_user, void_reason = trim(p_reason)
   where id = p_sale_id;

  for v_row in
    select item_id, quantity from public.sale_items where sale_id = p_sale_id order by item_id
  loop
    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, sale_id
    ) values (
      v_sale.cooperative_id, v_row.item_id, 'in', v_row.quantity, v_today,
      'Pembatalan ' || v_sale.sale_number, v_user, p_sale_id
    );
  end loop;
end;
$$;

create or replace function public.create_return(
  p_sale_id uuid, p_lines jsonb, p_reason text, p_refund_method text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_sale     record;
  v_g        record;
  v_si       record;
  v_done     numeric;
  v_line     numeric;
  v_lines    numeric := 0;
  v_cost     numeric := 0;
  v_net      numeric;
  v_tax      numeric;
  v_shift    uuid;
  v_number   text;
  v_day      text;
  v_seq      int;
  v_ret_id   uuid;
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id, cooperative_id, sale_number, status, subtotal, discount_amount, tax_rate
    into v_sale
  from public.sales where id = p_sale_id for update;
  if not found then raise exception 'TRANSAKSI_TIDAK_DITEMUKAN'; end if;

  if v_user is null
     or not public.has_cooperative_role(v_sale.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_sale.status <> 'completed' then raise exception 'TRANSAKSI_DIBATALKAN'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  if p_refund_method not in ('cash','transfer','qris') then raise exception 'METODE_TIDAK_VALID'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;

  select id into v_shift from public.cash_shifts
  where cooperative_id = v_sale.cooperative_id and opened_by = v_user and status = 'open';
  if p_refund_method = 'cash' and v_shift is null then
    raise exception 'SHIFT_BELUM_DIBUKA';
  end if;

  perform pg_advisory_xact_lock(hashtext('rt' || v_sale.cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.sale_returns
  where cooperative_id = v_sale.cooperative_id and return_number like 'RT-' || v_day || '-%';
  v_number := 'RT-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.sale_returns (
    cooperative_id, sale_id, return_number, reason, refund_method,
    refund_amount, net_amount, tax_amount, cost_amount, shift_id, created_by
  ) values (
    v_sale.cooperative_id, p_sale_id, v_number, trim(p_reason), p_refund_method,
    0, 0, 0, 0, v_shift, v_user
  ) returning id into v_ret_id;

  for v_g in
    select (e ->> 'sale_item_id')::uuid as sale_item_id,
           sum((e ->> 'quantity')::numeric) as qty
    from jsonb_array_elements(p_lines) e
    group by 1
    order by 1
  loop
    if v_g.qty is null or v_g.qty <= 0 then raise exception 'JUMLAH_TIDAK_VALID'; end if;

    select id, item_id, item_name, unit, quantity, buy_price, line_total into v_si
    from public.sale_items
    where id = v_g.sale_item_id and sale_id = p_sale_id;
    if not found then raise exception 'BARIS_TIDAK_DITEMUKAN'; end if;

    select coalesce(sum(x.quantity), 0) into v_done
    from public.sale_return_items x
    join public.sale_returns y on y.id = x.return_id
    where x.sale_item_id = v_si.id and y.voided_at is null;
    if v_g.qty > v_si.quantity - v_done then
      raise exception 'JUMLAH_RETUR_LEBIH:%', v_si.item_name;
    end if;

    v_line := round(v_si.line_total * v_g.qty / v_si.quantity, 0);

    insert into public.sale_return_items (
      return_id, cooperative_id, sale_item_id, item_id, item_name, unit,
      quantity, buy_price, line_total
    ) values (
      v_ret_id, v_sale.cooperative_id, v_si.id, v_si.item_id, v_si.item_name, v_si.unit,
      v_g.qty, v_si.buy_price, v_line
    );

    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, return_id
    ) values (
      v_sale.cooperative_id, v_si.item_id, 'in', v_g.qty, v_today,
      'Retur ' || v_number, v_user, v_ret_id
    );

    v_lines := v_lines + v_line;
    v_cost  := v_cost + v_g.qty * v_si.buy_price;
  end loop;

  if v_sale.subtotal > 0 then
    v_net := round(v_lines * (v_sale.subtotal - v_sale.discount_amount) / v_sale.subtotal, 0);
  else
    v_net := 0;
  end if;
  v_tax := round(v_net * v_sale.tax_rate / 100, 0);

  update public.sale_returns
     set refund_amount = v_net + v_tax, net_amount = v_net, tax_amount = v_tax,
         cost_amount = round(v_cost, 0)
   where id = v_ret_id;

  return v_ret_id;
end;
$$;

create or replace function public.create_receipt(
  p_cooperative_id uuid, p_supplier_id uuid, p_invoice text, p_received_at date,
  p_lines jsonb, p_note text, p_update_buy_price boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_l        record;
  v_item     record;
  v_stock    numeric;
  v_supplier text;
  v_rid      uuid;
  v_number   text;
  v_day      text;
  v_seq      int;
  v_line     numeric;
  v_total    numeric := 0;
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user is null
     or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','warehouse']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_received_at is null or p_received_at > v_today or p_received_at < v_today - 400 then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1 or jsonb_array_length(p_lines) > 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;

  if p_supplier_id is not null then
    select name into v_supplier from public.suppliers
    where id = p_supplier_id and cooperative_id = p_cooperative_id;
    if not found then raise exception 'PEMASOK_TIDAK_DITEMUKAN'; end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('bm' || p_cooperative_id::text));
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD');
  select count(*) + 1 into v_seq
  from public.goods_receipts
  where cooperative_id = p_cooperative_id and receipt_number like 'BM-' || v_day || '-%';
  v_number := 'BM-' || v_day || '-' || lpad(v_seq::text, 4, '0');

  insert into public.goods_receipts (
    cooperative_id, receipt_number, supplier_id, supplier_name, invoice_number,
    received_at, note, created_by
  ) values (
    p_cooperative_id, v_number, p_supplier_id, v_supplier, nullif(trim(p_invoice), ''),
    p_received_at, nullif(trim(p_note), ''), v_user
  ) returning id into v_rid;

  for v_l in
    select (e ->> 'item_id')::uuid as item_id,
           (e ->> 'quantity')::numeric as qty,
           (e ->> 'unit_cost')::numeric as cost,
           nullif(e ->> 'expiry_date', '')::date as expiry,
           ord
    from jsonb_array_elements(p_lines) with ordinality as t(e, ord)
    order by 1, ord
  loop
    if v_l.qty is null or v_l.qty <= 0 or v_l.qty > 1000000000 then
      raise exception 'JUMLAH_TIDAK_VALID';
    end if;
    if v_l.cost is null or v_l.cost < 0 or v_l.cost > 1000000000 then
      raise exception 'HARGA_TIDAK_VALID';
    end if;

    if v_l.expiry is not null
       and (v_l.expiry < p_received_at or v_l.expiry > v_today + 3650) then
      raise exception 'KEDALUWARSA_TIDAK_VALID';
    end if;

    select id, name, unit, expiry_date into v_item
    from public.items where id = v_l.item_id and cooperative_id = p_cooperative_id
    for update;
    if not found then raise exception 'BARANG_TIDAK_DITEMUKAN'; end if;

    select coalesce(sum(case when movement_type = 'in' then quantity else -quantity end), 0)
      into v_stock from public.stock_movements where item_id = v_item.id;

    v_line := round(v_l.qty * v_l.cost, 0);
    insert into public.goods_receipt_items (
      receipt_id, cooperative_id, item_id, item_name, unit, quantity, unit_cost, line_total, expiry_date
    ) values (
      v_rid, p_cooperative_id, v_item.id, v_item.name, v_item.unit, v_l.qty, v_l.cost, v_line, v_l.expiry
    );

    -- Tanggal kedaluwarsa barang = yang paling dekat di antara stok yang masih ada.
    if v_l.expiry is not null then
      update public.items
         set expiry_date = case
               when v_stock > 0 and v_item.expiry_date is not null
                 then least(v_item.expiry_date, v_l.expiry)
               else v_l.expiry end
       where id = v_item.id;
    end if;

    insert into public.stock_movements (
      cooperative_id, item_id, movement_type, quantity, moved_at, note, created_by, receipt_id
    ) values (
      p_cooperative_id, v_item.id, 'in', v_l.qty, p_received_at,
      'Penerimaan ' || v_number, v_user, v_rid
    );

    if coalesce(p_update_buy_price, false) then
      update public.items set buy_price = v_l.cost where id = v_item.id;
    end if;
    v_total := v_total + v_line;
  end loop;

  update public.goods_receipts set total_cost = v_total where id = v_rid;
  return v_rid;
end;
$$;

create or replace function public.report_summary(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (
  trx_count bigint, subtotal numeric, discount numeric, tax numeric,
  total numeric, cost numeric, gross_profit numeric, voided_count bigint,
  return_count bigint, return_amount numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with s as (
    select id, status, subtotal, discount_amount, tax_amount, total
    from public.sales
    where cooperative_id = p_cooperative_id and sold_at >= v_start and sold_at < v_end
  ),
  c as (
    select i.sale_id, sum(i.quantity * i.buy_price) as cost
    from public.sale_items i
    where i.sale_id in (select id from s where status = 'completed')
    group by i.sale_id
  ),
  a as (
    select
      count(*) filter (where s.status = 'completed') as n,
      coalesce(sum(s.subtotal) filter (where s.status = 'completed'), 0) as sub,
      coalesce(sum(s.discount_amount) filter (where s.status = 'completed'), 0) as disc,
      coalesce(sum(s.tax_amount) filter (where s.status = 'completed'), 0) as tx,
      coalesce(sum(s.total) filter (where s.status = 'completed'), 0) as tot,
      coalesce(sum(c.cost), 0) as cst,
      coalesce(sum(s.subtotal - s.discount_amount - coalesce(c.cost, 0))
               filter (where s.status = 'completed'), 0) as prf,
      count(*) filter (where s.status = 'voided') as vd
    from s left join c on c.sale_id = s.id
  ),
  r as (
    select count(*) as n,
           coalesce(sum(refund_amount), 0) as refund,
           coalesce(sum(tax_amount), 0) as tx,
           coalesce(sum(net_amount - cost_amount), 0) as prf,
           coalesce(sum(cost_amount), 0) as cst
    from public.sale_returns
    where cooperative_id = p_cooperative_id and returned_at >= v_start and returned_at < v_end
      and voided_at is null
  )
  select a.n, a.sub, a.disc, a.tx - r.tx, a.tot, a.cst - r.cst, a.prf - r.prf, a.vd, r.n, r.refund
  from a, r;
end;
$$;

create or replace function public.report_daily(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (day date, trx_count bigint, total numeric, gross_profit numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with s as (
    select id, (sold_at at time zone 'Asia/Jakarta')::date as d, subtotal, discount_amount, total
    from public.sales
    where cooperative_id = p_cooperative_id and status = 'completed'
      and sold_at >= v_start and sold_at < v_end
  ),
  c as (
    select i.sale_id, sum(i.quantity * i.buy_price) as cost
    from public.sale_items i where i.sale_id in (select id from s) group by i.sale_id
  ),
  sd as (
    select s.d, count(*) as n, sum(s.total) as tot,
           sum(s.subtotal - s.discount_amount - coalesce(c.cost, 0)) as prf
    from s left join c on c.sale_id = s.id group by s.d
  ),
  rd as (
    select (returned_at at time zone 'Asia/Jakarta')::date as d,
           sum(refund_amount) as refund, sum(net_amount - cost_amount) as prf
    from public.sale_returns
    where cooperative_id = p_cooperative_id and returned_at >= v_start and returned_at < v_end
      and voided_at is null
    group by 1
  )
  select g.d::date,
         coalesce(sd.n, 0),
         coalesce(sd.tot, 0) - coalesce(rd.refund, 0),
         coalesce(sd.prf, 0) - coalesce(rd.prf, 0)
  from generate_series(p_from, p_to, interval '1 day') as g(d)
  left join sd on sd.d = g.d::date
  left join rd on rd.d = g.d::date
  order by g.d;
end;
$$;

create or replace function public.report_top_items(
  p_cooperative_id uuid, p_from date, p_to date, p_limit int default 10
)
returns table (item_name text, unit text, quantity numeric, revenue numeric, profit numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with terjual as (
    select i.item_name, i.unit, sum(i.quantity) as q, sum(i.line_total) as rev,
           sum(i.line_total - i.quantity * i.buy_price) as prf
    from public.sale_items i
    join public.sales s on s.id = i.sale_id
    where s.cooperative_id = p_cooperative_id and s.status = 'completed'
      and s.sold_at >= v_start and s.sold_at < v_end
    group by i.item_name, i.unit
  ),
  diretur as (
    select ri.item_name, ri.unit, sum(ri.quantity) as q, sum(ri.line_total) as rev,
           sum(ri.line_total - ri.quantity * ri.buy_price) as prf
    from public.sale_return_items ri
    join public.sale_returns r on r.id = ri.return_id
    where r.cooperative_id = p_cooperative_id
      and r.returned_at >= v_start and r.returned_at < v_end
      and r.voided_at is null
    group by ri.item_name, ri.unit
  )
  select t.item_name, t.unit,
         t.q - coalesce(d.q, 0),
         t.rev - coalesce(d.rev, 0),
         t.prf - coalesce(d.prf, 0)
  from terjual t
  left join diretur d on d.item_name = t.item_name and d.unit = t.unit
  order by t.rev - coalesce(d.rev, 0) desc, t.item_name
  limit greatest(1, least(coalesce(p_limit, 10), 100));
end;
$$;

create or replace function public.report_by_method(
  p_cooperative_id uuid, p_from date, p_to date
)
returns table (payment_method text, trx_count bigint, total numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end   timestamptz;
begin
  if not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'RENTANG_TIDAK_VALID';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Jakarta';
  v_end   := (p_to + 1)::timestamp at time zone 'Asia/Jakarta';

  return query
  with jual as (
    select s.payment_method as m, count(*) as n, sum(s.total) as tot
    from public.sales s
    where s.cooperative_id = p_cooperative_id and s.status = 'completed'
      and s.sold_at >= v_start and s.sold_at < v_end
    group by s.payment_method
  ),
  kembali as (
    select r.refund_method as m, sum(r.refund_amount) as refund
    from public.sale_returns r
    where r.cooperative_id = p_cooperative_id
      and r.returned_at >= v_start and r.returned_at < v_end
      and r.voided_at is null
    group by r.refund_method
  )
  select coalesce(j.m, k.m), coalesce(j.n, 0), coalesce(j.tot, 0) - coalesce(k.refund, 0)
  from jual j full join kembali k on k.m = j.m
  order by 3 desc;
end;
$$;


revoke execute on function public.add_cash_movement(uuid, text, numeric, text) from public, anon;
revoke execute on function public.void_return(uuid, text) from public, anon;
revoke execute on function public.shift_summary(uuid) from public, anon;
grant execute on function public.add_cash_movement(uuid, text, numeric, text) to authenticated;
grant execute on function public.void_return(uuid, text) to authenticated;
grant execute on function public.shift_summary(uuid) to authenticated;

notify pgrst, 'reload schema';

-- =====================================================================
-- PAKET B: simpan pinjam dasar, SHU/RAT, setoran uang ke Agrinas
-- Jalankan SETELAH Paket A. Aman dijalankan sekali saja.
-- Semua tulisan lewat fungsi (SECURITY DEFINER); tabel hanya bisa dibaca
-- oleh manajer/admin koperasi. Simpan pinjam TIDAK memengaruhi laci kasir.
-- =====================================================================

-- 1. Anggota -----------------------------------------------------------
create table if not exists public.members (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_number  text not null,
  name           text not null check (char_length(btrim(name)) between 2 and 120),
  phone          text check (phone is null or char_length(phone) <= 20),
  address        text check (address is null or char_length(address) <= 200),
  joined_at      date not null,
  status         text not null default 'active' check (status in ('active','inactive')),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (cooperative_id, member_number)
);

-- 2. Simpanan ------------------------------------------------------------
create table if not exists public.savings_transactions (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_id      uuid not null references public.members (id) on delete restrict,
  kind           text not null check (kind in ('pokok','wajib','sukarela')),
  direction      text not null check (direction in ('setor','tarik')),
  amount         numeric(14,2) not null check (amount > 0),
  tx_date        date not null,
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200)
);
create index if not exists savings_member_idx on public.savings_transactions (member_id, tx_date);

-- 3. Pinjaman (jasa flat per bulan), jadwal angsuran, pembayaran -------------
create table if not exists public.loans (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_id      uuid not null references public.members (id) on delete restrict,
  loan_number    text not null,
  principal      numeric(14,2) not null check (principal > 0),
  rate_percent   numeric(5,2) not null check (rate_percent >= 0 and rate_percent <= 10),
  tenor_months   int not null check (tenor_months between 1 and 60),
  interest_total numeric(14,2) not null check (interest_total >= 0),
  total_payable  numeric(14,2) not null check (total_payable > 0),
  start_date     date not null,
  status         text not null default 'active' check (status in ('active','paid','void')),
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200),
  unique (cooperative_id, loan_number)
);
create index if not exists loans_member_idx on public.loans (member_id);

create table if not exists public.loan_installments (
  id             uuid primary key default gen_random_uuid(),
  loan_id        uuid not null references public.loans (id) on delete cascade,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  seq            int not null,
  due_date       date not null,
  amount_due     numeric(14,2) not null check (amount_due > 0),
  unique (loan_id, seq)
);

create table if not exists public.loan_payments (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  loan_id        uuid not null references public.loans (id) on delete restrict,
  amount         numeric(14,2) not null check (amount > 0),
  paid_at        date not null,
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200)
);
create index if not exists loan_payments_loan_idx on public.loan_payments (loan_id, paid_at);

-- 4. SHU -------------------------------------------------------------------
create table if not exists public.shu_runs (
  id                 uuid primary key default gen_random_uuid(),
  cooperative_id     uuid not null references public.cooperatives (id) on delete cascade,
  fiscal_year        int not null check (fiscal_year between 2000 and 2100),
  total_shu          numeric(14,2) not null check (total_shu > 0),
  pct_cadangan       numeric(5,2) not null check (pct_cadangan >= 0),
  pct_jasa_simpanan  numeric(5,2) not null check (pct_jasa_simpanan >= 0),
  pct_jasa_usaha     numeric(5,2) not null check (pct_jasa_usaha >= 0),
  pct_pengurus       numeric(5,2) not null check (pct_pengurus >= 0),
  pct_pendidikan     numeric(5,2) not null check (pct_pendidikan >= 0),
  pct_sosial         numeric(5,2) not null check (pct_sosial >= 0),
  amt_cadangan       numeric(14,2) not null,
  amt_jasa_simpanan  numeric(14,2) not null,
  amt_jasa_usaha     numeric(14,2) not null,
  amt_pengurus       numeric(14,2) not null,
  amt_pendidikan     numeric(14,2) not null,
  amt_sosial         numeric(14,2) not null,
  savings_basis_total  numeric(14,2) not null default 0,
  interest_basis_total numeric(14,2) not null default 0,
  status             text not null default 'final' check (status in ('final','void')),
  note               text check (note is null or char_length(note) <= 200),
  created_by         uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  voided_at          timestamptz,
  voided_by          uuid references auth.users (id) on delete set null,
  void_reason        text check (void_reason is null or char_length(void_reason) <= 200)
);
create unique index if not exists shu_runs_final_unique
  on public.shu_runs (cooperative_id, fiscal_year) where status = 'final';

create table if not exists public.shu_member_shares (
  id             uuid primary key default gen_random_uuid(),
  run_id         uuid not null references public.shu_runs (id) on delete cascade,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_id      uuid not null references public.members (id) on delete restrict,
  savings_basis  numeric(14,2) not null default 0,
  interest_basis numeric(14,2) not null default 0,
  share_savings  numeric(14,2) not null default 0,
  share_usaha    numeric(14,2) not null default 0,
  share_total    numeric(14,2) not null default 0
);
create index if not exists shu_shares_run_idx on public.shu_member_shares (run_id);

-- 5. Setoran uang ke Agrinas -----------------------------------------------
create table if not exists public.agrinas_remittances (
  id                uuid primary key default gen_random_uuid(),
  cooperative_id    uuid not null references public.cooperatives (id) on delete cascade,
  remittance_number text not null,
  amount            numeric(14,2) not null check (amount > 0),
  remitted_at       date not null,
  method            text not null check (method in ('transfer','tunai')),
  reference         text check (reference is null or char_length(reference) <= 60),
  note              text check (note is null or char_length(note) <= 200),
  status            text not null default 'disetor' check (status in ('disetor','dikonfirmasi','dibatalkan')),
  status_note       text check (status_note is null or char_length(status_note) <= 200),
  status_changed_at timestamptz,
  status_changed_by uuid references auth.users (id) on delete set null,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  unique (cooperative_id, remittance_number)
);
create index if not exists remittances_coop_idx on public.agrinas_remittances (cooperative_id, remitted_at desc);

-- 6. RLS: hanya manajer/admin koperasi (dan Super Admin) yang boleh membaca -------
do $$
declare t text;
begin
  foreach t in array array['members','savings_transactions','loans','loan_installments','loan_payments',
                           'shu_runs','shu_member_shares','agrinas_remittances']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_select" on public.%I', t, t);
    execute format($p$create policy "%s_select" on public.%I for select to authenticated
      using (public.is_platform_admin()
             or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager']))$p$, t, t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- 7. Tampilan (view) ringkas -----------------------------------------------------
create or replace view public.member_savings
with (security_invoker = true) as
select
  m.id as member_id,
  m.cooperative_id,
  coalesce(sum(case when s.kind = 'pokok'    then case s.direction when 'setor' then s.amount else -s.amount end end), 0) as pokok,
  coalesce(sum(case when s.kind = 'wajib'    then case s.direction when 'setor' then s.amount else -s.amount end end), 0) as wajib,
  coalesce(sum(case when s.kind = 'sukarela' then case s.direction when 'setor' then s.amount else -s.amount end end), 0) as sukarela,
  coalesce(sum(case s.direction when 'setor' then s.amount else -s.amount end), 0) as total
from public.members m
left join public.savings_transactions s on s.member_id = m.id and s.voided_at is null
group by m.id;
grant select on public.member_savings to authenticated;
grant all on public.member_savings to service_role;

create or replace view public.loan_status
with (security_invoker = true) as
select
  l.id, l.cooperative_id, l.member_id, l.loan_number, l.principal, l.rate_percent, l.tenor_months,
  l.interest_total, l.total_payable, l.start_date, l.status, l.note, l.created_at,
  m.name as member_name, m.member_number,
  coalesce(p.paid, 0) as paid_total,
  l.total_payable - coalesce(p.paid, 0) as outstanding,
  case when l.status = 'active'
       then greatest(0, coalesce(d.due, 0) - coalesce(p.paid, 0))
       else 0 end as overdue_amount
from public.loans l
join public.members m on m.id = l.member_id
left join (select loan_id, sum(amount) as paid from public.loan_payments
           where voided_at is null group by loan_id) p on p.loan_id = l.id
left join (select loan_id, sum(amount_due) as due from public.loan_installments
           where due_date <= (now() at time zone 'Asia/Jakarta')::date group by loan_id) d on d.loan_id = l.id;
grant select on public.loan_status to authenticated;
grant all on public.loan_status to service_role;

-- 8. Fungsi: anggota ---------------------------------------------------------------
create or replace function public.create_member(
  p_cooperative_id uuid, p_name text, p_phone text, p_address text, p_joined_at date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_n     int;
  v_id    uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_name is null or char_length(btrim(p_name)) < 2 or char_length(p_name) > 120 then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  if p_joined_at is null or p_joined_at > v_today or p_joined_at < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':member'));
  select count(*) + 1 into v_n from public.members where cooperative_id = p_cooperative_id;

  insert into public.members (cooperative_id, member_number, name, phone, address, joined_at, created_by)
  values (p_cooperative_id, 'A-' || lpad(v_n::text, 4, '0'), btrim(p_name),
          nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_address, '')), ''),
          p_joined_at, v_user)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.update_member(
  p_member_id uuid, p_name text, p_phone text, p_address text, p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_m    record;
begin
  select id, cooperative_id into v_m from public.members where id = p_member_id for update;
  if not found then raise exception 'ANGGOTA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_m.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_name is null or char_length(btrim(p_name)) < 2 or char_length(p_name) > 120
     or p_status not in ('active','inactive') then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  if p_status = 'inactive' and exists (
       select 1 from public.loans where member_id = p_member_id and status = 'active') then
    raise exception 'MASIH_ADA_PINJAMAN';
  end if;

  update public.members
     set name = btrim(p_name),
         phone = nullif(btrim(coalesce(p_phone, '')), ''),
         address = nullif(btrim(coalesce(p_address, '')), ''),
         status = p_status, updated_at = now()
   where id = p_member_id;
end;
$$;

-- 9. Fungsi: simpanan ------------------------------------------------------------------
create or replace function public._saldo_simpanan(p_member_id uuid, p_kind text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(case direction when 'setor' then amount else -amount end), 0)
  from public.savings_transactions
  where member_id = p_member_id and kind = p_kind and voided_at is null;
$$;
revoke execute on function public._saldo_simpanan(uuid, text) from public, anon, authenticated;

create or replace function public.record_saving(
  p_cooperative_id uuid, p_member_id uuid, p_kind text, p_direction text,
  p_amount numeric, p_tx_date date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_m      record;
  v_amount numeric;
  v_id     uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  select id, status into v_m from public.members
   where id = p_member_id and cooperative_id = p_cooperative_id for update;
  if not found then raise exception 'ANGGOTA_TIDAK_DITEMUKAN'; end if;
  if v_m.status <> 'active' then raise exception 'ANGGOTA_NONAKTIF'; end if;

  if p_kind not in ('pokok','wajib','sukarela') or p_direction not in ('setor','tarik') then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  if p_direction = 'tarik' and p_kind <> 'sukarela' then raise exception 'TARIK_HANYA_SUKARELA'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_amount := round(p_amount, 0);
  if v_amount <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_tx_date is null or p_tx_date > v_today or p_tx_date < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  if p_direction = 'tarik' and v_amount > public._saldo_simpanan(p_member_id, p_kind) then
    raise exception 'SALDO_TIDAK_CUKUP';
  end if;

  insert into public.savings_transactions (cooperative_id, member_id, kind, direction, amount, tx_date, note, created_by)
  values (p_cooperative_id, p_member_id, p_kind, p_direction, v_amount, p_tx_date,
          nullif(btrim(coalesce(p_note, '')), ''), v_user)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.void_saving(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_s    record;
begin
  select id, cooperative_id, member_id, kind, direction, amount, voided_at into v_s
  from public.savings_transactions where id = p_id;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_s.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  perform 1 from public.members where id = v_s.member_id for update;

  select voided_at into v_s.voided_at from public.savings_transactions where id = p_id for update;
  if v_s.voided_at is not null then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  -- Membatalkan setoran sukarela tidak boleh membuat saldo minus.
  if v_s.direction = 'setor' and v_s.kind = 'sukarela'
     and public._saldo_simpanan(v_s.member_id, 'sukarela') - v_s.amount < 0 then
    raise exception 'SALDO_TIDAK_CUKUP';
  end if;

  update public.savings_transactions
     set voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_id;
end;
$$;

-- 10. Fungsi: pinjaman ----------------------------------------------------------------------
create or replace function public.create_loan(
  p_cooperative_id uuid, p_member_id uuid, p_principal numeric, p_rate_percent numeric,
  p_tenor_months int, p_start_date date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
  v_m        record;
  v_principal numeric;
  v_interest numeric;
  v_total    numeric;
  v_base     numeric;
  v_n        int;
  v_id       uuid;
  i          int;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  select id, status into v_m from public.members
   where id = p_member_id and cooperative_id = p_cooperative_id for update;
  if not found then raise exception 'ANGGOTA_TIDAK_DITEMUKAN'; end if;
  if v_m.status <> 'active' then raise exception 'ANGGOTA_NONAKTIF'; end if;

  if p_principal is null or p_principal <= 0 or p_principal > 1000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_rate_percent is null or p_rate_percent < 0 or p_rate_percent > 10 then raise exception 'JASA_TIDAK_VALID'; end if;
  if p_tenor_months is null or p_tenor_months < 1 or p_tenor_months > 60 then raise exception 'TENOR_TIDAK_VALID'; end if;
  if p_start_date is null or p_start_date < v_today - 365 or p_start_date > v_today + 365 then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  v_principal := round(p_principal, 0);
  if v_principal <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_interest := round(v_principal * p_rate_percent / 100 * p_tenor_months, 0);
  v_total := v_principal + v_interest;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':loan'));
  select count(*) + 1 into v_n from public.loans where cooperative_id = p_cooperative_id;

  insert into public.loans (cooperative_id, member_id, loan_number, principal, rate_percent, tenor_months,
                            interest_total, total_payable, start_date, note, created_by)
  values (p_cooperative_id, p_member_id, 'P-' || lpad(v_n::text, 4, '0'), v_principal, p_rate_percent,
          p_tenor_months, v_interest, v_total, p_start_date,
          nullif(btrim(coalesce(p_note, '')), ''), v_user)
  returning id into v_id;

  v_base := floor(v_total / p_tenor_months);
  for i in 1 .. p_tenor_months loop
    insert into public.loan_installments (loan_id, cooperative_id, seq, due_date, amount_due)
    values (v_id, p_cooperative_id, i, (p_start_date + (i || ' month')::interval)::date,
            case when i = p_tenor_months then v_total - v_base * (p_tenor_months - 1) else v_base end);
  end loop;
  return v_id;
end;
$$;

create or replace function public.record_loan_payment(
  p_loan_id uuid, p_amount numeric, p_paid_at date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_l      record;
  v_amount numeric;
  v_paid   numeric;
  v_id     uuid;
begin
  select id, cooperative_id, total_payable, start_date, status into v_l
  from public.loans where id = p_loan_id for update;
  if not found then raise exception 'PINJAMAN_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_l.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_l.status <> 'active' then raise exception 'PINJAMAN_TIDAK_AKTIF'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_amount := round(p_amount, 0);
  if v_amount <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_paid_at is null or p_paid_at > v_today or p_paid_at < v_l.start_date then raise exception 'TANGGAL_TIDAK_VALID'; end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  select coalesce(sum(amount), 0) into v_paid from public.loan_payments
   where loan_id = p_loan_id and voided_at is null;
  if v_amount > v_l.total_payable - v_paid then raise exception 'MELEBIHI_SISA_PINJAMAN'; end if;

  insert into public.loan_payments (cooperative_id, loan_id, amount, paid_at, note, created_by)
  values (v_l.cooperative_id, p_loan_id, v_amount, p_paid_at, nullif(btrim(coalesce(p_note, '')), ''), v_user)
  returning id into v_id;

  if v_paid + v_amount >= v_l.total_payable then
    update public.loans set status = 'paid' where id = p_loan_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.void_loan_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_p    record;
begin
  select id, cooperative_id, loan_id into v_p from public.loan_payments where id = p_payment_id;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_p.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  perform 1 from public.loans where id = v_p.loan_id for update;
  if exists (select 1 from public.loan_payments where id = p_payment_id and voided_at is not null) then
    raise exception 'SUDAH_DIBATALKAN';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  update public.loan_payments
     set voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_payment_id;
  update public.loans set status = 'active' where id = v_p.loan_id and status = 'paid';
end;
$$;

create or replace function public.void_loan(p_loan_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_l    record;
begin
  select id, cooperative_id, status into v_l from public.loans where id = p_loan_id for update;
  if not found then raise exception 'PINJAMAN_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_l.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_l.status = 'void' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  if exists (select 1 from public.loan_payments where loan_id = p_loan_id and voided_at is null) then
    raise exception 'ADA_ANGSURAN';
  end if;

  update public.loans
     set status = 'void', voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_loan_id;
end;
$$;

-- 11. Fungsi: SHU --------------------------------------------------------------------------------
-- Dasar jasa simpanan = saldo simpanan (semua jenis) per 31 Desember tahun buku.
-- Dasar jasa usaha    = bagian jasa (bunga) dari angsuran yang dibayar selama tahun buku.
create or replace function public.calculate_shu(
  p_cooperative_id uuid, p_year int, p_total_shu numeric, p_pct jsonb, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_total  numeric;
  v_pc numeric; v_ps numeric; v_pu numeric; v_pp numeric; v_pd numeric; v_pso numeric;
  v_ac numeric; v_as numeric; v_au numeric; v_ap numeric; v_ad numeric; v_aso numeric;
  v_end    date;
  v_sb     numeric;
  v_ib     numeric;
  v_id     uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_year is null or p_year < 2000 or p_year > extract(year from v_today)::int then
    raise exception 'TAHUN_TIDAK_VALID';
  end if;
  if p_total_shu is null or p_total_shu <= 0 or p_total_shu > 100000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_total := round(p_total_shu, 0);
  if v_total <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  v_pc  := coalesce((p_pct ->> 'cadangan')::numeric, 0);
  v_ps  := coalesce((p_pct ->> 'jasa_simpanan')::numeric, 0);
  v_pu  := coalesce((p_pct ->> 'jasa_usaha')::numeric, 0);
  v_pp  := coalesce((p_pct ->> 'pengurus')::numeric, 0);
  v_pd  := coalesce((p_pct ->> 'pendidikan')::numeric, 0);
  v_pso := coalesce((p_pct ->> 'sosial')::numeric, 0);
  if least(v_pc, v_ps, v_pu, v_pp, v_pd, v_pso) < 0
     or abs(v_pc + v_ps + v_pu + v_pp + v_pd + v_pso - 100) > 0.005 then
    raise exception 'PERSENTASE_TIDAK_100';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':shu'));
  if exists (select 1 from public.shu_runs
             where cooperative_id = p_cooperative_id and fiscal_year = p_year and status = 'final') then
    raise exception 'SHU_SUDAH_ADA';
  end if;

  v_as  := floor(v_total * v_ps  / 100);
  v_au  := floor(v_total * v_pu  / 100);
  v_ap  := floor(v_total * v_pp  / 100);
  v_ad  := floor(v_total * v_pd  / 100);
  v_aso := floor(v_total * v_pso / 100);
  v_ac  := v_total - v_as - v_au - v_ap - v_ad - v_aso;   -- sisa pembulatan masuk cadangan

  v_end := make_date(p_year, 12, 31);

  with b as (
    select m.id as member_id,
           coalesce((select sum(case s.direction when 'setor' then s.amount else -s.amount end)
                     from public.savings_transactions s
                     where s.member_id = m.id and s.voided_at is null and s.tx_date <= v_end), 0) as sb,
           coalesce((select sum(pay.amount * l.interest_total / l.total_payable)
                     from public.loan_payments pay
                     join public.loans l on l.id = pay.loan_id and l.status <> 'void'
                     where l.member_id = m.id and pay.voided_at is null
                       and pay.paid_at between make_date(p_year, 1, 1) and v_end), 0) as ib
    from public.members m
    where m.cooperative_id = p_cooperative_id
  )
  select coalesce(sum(greatest(sb, 0)), 0), coalesce(sum(ib), 0) into v_sb, v_ib from b;

  insert into public.shu_runs (
    cooperative_id, fiscal_year, total_shu,
    pct_cadangan, pct_jasa_simpanan, pct_jasa_usaha, pct_pengurus, pct_pendidikan, pct_sosial,
    amt_cadangan, amt_jasa_simpanan, amt_jasa_usaha, amt_pengurus, amt_pendidikan, amt_sosial,
    savings_basis_total, interest_basis_total, note, created_by
  ) values (
    p_cooperative_id, p_year, v_total, v_pc, v_ps, v_pu, v_pp, v_pd, v_pso,
    v_ac, v_as, v_au, v_ap, v_ad, v_aso, round(v_sb, 2), round(v_ib, 2),
    nullif(btrim(coalesce(p_note, '')), ''), v_user
  ) returning id into v_id;

  with b as (
    select m.id as member_id,
           coalesce((select sum(case s.direction when 'setor' then s.amount else -s.amount end)
                     from public.savings_transactions s
                     where s.member_id = m.id and s.voided_at is null and s.tx_date <= v_end), 0) as sb,
           coalesce((select sum(pay.amount * l.interest_total / l.total_payable)
                     from public.loan_payments pay
                     join public.loans l on l.id = pay.loan_id and l.status <> 'void'
                     where l.member_id = m.id and pay.voided_at is null
                       and pay.paid_at between make_date(p_year, 1, 1) and v_end), 0) as ib
    from public.members m
    where m.cooperative_id = p_cooperative_id
  )
  insert into public.shu_member_shares (
    run_id, cooperative_id, member_id, savings_basis, interest_basis, share_savings, share_usaha, share_total
  )
  select v_id, p_cooperative_id, b.member_id,
         round(greatest(b.sb, 0), 2), round(b.ib, 2),
         case when v_sb > 0 then floor(v_as * greatest(b.sb, 0) / v_sb) else 0 end,
         case when v_ib > 0 then floor(v_au * b.ib / v_ib) else 0 end,
         (case when v_sb > 0 then floor(v_as * greatest(b.sb, 0) / v_sb) else 0 end)
         + (case when v_ib > 0 then floor(v_au * b.ib / v_ib) else 0 end)
  from b
  where greatest(b.sb, 0) > 0 or b.ib > 0;

  return v_id;
end;
$$;

create or replace function public.void_shu_run(p_run_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_r    record;
begin
  select id, cooperative_id, status into v_r from public.shu_runs where id = p_run_id for update;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_r.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_r.status = 'void' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  update public.shu_runs
     set status = 'void', voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_run_id;
end;
$$;

-- 12. Fungsi: setoran uang ke Agrinas ------------------------------------------------------------
create or replace function public.create_remittance(
  p_cooperative_id uuid, p_amount numeric, p_remitted_at date, p_method text, p_reference text, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_amount numeric;
  v_n      int;
  v_id     uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_amount := round(p_amount, 0);
  if v_amount <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_remitted_at is null or p_remitted_at > v_today or p_remitted_at < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_method not in ('transfer','tunai') then raise exception 'DATA_TIDAK_VALID'; end if;
  if (p_reference is not null and char_length(p_reference) > 60)
     or (p_note is not null and char_length(p_note) > 200) then
    raise exception 'DATA_TIDAK_VALID';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':setoran'));
  select count(*) + 1 into v_n from public.agrinas_remittances where cooperative_id = p_cooperative_id;

  insert into public.agrinas_remittances (
    cooperative_id, remittance_number, amount, remitted_at, method, reference, note, created_by
  ) values (
    p_cooperative_id, 'SA-' || lpad(v_n::text, 4, '0'), v_amount, p_remitted_at, p_method,
    nullif(btrim(coalesce(p_reference, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), v_user
  ) returning id into v_id;
  return v_id;
end;
$$;

-- disetor -> dikonfirmasi | dibatalkan. Status akhir tidak bisa diubah lagi.
create or replace function public.set_remittance_status(p_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_r    record;
begin
  select id, cooperative_id, status into v_r from public.agrinas_remittances where id = p_id for update;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_r.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_r.status <> 'disetor' or p_status not in ('dikonfirmasi','dibatalkan') then
    raise exception 'STATUS_TIDAK_VALID';
  end if;
  if p_status = 'dibatalkan' and (p_note is null or char_length(btrim(p_note)) < 3) then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  update public.agrinas_remittances
     set status = p_status, status_note = nullif(btrim(coalesce(p_note, '')), ''),
         status_changed_at = now(), status_changed_by = v_user
   where id = p_id;
end;
$$;

-- 13. Hak eksekusi ------------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'create_member(uuid,text,text,text,date)',
    'update_member(uuid,text,text,text,text)',
    'record_saving(uuid,uuid,text,text,numeric,date,text)',
    'void_saving(uuid,text)',
    'create_loan(uuid,uuid,numeric,numeric,integer,date,text)',
    'record_loan_payment(uuid,numeric,date,text)',
    'void_loan_payment(uuid,text)',
    'void_loan(uuid,text)',
    'calculate_shu(uuid,integer,numeric,jsonb,text)',
    'void_shu_run(uuid,text)',
    'create_remittance(uuid,numeric,date,text,text,text)',
    'set_remittance_status(uuid,text,text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';


-- ===== PAKET C =====
-- =====================================================================
-- PAKET C: Surat Terima Barang (STB) dan Generator Surat
-- Jalankan SETELAH Paket B. Aman dijalankan sekali saja.
-- Semua tulisan lewat fungsi (SECURITY DEFINER); tabel hanya bisa dibaca.
-- STB tidak mengubah stok (stok tetap lewat menu Penerimaan barang).
-- =====================================================================

-- 1. Kop surat (satu baris per koperasi) ----------------------------------
create table if not exists public.letterheads (
  cooperative_id uuid primary key references public.cooperatives (id) on delete cascade,
  org_name       text not null check (char_length(btrim(org_name)) between 2 and 120),
  address        text check (address is null or char_length(address) <= 300),
  contact        text check (contact is null or char_length(contact) <= 200),
  logo_data      text check (logo_data is null
                             or (logo_data like 'data:image/%' and char_length(logo_data) <= 400000)),
  city           text check (city is null or char_length(city) <= 60),
  number_suffix  text not null default 'KDKMP' check (number_suffix ~ '^[A-Za-z0-9._-]{1,30}$'),
  signer_name    text check (signer_name is null or char_length(signer_name) <= 100),
  signer_title   text check (signer_title is null or char_length(signer_title) <= 100),
  updated_by     uuid references auth.users (id) on delete set null,
  updated_at     timestamptz not null default now()
);

-- 2. Surat Terima Barang ----------------------------------------------------
create table if not exists public.delivery_notes (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  do_number      text check (do_number is null or char_length(do_number) <= 60),
  po_number      text check (po_number is null or char_length(po_number) <= 60),
  note_date      date not null,
  note_time      text check (note_time is null or note_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  sender_name    text check (sender_name is null or char_length(sender_name) <= 120),
  sender_address text check (sender_address is null or char_length(sender_address) <= 200),
  receiver_name  text not null check (char_length(btrim(receiver_name)) between 2 and 120),
  paper          text not null default 'A4' check (paper in ('A4','F4','A5')),
  copies         int  not null default 2 check (copies in (1,2)),
  table_rows     int  check (table_rows is null or table_rows between 3 and 30),
  status         text not null default 'active' check (status in ('active','void')),
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists delivery_notes_coop_idx on public.delivery_notes (cooperative_id, note_date desc);

create table if not exists public.delivery_note_items (
  id             uuid primary key default gen_random_uuid(),
  note_id        uuid not null references public.delivery_notes (id) on delete cascade,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  line_no        int  not null,
  item_name      text not null check (char_length(btrim(item_name)) between 1 and 150),
  spec           text check (spec is null or char_length(spec) <= 150),
  qty            numeric(14,3) not null check (qty > 0),
  unit           text check (unit is null or char_length(unit) <= 30),
  condition      text check (condition is null or char_length(condition) <= 40),
  remarks        text check (remarks is null or char_length(remarks) <= 200),
  unique (note_id, line_no)
);

-- 3. Surat (tulis bebas) ----------------------------------------------------
create table if not exists public.letters (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  seq            int,
  seq_year       int,
  letter_number  text not null check (char_length(btrim(letter_number)) between 1 and 80),
  attachment     text check (attachment is null or char_length(attachment) <= 60),
  subject        text not null check (char_length(btrim(subject)) between 3 and 200),
  recipient      text not null check (char_length(btrim(recipient)) between 2 and 300),
  place          text check (place is null or char_length(place) <= 60),
  letter_date    date not null,
  body           text not null check (char_length(btrim(body)) between 3 and 20000),
  signer_name    text check (signer_name is null or char_length(signer_name) <= 100),
  signer_title   text check (signer_title is null or char_length(signer_title) <= 100),
  cc             text check (cc is null or char_length(cc) <= 300),
  status         text not null default 'draft' check (status in ('draft','final','archived')),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists letters_seq_uq on public.letters (cooperative_id, seq_year, seq) where seq is not null;
create index if not exists letters_coop_idx on public.letters (cooperative_id, letter_date desc);

-- 4. RLS: hanya baca -------------------------------------------------------------
alter table public.letterheads enable row level security;
alter table public.letters enable row level security;
alter table public.delivery_notes enable row level security;
alter table public.delivery_note_items enable row level security;

drop policy if exists letterheads_select on public.letterheads;
create policy letterheads_select on public.letterheads for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']));

drop policy if exists letters_select on public.letters;
create policy letters_select on public.letters for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager']));

drop policy if exists delivery_notes_select on public.delivery_notes;
create policy delivery_notes_select on public.delivery_notes for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']));

drop policy if exists delivery_note_items_select on public.delivery_note_items;
create policy delivery_note_items_select on public.delivery_note_items for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']));

grant select on public.letterheads, public.letters, public.delivery_notes, public.delivery_note_items to authenticated;
grant all on public.letterheads, public.letters, public.delivery_notes, public.delivery_note_items to service_role;

-- 5. Fungsi: kop surat --------------------------------------------------------------
create or replace function public.save_letterhead(
  p_cooperative_id uuid, p_org_name text, p_address text, p_contact text,
  p_logo text, p_clear_logo boolean, p_city text, p_suffix text,
  p_signer_name text, p_signer_title text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_suffix text := coalesce(nullif(btrim(coalesce(p_suffix, '')), ''), 'KDKMP');
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_org_name is null or char_length(btrim(p_org_name)) < 2 or char_length(p_org_name) > 120
     or v_suffix !~ '^[A-Za-z0-9._-]{1,30}$'
     or (p_logo is not null and (p_logo not like 'data:image/%' or char_length(p_logo) > 400000)) then
    raise exception 'DATA_TIDAK_VALID';
  end if;

  insert into public.letterheads as l
    (cooperative_id, org_name, address, contact, logo_data, city, number_suffix, signer_name, signer_title, updated_by)
  values (p_cooperative_id, btrim(p_org_name),
          nullif(btrim(coalesce(p_address, '')), ''), nullif(btrim(coalesce(p_contact, '')), ''),
          case when coalesce(p_clear_logo, false) then null else p_logo end,
          nullif(btrim(coalesce(p_city, '')), ''), v_suffix,
          nullif(btrim(coalesce(p_signer_name, '')), ''), nullif(btrim(coalesce(p_signer_title, '')), ''), v_user)
  on conflict (cooperative_id) do update set
    org_name = excluded.org_name, address = excluded.address, contact = excluded.contact,
    logo_data = case when coalesce(p_clear_logo, false) then null
                     when p_logo is not null then p_logo else l.logo_data end,
    city = excluded.city, number_suffix = excluded.number_suffix,
    signer_name = excluded.signer_name, signer_title = excluded.signer_title,
    updated_by = v_user, updated_at = now();
end;
$$;

-- 6. Fungsi: STB -------------------------------------------------------------------------
create or replace function public.save_delivery_note(
  p_cooperative_id uuid, p_id uuid, p_header jsonb, p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_id    uuid := p_id;
  v_date  date;
  v_recv  text := nullif(btrim(coalesce(p_header->>'receiver_name', '')), '');
  v_paper text := coalesce(nullif(p_header->>'paper', ''), 'A4');
  v_copies int := coalesce(nullif(p_header->>'copies', '')::int, 2);
  v_rows  int := nullif(p_header->>'table_rows', '')::int;
  v_time  text := nullif(btrim(coalesce(p_header->>'note_time', '')), '');
  v_it    jsonb;
  v_n     int := 0;
  v_qty   numeric;
  v_name  text;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','warehouse']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_recv is null or char_length(v_recv) < 2 or char_length(v_recv) > 120
     or v_paper not in ('A4','F4','A5') or v_copies not in (1,2)
     or (v_rows is not null and v_rows not between 3 and 30)
     or (v_time is not null and v_time !~ '^[0-2][0-9]:[0-5][0-9]$') then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  begin
    v_date := (p_header->>'note_date')::date;
  exception when others then
    raise exception 'TANGGAL_TIDAK_VALID';
  end;
  if v_date is null or v_date > v_today + 1 or v_date < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;

  if v_id is null then
    insert into public.delivery_notes
      (cooperative_id, do_number, po_number, note_date, note_time, sender_name, sender_address,
       receiver_name, paper, copies, table_rows, created_by)
    values (p_cooperative_id, nullif(btrim(coalesce(p_header->>'do_number','')), ''),
            nullif(btrim(coalesce(p_header->>'po_number','')), ''), v_date, v_time,
            nullif(btrim(coalesce(p_header->>'sender_name','')), ''),
            nullif(btrim(coalesce(p_header->>'sender_address','')), ''),
            v_recv, v_paper, v_copies, v_rows, v_user)
    returning id into v_id;
  else
    update public.delivery_notes set
      do_number = nullif(btrim(coalesce(p_header->>'do_number','')), ''),
      po_number = nullif(btrim(coalesce(p_header->>'po_number','')), ''),
      note_date = v_date, note_time = v_time,
      sender_name = nullif(btrim(coalesce(p_header->>'sender_name','')), ''),
      sender_address = nullif(btrim(coalesce(p_header->>'sender_address','')), ''),
      receiver_name = v_recv, paper = v_paper, copies = v_copies, table_rows = v_rows,
      updated_at = now()
    where id = v_id and cooperative_id = p_cooperative_id and status = 'active';
    if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
    delete from public.delivery_note_items where note_id = v_id;
  end if;

  for v_it in select * from jsonb_array_elements(p_items) loop
    v_n := v_n + 1;
    v_name := nullif(btrim(coalesce(v_it->>'item_name', '')), '');
    begin
      v_qty := (v_it->>'qty')::numeric;
    exception when others then
      raise exception 'JUMLAH_TIDAK_VALID';
    end;
    if v_name is null or char_length(v_name) > 150 then raise exception 'DATA_TIDAK_VALID'; end if;
    if v_qty is null or v_qty <= 0 or v_qty > 1000000000 then raise exception 'JUMLAH_TIDAK_VALID'; end if;
    insert into public.delivery_note_items
      (note_id, cooperative_id, line_no, item_name, spec, qty, unit, condition, remarks)
    values (v_id, p_cooperative_id, v_n, v_name,
            nullif(btrim(coalesce(v_it->>'spec','')), ''), v_qty,
            nullif(btrim(coalesce(v_it->>'unit','')), ''),
            nullif(btrim(coalesce(v_it->>'condition','')), ''),
            nullif(btrim(coalesce(v_it->>'remarks','')), ''));
  end loop;
  return v_id;
end;
$$;

create or replace function public.void_delivery_note(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_coop uuid;
  v_status text;
begin
  select cooperative_id, status into v_coop, v_status from public.delivery_notes where id = p_id;
  if v_coop is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_coop, array['cooperative_admin','manager','warehouse']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_status = 'void' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  update public.delivery_notes
     set status = 'void', void_reason = btrim(p_reason), voided_at = now(), voided_by = v_user
   where id = p_id;
end;
$$;

-- 7. Fungsi: surat ------------------------------------------------------------------------
create or replace function public.save_letter(p_cooperative_id uuid, p_id uuid, p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_id     uuid := p_id;
  v_date   date;
  v_num    text := nullif(btrim(coalesce(p_data->>'letter_number', '')), '');
  v_subj   text := nullif(btrim(coalesce(p_data->>'subject', '')), '');
  v_to     text := nullif(btrim(coalesce(p_data->>'recipient', '')), '');
  v_body   text := nullif(btrim(coalesce(p_data->>'body', '')), '');
  v_seq    int;
  v_suffix text;
  v_roman  text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  v_status text;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_subj is null or char_length(v_subj) not between 3 and 200
     or v_to is null or char_length(v_to) not between 2 and 300
     or v_body is null or char_length(v_body) not between 3 and 20000
     or (v_num is not null and char_length(v_num) > 80) then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  begin
    v_date := (p_data->>'letter_date')::date;
  exception when others then
    raise exception 'TANGGAL_TIDAK_VALID';
  end;
  if v_date is null or v_date > v_today + 366 or v_date < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;

  if v_id is not null then
    select status into v_status from public.letters where id = v_id and cooperative_id = p_cooperative_id;
    if v_status is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
    if v_status <> 'draft' then raise exception 'SURAT_BUKAN_DRAF'; end if;
  end if;

  -- nomor otomatis bila dikosongkan: 001/KDKMP/XII/2026
  if v_num is null then
    perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':letter'));
    select coalesce(max(seq), 0) + 1 into v_seq from public.letters
     where cooperative_id = p_cooperative_id and seq_year = extract(year from v_date)::int;
    select coalesce(number_suffix, 'KDKMP') into v_suffix from public.letterheads where cooperative_id = p_cooperative_id;
    v_suffix := coalesce(v_suffix, 'KDKMP');
    v_num := lpad(v_seq::text, 3, '0') || '/' || v_suffix || '/' ||
             v_roman[extract(month from v_date)::int] || '/' || extract(year from v_date)::int;
  end if;

  if v_id is null then
    insert into public.letters
      (cooperative_id, seq, seq_year, letter_number, attachment, subject, recipient, place, letter_date,
       body, signer_name, signer_title, cc, created_by)
    values (p_cooperative_id, v_seq, case when v_seq is null then null else extract(year from v_date)::int end,
            v_num, nullif(btrim(coalesce(p_data->>'attachment','')), ''), v_subj, v_to,
            nullif(btrim(coalesce(p_data->>'place','')), ''), v_date, v_body,
            nullif(btrim(coalesce(p_data->>'signer_name','')), ''),
            nullif(btrim(coalesce(p_data->>'signer_title','')), ''),
            nullif(btrim(coalesce(p_data->>'cc','')), ''), v_user)
    returning id into v_id;
  else
    update public.letters set
      letter_number = v_num, attachment = nullif(btrim(coalesce(p_data->>'attachment','')), ''),
      subject = v_subj, recipient = v_to, place = nullif(btrim(coalesce(p_data->>'place','')), ''),
      letter_date = v_date, body = v_body,
      signer_name = nullif(btrim(coalesce(p_data->>'signer_name','')), ''),
      signer_title = nullif(btrim(coalesce(p_data->>'signer_title','')), ''),
      cc = nullif(btrim(coalesce(p_data->>'cc','')), ''), updated_at = now()
    where id = v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.set_letter_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_coop uuid;
begin
  select cooperative_id into v_coop from public.letters where id = p_id;
  if v_coop is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_coop, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_status not in ('draft','final','archived') then raise exception 'STATUS_TIDAK_VALID'; end if;
  update public.letters set status = p_status, updated_at = now() where id = p_id;
end;
$$;

-- 8. Hak eksekusi ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'save_letterhead(uuid,text,text,text,text,boolean,text,text,text,text)',
    'save_delivery_note(uuid,uuid,jsonb,jsonb)',
    'void_delivery_note(uuid,text)',
    'save_letter(uuid,uuid,jsonb)',
    'set_letter_status(uuid,text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- ===== PAKET D =====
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
