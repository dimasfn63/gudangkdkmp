-- =====================================================================
-- PAKET B: simpan pinjam dasar, SHU/RAT, setoran uang ke Agrinas
-- Jalankan SETELAH Paket A. Aman dijalankan sekali saja.
-- Semua tulisan lewat fungsi (SECURITY DEFINER); tabel hanya bisa dibaca
-- oleh manajer/admin koperasi. Simpan pinjam TIDAK memengaruhi laci kasir.
-- =====================================================================

-- 1. Anggota -----------------------------------------------------------
create table if not exists public.members (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_number  text not null,
  name           text not null check (char_length(btrim(name)) between 2 and 120),
  phone          text check (phone is null or char_length(phone) <= 20),
  address        text check (address is null or char_length(address) <= 200),
  joined_at      date not null,
  status         text not null default 'active' check (status in ('active','inactive')),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (cooperative_id, member_number)
);

-- 2. Simpanan ------------------------------------------------------------
create table if not exists public.savings_transactions (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_id      uuid not null references public.members (id) on delete restrict,
  kind           text not null check (kind in ('pokok','wajib','sukarela')),
  direction      text not null check (direction in ('setor','tarik')),
  amount         numeric(14,2) not null check (amount > 0),
  tx_date        date not null,
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200)
);
create index if not exists savings_member_idx on public.savings_transactions (member_id, tx_date);

-- 3. Pinjaman (jasa flat per bulan), jadwal angsuran, pembayaran -------------
create table if not exists public.loans (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_id      uuid not null references public.members (id) on delete restrict,
  loan_number    text not null,
  principal      numeric(14,2) not null check (principal > 0),
  rate_percent   numeric(5,2) not null check (rate_percent >= 0 and rate_percent <= 10),
  tenor_months   int not null check (tenor_months between 1 and 60),
  interest_total numeric(14,2) not null check (interest_total >= 0),
  total_payable  numeric(14,2) not null check (total_payable > 0),
  start_date     date not null,
  status         text not null default 'active' check (status in ('active','paid','void')),
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200),
  unique (cooperative_id, loan_number)
);
create index if not exists loans_member_idx on public.loans (member_id);

create table if not exists public.loan_installments (
  id             uuid primary key default gen_random_uuid(),
  loan_id        uuid not null references public.loans (id) on delete cascade,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  seq            int not null,
  due_date       date not null,
  amount_due     numeric(14,2) not null check (amount_due > 0),
  unique (loan_id, seq)
);

create table if not exists public.loan_payments (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  loan_id        uuid not null references public.loans (id) on delete restrict,
  amount         numeric(14,2) not null check (amount > 0),
  paid_at        date not null,
  note           text check (note is null or char_length(note) <= 200),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200)
);
create index if not exists loan_payments_loan_idx on public.loan_payments (loan_id, paid_at);

-- 4. SHU -------------------------------------------------------------------
create table if not exists public.shu_runs (
  id                 uuid primary key default gen_random_uuid(),
  cooperative_id     uuid not null references public.cooperatives (id) on delete cascade,
  fiscal_year        int not null check (fiscal_year between 2000 and 2100),
  total_shu          numeric(14,2) not null check (total_shu > 0),
  pct_cadangan       numeric(5,2) not null check (pct_cadangan >= 0),
  pct_jasa_simpanan  numeric(5,2) not null check (pct_jasa_simpanan >= 0),
  pct_jasa_usaha     numeric(5,2) not null check (pct_jasa_usaha >= 0),
  pct_pengurus       numeric(5,2) not null check (pct_pengurus >= 0),
  pct_pendidikan     numeric(5,2) not null check (pct_pendidikan >= 0),
  pct_sosial         numeric(5,2) not null check (pct_sosial >= 0),
  amt_cadangan       numeric(14,2) not null,
  amt_jasa_simpanan  numeric(14,2) not null,
  amt_jasa_usaha     numeric(14,2) not null,
  amt_pengurus       numeric(14,2) not null,
  amt_pendidikan     numeric(14,2) not null,
  amt_sosial         numeric(14,2) not null,
  savings_basis_total  numeric(14,2) not null default 0,
  interest_basis_total numeric(14,2) not null default 0,
  status             text not null default 'final' check (status in ('final','void')),
  note               text check (note is null or char_length(note) <= 200),
  created_by         uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  voided_at          timestamptz,
  voided_by          uuid references auth.users (id) on delete set null,
  void_reason        text check (void_reason is null or char_length(void_reason) <= 200)
);
create unique index if not exists shu_runs_final_unique
  on public.shu_runs (cooperative_id, fiscal_year) where status = 'final';

