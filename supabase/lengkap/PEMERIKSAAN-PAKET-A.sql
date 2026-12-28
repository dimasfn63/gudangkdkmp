-- Jalankan setelah PEMBARUAN-PAKET-A.sql. Semua baris harus "true" (8 baris).
select 'tabel cash_movements' as cek, to_regclass('public.cash_movements') is not null as ada
union all select 'kolom items.expiry_date', exists (select 1 from information_schema.columns where table_schema='public' and table_name='items' and column_name='expiry_date')
union all select 'kolom items_stock.expiry_date', exists (select 1 from information_schema.columns where table_schema='public' and table_name='items_stock' and column_name='expiry_date')
union all select 'kolom sale_returns.voided_at', exists (select 1 from information_schema.columns where table_schema='public' and table_name='sale_returns' and column_name='voided_at')
union all select 'fungsi add_cash_movement', to_regprocedure('public.add_cash_movement(uuid,text,numeric,text)') is not null
union all select 'fungsi void_return', to_regprocedure('public.void_return(uuid,text)') is not null
union all select 'RLS cash_movements', (select relrowsecurity from pg_class where oid='public.cash_movements'::regclass)
union all select 'shift_summary punya cash_in', exists (select 1 from pg_proc p where p.proname='shift_summary' and pg_get_function_result(p.oid) like '%cash_in%');
