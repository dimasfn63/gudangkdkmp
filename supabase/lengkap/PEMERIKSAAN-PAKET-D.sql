-- Jalankan setelah PEMBARUAN-PAKET-D.sql. Semua baris harus "true" (15 baris).
with t(n) as (values ('access_requests'),('invitations'))
select 'tabel ' || n as cek, to_regclass('public.' || n) is not null as ada from t
union all select 'RLS ' || n, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || n)), false) from t
union all
select 'fungsi ' || f, to_regprocedure('public.' || f) is not null
from unnest(array['submit_access_request(text,text,text,text,text,text,text,text,text)','approve_access_request(uuid,text,timestamptz,uuid)',
  'reject_access_request(uuid,text)','create_invitation(uuid,text,text,text,text,text,timestamptz)','revoke_invitation(uuid)',
  'get_invitation(text)','accept_invitation(text,uuid)']) f
union all select 'anon tidak bisa mengirim pengajuan langsung', not has_function_privilege('anon','public.submit_access_request(text,text,text,text,text,text,text,text,text)','execute')
union all select 'pengguna login tidak bisa menerima undangan langsung', not has_function_privilege('authenticated','public.accept_invitation(text,uuid)','execute')
union all select 'tabel pengajuan tidak bisa ditulis langsung', not has_table_privilege('authenticated','public.access_requests','insert')
union all select 'anon tidak bisa membaca undangan', not has_table_privilege('anon','public.invitations','select');