create table if not exists public.shu_member_shares (
  id             uuid primary key default gen_random_uuid(),
  run_id         uuid not null references public.shu_runs (id) on delete cascade,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  member_id      uuid not null references public.members (id) on delete restrict,
  savings_basis  numeric(14,2) not null default 0,
  interest_basis numeric(14,2) not null default 0,
  share_savings  numeric(14,2) not null default 0,
  share_usaha    numeric(14,2) not null default 0,
  share_total    numeric(14,2) not null default 0
);
create index if not exists shu_shares_run_idx on public.shu_member_shares (run_id);

-- 5. Setoran uang ke Agrinas -----------------------------------------------
create table if not exists public.agrinas_remittances (
  id                uuid primary key default gen_random_uuid(),
  cooperative_id    uuid not null references public.cooperatives (id) on delete cascade,
  remittance_number text not null,
  amount            numeric(14,2) not null check (amount > 0),
  remitted_at       date not null,
  method            text not null check (method in ('transfer','tunai')),
  reference         text check (reference is null or char_length(reference) <= 60),
  note              text check (note is null or char_length(note) <= 200),
  status            text not null default 'disetor' check (status in ('disetor','dikonfirmasi','dibatalkan')),
  status_note       text check (status_note is null or char_length(status_note) <= 200),
  status_changed_at timestamptz,
  status_changed_by uuid references auth.users (id) on delete set null,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  unique (cooperative_id, remittance_number)
);
create index if not exists remittances_coop_idx on public.agrinas_remittances (cooperative_id, remitted_at desc);

