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
