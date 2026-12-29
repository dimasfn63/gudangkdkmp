-- =====================================================================
-- PAKET C: Surat Terima Barang (STB) dan Generator Surat
-- Jalankan SETELAH Paket B. Aman dijalankan sekali saja.
-- Semua tulisan lewat fungsi (SECURITY DEFINER); tabel hanya bisa dibaca.
-- STB tidak mengubah stok (stok tetap lewat menu Penerimaan barang).
-- =====================================================================

-- 1. Kop surat (satu baris per koperasi) ----------------------------------
create table if not exists public.letterheads (
  cooperative_id uuid primary key references public.cooperatives (id) on delete cascade,
  org_name       text not null check (char_length(btrim(org_name)) between 2 and 120),
  address        text check (address is null or char_length(address) <= 300),
  contact        text check (contact is null or char_length(contact) <= 200),
  logo_data      text check (logo_data is null
                             or (logo_data like 'data:image/%' and char_length(logo_data) <= 400000)),
  city           text check (city is null or char_length(city) <= 60),
  number_suffix  text not null default 'KDKMP' check (number_suffix ~ '^[A-Za-z0-9._-]{1,30}$'),
  signer_name    text check (signer_name is null or char_length(signer_name) <= 100),
  signer_title   text check (signer_title is null or char_length(signer_title) <= 100),
  updated_by     uuid references auth.users (id) on delete set null,
  updated_at     timestamptz not null default now()
);

