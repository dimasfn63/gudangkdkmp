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
