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
