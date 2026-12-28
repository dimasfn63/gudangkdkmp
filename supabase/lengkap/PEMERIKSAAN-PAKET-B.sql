-- Jalankan setelah PEMBARUAN-PAKET-B.sql. Semua baris harus "true" (24 baris).
with t(n) as (values ('members'),('savings_transactions'),('loans'),('loan_installments'),('loan_payments'),('shu_runs'),('shu_member_shares'),('agrinas_remittances'))
select 'tabel ' || n as cek, to_regclass('public.' || n) is not null as ada from t
union all select 'RLS ' || n, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || n)), false) from t
union all select 'view member_savings', to_regclass('public.member_savings') is not null
union all select 'view loan_status', to_regclass('public.loan_status') is not null
union all
select 'fungsi ' || f, to_regprocedure('public.' || f) is not null
from unnest(array['create_member(uuid,text,text,text,date)','record_saving(uuid,uuid,text,text,numeric,date,text)',
  'create_loan(uuid,uuid,numeric,numeric,integer,date,text)','record_loan_payment(uuid,numeric,date,text)',
  'calculate_shu(uuid,integer,numeric,jsonb,text)','create_remittance(uuid,numeric,date,text,text,text)']) f;
