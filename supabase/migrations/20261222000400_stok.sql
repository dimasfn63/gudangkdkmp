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