-- 6. RLS: hanya manajer/admin koperasi (dan Super Admin) yang boleh membaca -------
do $$
declare t text;
begin
  foreach t in array array['members','savings_transactions','loans','loan_installments','loan_payments',
                           'shu_runs','shu_member_shares','agrinas_remittances']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_select" on public.%I', t, t);
    execute format($p$create policy "%s_select" on public.%I for select to authenticated
      using (public.is_platform_admin()
             or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager']))$p$, t, t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- 7. Tampilan (view) ringkas -----------------------------------------------------
create or replace view public.member_savings
with (security_invoker = true) as
select
  m.id as member_id,
  m.cooperative_id,
  coalesce(sum(case when s.kind = 'pokok'    then case s.direction when 'setor' then s.amount else -s.amount end end), 0) as pokok,
  coalesce(sum(case when s.kind = 'wajib'    then case s.direction when 'setor' then s.amount else -s.amount end end), 0) as wajib,
  coalesce(sum(case when s.kind = 'sukarela' then case s.direction when 'setor' then s.amount else -s.amount end end), 0) as sukarela,
  coalesce(sum(case s.direction when 'setor' then s.amount else -s.amount end), 0) as total
from public.members m
left join public.savings_transactions s on s.member_id = m.id and s.voided_at is null
group by m.id;
grant select on public.member_savings to authenticated;
grant all on public.member_savings to service_role;

create or replace view public.loan_status
with (security_invoker = true) as
select
  l.id, l.cooperative_id, l.member_id, l.loan_number, l.principal, l.rate_percent, l.tenor_months,
  l.interest_total, l.total_payable, l.start_date, l.status, l.note, l.created_at,
  m.name as member_name, m.member_number,
  coalesce(p.paid, 0) as paid_total,
  l.total_payable - coalesce(p.paid, 0) as outstanding,
  case when l.status = 'active'
       then greatest(0, coalesce(d.due, 0) - coalesce(p.paid, 0))
       else 0 end as overdue_amount
from public.loans l
join public.members m on m.id = l.member_id
left join (select loan_id, sum(amount) as paid from public.loan_payments
           where voided_at is null group by loan_id) p on p.loan_id = l.id
left join (select loan_id, sum(amount_due) as due from public.loan_installments
           where due_date <= (now() at time zone 'Asia/Jakarta')::date group by loan_id) d on d.loan_id = l.id;
grant select on public.loan_status to authenticated;
grant all on public.loan_status to service_role;

-- 8. Fungsi: anggota ---------------------------------------------------------------
create or replace function public.create_member(
  p_cooperative_id uuid, p_name text, p_phone text, p_address text, p_joined_at date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_n     int;
  v_id    uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_name is null or char_length(btrim(p_name)) < 2 or char_length(p_name) > 120 then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  if p_joined_at is null or p_joined_at > v_today or p_joined_at < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':member'));
  select count(*) + 1 into v_n from public.members where cooperative_id = p_cooperative_id;

  insert into public.members (cooperative_id, member_number, name, phone, address, joined_at, created_by)
  values (p_cooperative_id, 'A-' || lpad(v_n::text, 4, '0'), btrim(p_name),
          nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_address, '')), ''),
          p_joined_at, v_user)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.update_member(
  p_member_id uuid, p_name text, p_phone text, p_address text, p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_m    record;
begin
  select id, cooperative_id into v_m from public.members where id = p_member_id for update;
  if not found then raise exception 'ANGGOTA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_m.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_name is null or char_length(btrim(p_name)) < 2 or char_length(p_name) > 120
     or p_status not in ('active','inactive') then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  if p_status = 'inactive' and exists (
       select 1 from public.loans where member_id = p_member_id and status = 'active') then
    raise exception 'MASIH_ADA_PINJAMAN';
  end if;

  update public.members
     set name = btrim(p_name),
         phone = nullif(btrim(coalesce(p_phone, '')), ''),
         address = nullif(btrim(coalesce(p_address, '')), ''),
         status = p_status, updated_at = now()
   where id = p_member_id;
end;
$$;

-- 9. Fungsi: simpanan ------------------------------------------------------------------
create or replace function public._saldo_simpanan(p_member_id uuid, p_kind text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(case direction when 'setor' then amount else -amount end), 0)
  from public.savings_transactions
  where member_id = p_member_id and kind = p_kind and voided_at is null;
$$;
revoke execute on function public._saldo_simpanan(uuid, text) from public, anon, authenticated;

create or replace function public.record_saving(
  p_cooperative_id uuid, p_member_id uuid, p_kind text, p_direction text,
  p_amount numeric, p_tx_date date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_m      record;
  v_amount numeric;
  v_id     uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  select id, status into v_m from public.members
   where id = p_member_id and cooperative_id = p_cooperative_id for update;
  if not found then raise exception 'ANGGOTA_TIDAK_DITEMUKAN'; end if;
  if v_m.status <> 'active' then raise exception 'ANGGOTA_NONAKTIF'; end if;

  if p_kind not in ('pokok','wajib','sukarela') or p_direction not in ('setor','tarik') then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  if p_direction = 'tarik' and p_kind <> 'sukarela' then raise exception 'TARIK_HANYA_SUKARELA'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_amount := round(p_amount, 0);
  if v_amount <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_tx_date is null or p_tx_date > v_today or p_tx_date < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  if p_direction = 'tarik' and v_amount > public._saldo_simpanan(p_member_id, p_kind) then
    raise exception 'SALDO_TIDAK_CUKUP';
  end if;

  insert into public.savings_transactions (cooperative_id, member_id, kind, direction, amount, tx_date, note, created_by)
  values (p_cooperative_id, p_member_id, p_kind, p_direction, v_amount, p_tx_date,
          nullif(btrim(coalesce(p_note, '')), ''), v_user)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.void_saving(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_s    record;
begin
  select id, cooperative_id, member_id, kind, direction, amount, voided_at into v_s
  from public.savings_transactions where id = p_id;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_s.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  perform 1 from public.members where id = v_s.member_id for update;

  select voided_at into v_s.voided_at from public.savings_transactions where id = p_id for update;
  if v_s.voided_at is not null then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  -- Membatalkan setoran sukarela tidak boleh membuat saldo minus.
  if v_s.direction = 'setor' and v_s.kind = 'sukarela'
     and public._saldo_simpanan(v_s.member_id, 'sukarela') - v_s.amount < 0 then
    raise exception 'SALDO_TIDAK_CUKUP';
  end if;

  update public.savings_transactions
     set voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_id;
end;
$$;

-- 10. Fungsi: pinjaman ----------------------------------------------------------------------
create or replace function public.create_loan(
  p_cooperative_id uuid, p_member_id uuid, p_principal numeric, p_rate_percent numeric,
  p_tenor_months int, p_start_date date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
  v_m        record;
  v_principal numeric;
  v_interest numeric;
  v_total    numeric;
  v_base     numeric;
  v_n        int;
  v_id       uuid;
  i          int;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  select id, status into v_m from public.members
   where id = p_member_id and cooperative_id = p_cooperative_id for update;
  if not found then raise exception 'ANGGOTA_TIDAK_DITEMUKAN'; end if;
  if v_m.status <> 'active' then raise exception 'ANGGOTA_NONAKTIF'; end if;

  if p_principal is null or p_principal <= 0 or p_principal > 1000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_rate_percent is null or p_rate_percent < 0 or p_rate_percent > 10 then raise exception 'JASA_TIDAK_VALID'; end if;
  if p_tenor_months is null or p_tenor_months < 1 or p_tenor_months > 60 then raise exception 'TENOR_TIDAK_VALID'; end if;
  if p_start_date is null or p_start_date < v_today - 365 or p_start_date > v_today + 365 then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  v_principal := round(p_principal, 0);
  if v_principal <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_interest := round(v_principal * p_rate_percent / 100 * p_tenor_months, 0);
  v_total := v_principal + v_interest;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':loan'));
  select count(*) + 1 into v_n from public.loans where cooperative_id = p_cooperative_id;

  insert into public.loans (cooperative_id, member_id, loan_number, principal, rate_percent, tenor_months,
                            interest_total, total_payable, start_date, note, created_by)
  values (p_cooperative_id, p_member_id, 'P-' || lpad(v_n::text, 4, '0'), v_principal, p_rate_percent,
          p_tenor_months, v_interest, v_total, p_start_date,
          nullif(btrim(coalesce(p_note, '')), ''), v_user)
  returning id into v_id;

  v_base := floor(v_total / p_tenor_months);
  for i in 1 .. p_tenor_months loop
    insert into public.loan_installments (loan_id, cooperative_id, seq, due_date, amount_due)
    values (v_id, p_cooperative_id, i, (p_start_date + (i || ' month')::interval)::date,
            case when i = p_tenor_months then v_total - v_base * (p_tenor_months - 1) else v_base end);
  end loop;
  return v_id;
end;
$$;

create or replace function public.record_loan_payment(
  p_loan_id uuid, p_amount numeric, p_paid_at date, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_l      record;
  v_amount numeric;
  v_paid   numeric;
  v_id     uuid;
begin
  select id, cooperative_id, total_payable, start_date, status into v_l
  from public.loans where id = p_loan_id for update;
  if not found then raise exception 'PINJAMAN_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_l.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_l.status <> 'active' then raise exception 'PINJAMAN_TIDAK_AKTIF'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_amount := round(p_amount, 0);
  if v_amount <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_paid_at is null or p_paid_at > v_today or p_paid_at < v_l.start_date then raise exception 'TANGGAL_TIDAK_VALID'; end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  select coalesce(sum(amount), 0) into v_paid from public.loan_payments
   where loan_id = p_loan_id and voided_at is null;
  if v_amount > v_l.total_payable - v_paid then raise exception 'MELEBIHI_SISA_PINJAMAN'; end if;

  insert into public.loan_payments (cooperative_id, loan_id, amount, paid_at, note, created_by)
  values (v_l.cooperative_id, p_loan_id, v_amount, p_paid_at, nullif(btrim(coalesce(p_note, '')), ''), v_user)
  returning id into v_id;

  if v_paid + v_amount >= v_l.total_payable then
    update public.loans set status = 'paid' where id = p_loan_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.void_loan_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_p    record;
begin
  select id, cooperative_id, loan_id into v_p from public.loan_payments where id = p_payment_id;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_p.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  perform 1 from public.loans where id = v_p.loan_id for update;
  if exists (select 1 from public.loan_payments where id = p_payment_id and voided_at is not null) then
    raise exception 'SUDAH_DIBATALKAN';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;

  update public.loan_payments
     set voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_payment_id;
  update public.loans set status = 'active' where id = v_p.loan_id and status = 'paid';
end;
$$;

create or replace function public.void_loan(p_loan_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_l    record;
begin
  select id, cooperative_id, status into v_l from public.loans where id = p_loan_id for update;
  if not found then raise exception 'PINJAMAN_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_l.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_l.status = 'void' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  if exists (select 1 from public.loan_payments where loan_id = p_loan_id and voided_at is null) then
    raise exception 'ADA_ANGSURAN';
  end if;

  update public.loans
     set status = 'void', voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_loan_id;
end;
$$;

-- 11. Fungsi: SHU --------------------------------------------------------------------------------
-- Dasar jasa simpanan = saldo simpanan (semua jenis) per 31 Desember tahun buku.
-- Dasar jasa usaha    = bagian jasa (bunga) dari angsuran yang dibayar selama tahun buku.
create or replace function public.calculate_shu(
  p_cooperative_id uuid, p_year int, p_total_shu numeric, p_pct jsonb, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_total  numeric;
  v_pc numeric; v_ps numeric; v_pu numeric; v_pp numeric; v_pd numeric; v_pso numeric;
  v_ac numeric; v_as numeric; v_au numeric; v_ap numeric; v_ad numeric; v_aso numeric;
  v_end    date;
  v_sb     numeric;
  v_ib     numeric;
  v_id     uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_year is null or p_year < 2000 or p_year > extract(year from v_today)::int then
    raise exception 'TAHUN_TIDAK_VALID';
  end if;
  if p_total_shu is null or p_total_shu <= 0 or p_total_shu > 100000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_total := round(p_total_shu, 0);
  if v_total <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  v_pc  := coalesce((p_pct ->> 'cadangan')::numeric, 0);
  v_ps  := coalesce((p_pct ->> 'jasa_simpanan')::numeric, 0);
  v_pu  := coalesce((p_pct ->> 'jasa_usaha')::numeric, 0);
  v_pp  := coalesce((p_pct ->> 'pengurus')::numeric, 0);
  v_pd  := coalesce((p_pct ->> 'pendidikan')::numeric, 0);
  v_pso := coalesce((p_pct ->> 'sosial')::numeric, 0);
  if least(v_pc, v_ps, v_pu, v_pp, v_pd, v_pso) < 0
     or abs(v_pc + v_ps + v_pu + v_pp + v_pd + v_pso - 100) > 0.005 then
    raise exception 'PERSENTASE_TIDAK_100';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':shu'));
  if exists (select 1 from public.shu_runs
             where cooperative_id = p_cooperative_id and fiscal_year = p_year and status = 'final') then
    raise exception 'SHU_SUDAH_ADA';
  end if;

  v_as  := floor(v_total * v_ps  / 100);
  v_au  := floor(v_total * v_pu  / 100);
  v_ap  := floor(v_total * v_pp  / 100);
  v_ad  := floor(v_total * v_pd  / 100);
  v_aso := floor(v_total * v_pso / 100);
  v_ac  := v_total - v_as - v_au - v_ap - v_ad - v_aso;   -- sisa pembulatan masuk cadangan

  v_end := make_date(p_year, 12, 31);

  with b as (
    select m.id as member_id,
           coalesce((select sum(case s.direction when 'setor' then s.amount else -s.amount end)
                     from public.savings_transactions s
                     where s.member_id = m.id and s.voided_at is null and s.tx_date <= v_end), 0) as sb,
           coalesce((select sum(pay.amount * l.interest_total / l.total_payable)
                     from public.loan_payments pay
                     join public.loans l on l.id = pay.loan_id and l.status <> 'void'
                     where l.member_id = m.id and pay.voided_at is null
                       and pay.paid_at between make_date(p_year, 1, 1) and v_end), 0) as ib
    from public.members m
    where m.cooperative_id = p_cooperative_id
  )
  select coalesce(sum(greatest(sb, 0)), 0), coalesce(sum(ib), 0) into v_sb, v_ib from b;

  insert into public.shu_runs (
    cooperative_id, fiscal_year, total_shu,
    pct_cadangan, pct_jasa_simpanan, pct_jasa_usaha, pct_pengurus, pct_pendidikan, pct_sosial,
    amt_cadangan, amt_jasa_simpanan, amt_jasa_usaha, amt_pengurus, amt_pendidikan, amt_sosial,
    savings_basis_total, interest_basis_total, note, created_by
  ) values (
    p_cooperative_id, p_year, v_total, v_pc, v_ps, v_pu, v_pp, v_pd, v_pso,
    v_ac, v_as, v_au, v_ap, v_ad, v_aso, round(v_sb, 2), round(v_ib, 2),
    nullif(btrim(coalesce(p_note, '')), ''), v_user
  ) returning id into v_id;

  with b as (
    select m.id as member_id,
           coalesce((select sum(case s.direction when 'setor' then s.amount else -s.amount end)
                     from public.savings_transactions s
                     where s.member_id = m.id and s.voided_at is null and s.tx_date <= v_end), 0) as sb,
           coalesce((select sum(pay.amount * l.interest_total / l.total_payable)
                     from public.loan_payments pay
                     join public.loans l on l.id = pay.loan_id and l.status <> 'void'
                     where l.member_id = m.id and pay.voided_at is null
                       and pay.paid_at between make_date(p_year, 1, 1) and v_end), 0) as ib
    from public.members m
    where m.cooperative_id = p_cooperative_id
  )
  insert into public.shu_member_shares (
    run_id, cooperative_id, member_id, savings_basis, interest_basis, share_savings, share_usaha, share_total
  )
  select v_id, p_cooperative_id, b.member_id,
         round(greatest(b.sb, 0), 2), round(b.ib, 2),
         case when v_sb > 0 then floor(v_as * greatest(b.sb, 0) / v_sb) else 0 end,
         case when v_ib > 0 then floor(v_au * b.ib / v_ib) else 0 end,
         (case when v_sb > 0 then floor(v_as * greatest(b.sb, 0) / v_sb) else 0 end)
         + (case when v_ib > 0 then floor(v_au * b.ib / v_ib) else 0 end)
  from b
  where greatest(b.sb, 0) > 0 or b.ib > 0;

  return v_id;
end;
$$;

create or replace function public.void_shu_run(p_run_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_r    record;
begin
  select id, cooperative_id, status into v_r from public.shu_runs where id = p_run_id for update;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_r.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_r.status = 'void' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  update public.shu_runs
     set status = 'void', voided_at = now(), voided_by = v_user, void_reason = btrim(p_reason)
   where id = p_run_id;
end;
$$;

-- 12. Fungsi: setoran uang ke Agrinas ------------------------------------------------------------
create or replace function public.create_remittance(
  p_cooperative_id uuid, p_amount numeric, p_remitted_at date, p_method text, p_reference text, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_amount numeric;
  v_n      int;
  v_id     uuid;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000000000 then raise exception 'UANG_TIDAK_VALID'; end if;
  v_amount := round(p_amount, 0);
  if v_amount <= 0 then raise exception 'UANG_TIDAK_VALID'; end if;
  if p_remitted_at is null or p_remitted_at > v_today or p_remitted_at < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_method not in ('transfer','tunai') then raise exception 'DATA_TIDAK_VALID'; end if;
  if (p_reference is not null and char_length(p_reference) > 60)
     or (p_note is not null and char_length(p_note) > 200) then
    raise exception 'DATA_TIDAK_VALID';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':setoran'));
  select count(*) + 1 into v_n from public.agrinas_remittances where cooperative_id = p_cooperative_id;

  insert into public.agrinas_remittances (
    cooperative_id, remittance_number, amount, remitted_at, method, reference, note, created_by
  ) values (
    p_cooperative_id, 'SA-' || lpad(v_n::text, 4, '0'), v_amount, p_remitted_at, p_method,
    nullif(btrim(coalesce(p_reference, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), v_user
  ) returning id into v_id;
  return v_id;
end;
$$;

-- disetor -> dikonfirmasi | dibatalkan. Status akhir tidak bisa diubah lagi.
create or replace function public.set_remittance_status(p_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_r    record;
begin
  select id, cooperative_id, status into v_r from public.agrinas_remittances where id = p_id for update;
  if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_r.cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_r.status <> 'disetor' or p_status not in ('dikonfirmasi','dibatalkan') then
    raise exception 'STATUS_TIDAK_VALID';
  end if;
  if p_status = 'dibatalkan' and (p_note is null or char_length(btrim(p_note)) < 3) then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  if p_note is not null and char_length(p_note) > 200 then raise exception 'DATA_TIDAK_VALID'; end if;

  update public.agrinas_remittances
     set status = p_status, status_note = nullif(btrim(coalesce(p_note, '')), ''),
         status_changed_at = now(), status_changed_by = v_user
   where id = p_id;
end;
$$;

-- 13. Hak eksekusi ------------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'create_member(uuid,text,text,text,date)',
    'update_member(uuid,text,text,text,text)',
    'record_saving(uuid,uuid,text,text,numeric,date,text)',
    'void_saving(uuid,text)',
    'create_loan(uuid,uuid,numeric,numeric,integer,date,text)',
    'record_loan_payment(uuid,numeric,date,text)',
    'void_loan_payment(uuid,text)',
    'void_loan(uuid,text)',
    'calculate_shu(uuid,integer,numeric,jsonb,text)',
    'void_shu_run(uuid,text)',
    'create_remittance(uuid,numeric,date,text,text,text)',
    'set_remittance_status(uuid,text,text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
