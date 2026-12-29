-- Jalankan setelah PEMBARUAN-PAKET-C.sql. Semua baris harus "true" (15 baris).
with t(n) as (values ('letterheads'),('letters'),('delivery_notes'),('delivery_note_items'))
select 'tabel ' || n as cek, to_regclass('public.' || n) is not null as ada from t
union all select 'RLS ' || n, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || n)), false) from t
union all
select 'fungsi ' || f, to_regprocedure('public.' || f) is not null
from unnest(array['save_letterhead(uuid,text,text,text,text,boolean,text,text,text,text)','save_delivery_note(uuid,uuid,jsonb,jsonb)',
  'void_delivery_note(uuid,text)','save_letter(uuid,uuid,jsonb)','set_letter_status(uuid,text)']) f
union all select 'anon tidak bisa menjalankan save_letter', not has_function_privilege('anon','public.save_letter(uuid,uuid,jsonb)','execute')
union all select 'tabel surat tidak bisa ditulis langsung', not has_table_privilege('authenticated','public.letters','insert');
