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