-- 2. Surat Terima Barang ----------------------------------------------------
create table if not exists public.delivery_notes (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  do_number      text check (do_number is null or char_length(do_number) <= 60),
  po_number      text check (po_number is null or char_length(po_number) <= 60),
  note_date      date not null,
  note_time      text check (note_time is null or note_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  sender_name    text check (sender_name is null or char_length(sender_name) <= 120),
  sender_address text check (sender_address is null or char_length(sender_address) <= 200),
  receiver_name  text not null check (char_length(btrim(receiver_name)) between 2 and 120),
  paper          text not null default 'A4' check (paper in ('A4','F4','A5')),
  copies         int  not null default 2 check (copies in (1,2)),
  table_rows     int  check (table_rows is null or table_rows between 3 and 30),
  status         text not null default 'active' check (status in ('active','void')),
  void_reason    text check (void_reason is null or char_length(void_reason) <= 200),
  voided_at      timestamptz,
  voided_by      uuid references auth.users (id) on delete set null,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists delivery_notes_coop_idx on public.delivery_notes (cooperative_id, note_date desc);

create table if not exists public.delivery_note_items (
  id             uuid primary key default gen_random_uuid(),
  note_id        uuid not null references public.delivery_notes (id) on delete cascade,
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  line_no        int  not null,
  item_name      text not null check (char_length(btrim(item_name)) between 1 and 150),
  spec           text check (spec is null or char_length(spec) <= 150),
  qty            numeric(14,3) not null check (qty > 0),
  unit           text check (unit is null or char_length(unit) <= 30),
  condition      text check (condition is null or char_length(condition) <= 40),
  remarks        text check (remarks is null or char_length(remarks) <= 200),
  unique (note_id, line_no)
);

-- 3. Surat (tulis bebas) ----------------------------------------------------
create table if not exists public.letters (
  id             uuid primary key default gen_random_uuid(),
  cooperative_id uuid not null references public.cooperatives (id) on delete cascade,
  seq            int,
  seq_year       int,
  letter_number  text not null check (char_length(btrim(letter_number)) between 1 and 80),
  attachment     text check (attachment is null or char_length(attachment) <= 60),
  subject        text not null check (char_length(btrim(subject)) between 3 and 200),
  recipient      text not null check (char_length(btrim(recipient)) between 2 and 300),
  place          text check (place is null or char_length(place) <= 60),
  letter_date    date not null,
  body           text not null check (char_length(btrim(body)) between 3 and 20000),
  signer_name    text check (signer_name is null or char_length(signer_name) <= 100),
  signer_title   text check (signer_title is null or char_length(signer_title) <= 100),
  cc             text check (cc is null or char_length(cc) <= 300),
  status         text not null default 'draft' check (status in ('draft','final','archived')),
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists letters_seq_uq on public.letters (cooperative_id, seq_year, seq) where seq is not null;
create index if not exists letters_coop_idx on public.letters (cooperative_id, letter_date desc);

-- 4. RLS: hanya baca -------------------------------------------------------------
alter table public.letterheads enable row level security;
alter table public.letters enable row level security;
alter table public.delivery_notes enable row level security;
alter table public.delivery_note_items enable row level security;

drop policy if exists letterheads_select on public.letterheads;
create policy letterheads_select on public.letterheads for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']));

drop policy if exists letters_select on public.letters;
create policy letters_select on public.letters for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager']));

drop policy if exists delivery_notes_select on public.delivery_notes;
create policy delivery_notes_select on public.delivery_notes for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']));

drop policy if exists delivery_note_items_select on public.delivery_note_items;
create policy delivery_note_items_select on public.delivery_note_items for select to authenticated
  using (public.is_platform_admin()
         or public.has_cooperative_role(cooperative_id, array['cooperative_admin','manager','warehouse']));

grant select on public.letterheads, public.letters, public.delivery_notes, public.delivery_note_items to authenticated;
grant all on public.letterheads, public.letters, public.delivery_notes, public.delivery_note_items to service_role;

-- 5. Fungsi: kop surat --------------------------------------------------------------
create or replace function public.save_letterhead(
  p_cooperative_id uuid, p_org_name text, p_address text, p_contact text,
  p_logo text, p_clear_logo boolean, p_city text, p_suffix text,
  p_signer_name text, p_signer_title text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_suffix text := coalesce(nullif(btrim(coalesce(p_suffix, '')), ''), 'KDKMP');
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_org_name is null or char_length(btrim(p_org_name)) < 2 or char_length(p_org_name) > 120
     or v_suffix !~ '^[A-Za-z0-9._-]{1,30}$'
     or (p_logo is not null and (p_logo not like 'data:image/%' or char_length(p_logo) > 400000)) then
    raise exception 'DATA_TIDAK_VALID';
  end if;

  insert into public.letterheads as l
    (cooperative_id, org_name, address, contact, logo_data, city, number_suffix, signer_name, signer_title, updated_by)
  values (p_cooperative_id, btrim(p_org_name),
          nullif(btrim(coalesce(p_address, '')), ''), nullif(btrim(coalesce(p_contact, '')), ''),
          case when coalesce(p_clear_logo, false) then null else p_logo end,
          nullif(btrim(coalesce(p_city, '')), ''), v_suffix,
          nullif(btrim(coalesce(p_signer_name, '')), ''), nullif(btrim(coalesce(p_signer_title, '')), ''), v_user)
  on conflict (cooperative_id) do update set
    org_name = excluded.org_name, address = excluded.address, contact = excluded.contact,
    logo_data = case when coalesce(p_clear_logo, false) then null
                     when p_logo is not null then p_logo else l.logo_data end,
    city = excluded.city, number_suffix = excluded.number_suffix,
    signer_name = excluded.signer_name, signer_title = excluded.signer_title,
    updated_by = v_user, updated_at = now();
end;
$$;

-- 6. Fungsi: STB -------------------------------------------------------------------------
create or replace function public.save_delivery_note(
  p_cooperative_id uuid, p_id uuid, p_header jsonb, p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_id    uuid := p_id;
  v_date  date;
  v_recv  text := nullif(btrim(coalesce(p_header->>'receiver_name', '')), '');
  v_paper text := coalesce(nullif(p_header->>'paper', ''), 'A4');
  v_copies int := coalesce(nullif(p_header->>'copies', '')::int, 2);
  v_rows  int := nullif(p_header->>'table_rows', '')::int;
  v_time  text := nullif(btrim(coalesce(p_header->>'note_time', '')), '');
  v_it    jsonb;
  v_n     int := 0;
  v_qty   numeric;
  v_name  text;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager','warehouse']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_recv is null or char_length(v_recv) < 2 or char_length(v_recv) > 120
     or v_paper not in ('A4','F4','A5') or v_copies not in (1,2)
     or (v_rows is not null and v_rows not between 3 and 30)
     or (v_time is not null and v_time !~ '^[0-2][0-9]:[0-5][0-9]$') then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  begin
    v_date := (p_header->>'note_date')::date;
  exception when others then
    raise exception 'TANGGAL_TIDAK_VALID';
  end;
  if v_date is null or v_date > v_today + 1 or v_date < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'KERANJANG_TIDAK_VALID';
  end if;

  if v_id is null then
    insert into public.delivery_notes
      (cooperative_id, do_number, po_number, note_date, note_time, sender_name, sender_address,
       receiver_name, paper, copies, table_rows, created_by)
    values (p_cooperative_id, nullif(btrim(coalesce(p_header->>'do_number','')), ''),
            nullif(btrim(coalesce(p_header->>'po_number','')), ''), v_date, v_time,
            nullif(btrim(coalesce(p_header->>'sender_name','')), ''),
            nullif(btrim(coalesce(p_header->>'sender_address','')), ''),
            v_recv, v_paper, v_copies, v_rows, v_user)
    returning id into v_id;
  else
    update public.delivery_notes set
      do_number = nullif(btrim(coalesce(p_header->>'do_number','')), ''),
      po_number = nullif(btrim(coalesce(p_header->>'po_number','')), ''),
      note_date = v_date, note_time = v_time,
      sender_name = nullif(btrim(coalesce(p_header->>'sender_name','')), ''),
      sender_address = nullif(btrim(coalesce(p_header->>'sender_address','')), ''),
      receiver_name = v_recv, paper = v_paper, copies = v_copies, table_rows = v_rows,
      updated_at = now()
    where id = v_id and cooperative_id = p_cooperative_id and status = 'active';
    if not found then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
    delete from public.delivery_note_items where note_id = v_id;
  end if;

  for v_it in select * from jsonb_array_elements(p_items) loop
    v_n := v_n + 1;
    v_name := nullif(btrim(coalesce(v_it->>'item_name', '')), '');
    begin
      v_qty := (v_it->>'qty')::numeric;
    exception when others then
      raise exception 'JUMLAH_TIDAK_VALID';
    end;
    if v_name is null or char_length(v_name) > 150 then raise exception 'DATA_TIDAK_VALID'; end if;
    if v_qty is null or v_qty <= 0 or v_qty > 1000000000 then raise exception 'JUMLAH_TIDAK_VALID'; end if;
    insert into public.delivery_note_items
      (note_id, cooperative_id, line_no, item_name, spec, qty, unit, condition, remarks)
    values (v_id, p_cooperative_id, v_n, v_name,
            nullif(btrim(coalesce(v_it->>'spec','')), ''), v_qty,
            nullif(btrim(coalesce(v_it->>'unit','')), ''),
            nullif(btrim(coalesce(v_it->>'condition','')), ''),
            nullif(btrim(coalesce(v_it->>'remarks','')), ''));
  end loop;
  return v_id;
end;
$$;

create or replace function public.void_delivery_note(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_coop uuid;
  v_status text;
begin
  select cooperative_id, status into v_coop, v_status from public.delivery_notes where id = p_id;
  if v_coop is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_coop, array['cooperative_admin','manager','warehouse']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_status = 'void' then raise exception 'SUDAH_DIBATALKAN'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'ALASAN_TIDAK_VALID';
  end if;
  update public.delivery_notes
     set status = 'void', void_reason = btrim(p_reason), voided_at = now(), voided_by = v_user
   where id = p_id;
end;
$$;

-- 7. Fungsi: surat ------------------------------------------------------------------------
create or replace function public.save_letter(p_cooperative_id uuid, p_id uuid, p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_id     uuid := p_id;
  v_date   date;
  v_num    text := nullif(btrim(coalesce(p_data->>'letter_number', '')), '');
  v_subj   text := nullif(btrim(coalesce(p_data->>'subject', '')), '');
  v_to     text := nullif(btrim(coalesce(p_data->>'recipient', '')), '');
  v_body   text := nullif(btrim(coalesce(p_data->>'body', '')), '');
  v_seq    int;
  v_suffix text;
  v_roman  text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  v_status text;
begin
  if v_user is null or not public.has_cooperative_role(p_cooperative_id, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if v_subj is null or char_length(v_subj) not between 3 and 200
     or v_to is null or char_length(v_to) not between 2 and 300
     or v_body is null or char_length(v_body) not between 3 and 20000
     or (v_num is not null and char_length(v_num) > 80) then
    raise exception 'DATA_TIDAK_VALID';
  end if;
  begin
    v_date := (p_data->>'letter_date')::date;
  exception when others then
    raise exception 'TANGGAL_TIDAK_VALID';
  end;
  if v_date is null or v_date > v_today + 366 or v_date < date '2000-01-01' then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;

  if v_id is not null then
    select status into v_status from public.letters where id = v_id and cooperative_id = p_cooperative_id;
    if v_status is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
    if v_status <> 'draft' then raise exception 'SURAT_BUKAN_DRAF'; end if;
  end if;

  -- nomor otomatis bila dikosongkan: 001/KDKMP/XII/2026
  if v_num is null then
    perform pg_advisory_xact_lock(hashtext(p_cooperative_id::text || ':letter'));
    select coalesce(max(seq), 0) + 1 into v_seq from public.letters
     where cooperative_id = p_cooperative_id and seq_year = extract(year from v_date)::int;
    select coalesce(number_suffix, 'KDKMP') into v_suffix from public.letterheads where cooperative_id = p_cooperative_id;
    v_suffix := coalesce(v_suffix, 'KDKMP');
    v_num := lpad(v_seq::text, 3, '0') || '/' || v_suffix || '/' ||
             v_roman[extract(month from v_date)::int] || '/' || extract(year from v_date)::int;
  end if;

  if v_id is null then
    insert into public.letters
      (cooperative_id, seq, seq_year, letter_number, attachment, subject, recipient, place, letter_date,
       body, signer_name, signer_title, cc, created_by)
    values (p_cooperative_id, v_seq, case when v_seq is null then null else extract(year from v_date)::int end,
            v_num, nullif(btrim(coalesce(p_data->>'attachment','')), ''), v_subj, v_to,
            nullif(btrim(coalesce(p_data->>'place','')), ''), v_date, v_body,
            nullif(btrim(coalesce(p_data->>'signer_name','')), ''),
            nullif(btrim(coalesce(p_data->>'signer_title','')), ''),
            nullif(btrim(coalesce(p_data->>'cc','')), ''), v_user)
    returning id into v_id;
  else
    update public.letters set
      letter_number = v_num, attachment = nullif(btrim(coalesce(p_data->>'attachment','')), ''),
      subject = v_subj, recipient = v_to, place = nullif(btrim(coalesce(p_data->>'place','')), ''),
      letter_date = v_date, body = v_body,
      signer_name = nullif(btrim(coalesce(p_data->>'signer_name','')), ''),
      signer_title = nullif(btrim(coalesce(p_data->>'signer_title','')), ''),
      cc = nullif(btrim(coalesce(p_data->>'cc','')), ''), updated_at = now()
    where id = v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.set_letter_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_coop uuid;
begin
  select cooperative_id into v_coop from public.letters where id = p_id;
  if v_coop is null then raise exception 'DATA_TIDAK_DITEMUKAN'; end if;
  if v_user is null or not public.has_cooperative_role(v_coop, array['cooperative_admin','manager']) then
    raise exception 'TIDAK_BERHAK';
  end if;
  if p_status not in ('draft','final','archived') then raise exception 'STATUS_TIDAK_VALID'; end if;
  update public.letters set status = p_status, updated_at = now() where id = p_id;
end;
$$;

-- 8. Hak eksekusi ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'save_letterhead(uuid,text,text,text,text,boolean,text,text,text,text)',
    'save_delivery_note(uuid,uuid,jsonb,jsonb)',
    'void_delivery_note(uuid,text)',
    'save_letter(uuid,uuid,jsonb)',
    'set_letter_status(uuid,text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
