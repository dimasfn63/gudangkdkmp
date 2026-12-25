-- PEMERIKSAAN.sql: tempel di Supabase SQL Editor, klik Run.
-- Kolom "ada" harus true semua. Yang false = SQL tahap itu belum dijalankan.
select 'tabel' as jenis, t as nama,
       to_regclass('public.' || t) is not null as ada
from unnest(array[
  'profiles','platform_admins','cooperatives','cooperative_memberships',
  'umkm','items','stock_movements','sales','sale_items',
  'cash_shifts','sale_returns','sale_return_items','suppliers','goods_receipts',
  'goods_receipt_items','stock_counts','stock_count_items'
]) as t
union all
select 'view', v, to_regclass('public.' || v) is not null
from unnest(array['items_stock']) as v
union all
select 'fungsi', f,
       exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname = f)
from unnest(array[
  'is_platform_admin','is_cooperative_member','has_cooperative_role',
  'create_sale','void_sale','list_staff','set_staff_status',
  'report_summary','report_daily','report_top_items','report_by_method',
  'open_shift','close_shift','shift_summary','create_return','create_receipt',
  'void_receipt','create_stock_count','platform_overview'
]) as f
union all
select 'rls aktif', c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('profiles','platform_admins','cooperatives','cooperative_memberships',
                    'umkm','items','stock_movements','sales','sale_items',
                    'cash_shifts','sale_returns','sale_return_items','suppliers','goods_receipts',
                    'goods_receipt_items','stock_counts','stock_count_items')
order by 1, 2;
