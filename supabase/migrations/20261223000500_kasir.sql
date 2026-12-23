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
