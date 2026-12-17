create extension if not exists pgcrypto;
create extension if not exists pg_cron;

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  icon text default '🏢',
  requires_booking boolean not null default true,
  work_days jsonb not null default '{"mon":true,"tue":true,"wed":true,"thu":true,"fri":true,"sat":false,"sun":false}',
  hours_normal jsonb not null default '{"start":"09:00","end":"16:00"}',
  hours_friday jsonb not null default '{"start":"09:00","end":"12:00"}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint services_name_not_empty check (length(btrim(name)) between 2 and 120)
);

create table if not exists slots (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references services(id) on delete cascade,
  slot_time time not null,
  capacity int not null default 5 check (capacity between 1 and 100),
  unique (service_id, slot_time)
);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references services(id),
  full_name text not null,
  cin text not null,
  appt_date date not null,
  time_slot time not null,
  status text not null default 'confirmed'
    check (status in ('confirmed','late','attended','cancelled')),
  ticket_number text not null unique,
  ticket_secret text not null,
  created_at timestamptz not null default now(),
  constraint bookings_name_valid check (length(btrim(full_name)) between 2 and 120),
  constraint bookings_cin_valid check (cin ~ '^[A-Za-z0-9-]{4,20}$')
);

create index if not exists idx_bookings_lookup
  on bookings (service_id, appt_date, time_slot);
create index if not exists idx_bookings_ticket_lookup
  on bookings (ticket_number, ticket_secret);

create table if not exists staff (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  service_id uuid references services(id),
  role text not null default 'staff' check (role in ('staff','super_admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint staff_assignment_valid check (
    (role = 'super_admin' and service_id is null)
    or (role = 'staff' and service_id is not null)
  ),
  constraint staff_name_valid check (length(btrim(full_name)) between 2 and 120)
);

create unique index if not exists uq_active_booking_per_cin
  on bookings (service_id, appt_date, time_slot, cin)
  where status in ('confirmed','late','attended');

alter table services add column if not exists description text;
alter table bookings add column if not exists ticket_secret text;

-- Recursion-safe, SECURITY DEFINER authorization helpers.
create or replace function public.is_active_staff()
returns boolean
language sql
security definer
set search_path = pg_catalog, public
stable
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = auth.uid()
      and s.is_active = true
      and s.role in ('staff','super_admin')
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
security definer
set search_path = pg_catalog, public
stable
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = auth.uid()
      and s.is_active = true
      and s.role = 'super_admin'
  );
$$;

create or replace function public.staff_service_id()
returns uuid
language sql
security definer
set search_path = pg_catalog, public
stable
as $$
  select s.service_id
  from public.staff s
  where s.id = auth.uid()
    and s.is_active = true
    and s.role = 'staff';
$$;

revoke execute on function public.is_active_staff() from public, anon, authenticated;
revoke execute on function public.is_super_admin() from public, anon, authenticated;
revoke execute on function public.staff_service_id() from public, anon, authenticated;
grant execute on function public.is_active_staff() to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.staff_service_id() to authenticated;

-- Public availability only. It never returns bookings or CIN.
create or replace function public.get_available_slots(
  p_service_id uuid,
  p_date date
)
returns table(slot_time time, capacity int, taken int, available int)
language plpgsql
security definer
set search_path = pg_catalog, public
stable
as $$
declare
  v_service services%rowtype;
  v_day text;
  v_hours jsonb;
begin
  if p_service_id is null or p_date is null then
    raise exception 'INVALID_REQUEST';
  end if;
  if p_date < current_date then
    raise exception 'INVALID_DATE';
  end if;

  select * into v_service
  from public.services
  where id = p_service_id and is_active = true and requires_booking = true;
  if not found then
    raise exception 'SERVICE_NOT_AVAILABLE';
  end if;

  v_day := case extract(dow from p_date)::int
    when 0 then 'sun' when 1 then 'mon' when 2 then 'tue'
    when 3 then 'wed' when 4 then 'thu' when 5 then 'fri'
    else 'sat'
  end;
  if coalesce((v_service.work_days ->> v_day)::boolean, false) is false then
    raise exception 'CLOSED_DAY';
  end if;

  v_hours := case when v_day = 'fri' then v_service.hours_friday else v_service.hours_normal end;
  return query
    select s.slot_time,
           s.capacity,
           coalesce(count(b.id) filter (where b.status in ('confirmed','late','attended')), 0)::int as taken,
           greatest(
             s.capacity - coalesce(count(b.id) filter (where b.status in ('confirmed','late','attended')), 0),
             0
           )::int as available
    from public.slots s
    left join public.bookings b
      on b.service_id = s.service_id
     and b.appt_date = p_date
     and b.time_slot = s.slot_time
    where s.service_id = p_service_id
      and s.slot_time >= (v_hours ->> 'start')::time
      and s.slot_time <= (v_hours ->> 'end')::time
    group by s.id, s.slot_time, s.capacity
    order by s.slot_time;
end;
$$;

revoke execute on function public.get_available_slots(uuid,date) from public;
grant execute on function public.get_available_slots(uuid,date) to anon, authenticated;

create or replace function public.book_appointment(
  p_service_id uuid,
  p_full_name text,
  p_cin text,
  p_date date,
  p_time time
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_service services%rowtype;
  v_capacity int;
  v_count int;
  v_ticket text;
  v_secret text;
  v_day text;
  v_hours jsonb;
  v_attempt int := 0;
begin
  if p_full_name is null or length(btrim(p_full_name)) not between 2 and 120 then
    raise exception 'INVALID_NAME';
  end if;
  if p_cin is null or upper(btrim(p_cin)) !~ '^[A-Z0-9-]{4,20}$' then
    raise exception 'INVALID_CIN';
  end if;
  if p_date is null or p_date < current_date then
    raise exception 'INVALID_DATE';
  end if;

  select * into v_service
  from public.services
  where id = p_service_id and is_active = true and requires_booking = true;
  if not found then raise exception 'SERVICE_NOT_AVAILABLE'; end if;

  v_day := case extract(dow from p_date)::int
    when 0 then 'sun' when 1 then 'mon' when 2 then 'tue'
    when 3 then 'wed' when 4 then 'thu' when 5 then 'fri'
    else 'sat'
  end;
  if coalesce((v_service.work_days ->> v_day)::boolean, false) is false then
    raise exception 'CLOSED_DAY';
  end if;
  v_hours := case when v_day = 'fri' then v_service.hours_friday else v_service.hours_normal end;
  if p_time < (v_hours ->> 'start')::time or p_time > (v_hours ->> 'end')::time then
    raise exception 'OUTSIDE_OPENING_HOURS';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_service_id::text || p_date::text || p_time::text));

  select capacity into v_capacity
  from public.slots
  where service_id = p_service_id and slot_time = p_time;
  if v_capacity is null then raise exception 'SLOT_NOT_FOUND'; end if;

  select count(*) into v_count
  from public.bookings
  where service_id = p_service_id
    and appt_date = p_date
    and time_slot = p_time
    and status in ('confirmed','late','attended');
  if v_count >= v_capacity then raise exception 'SLOT_FULL'; end if;
  if exists (
    select 1 from public.bookings
    where service_id = p_service_id
      and appt_date = p_date
      and time_slot = p_time
      and cin = upper(btrim(p_cin))
      and status in ('confirmed','late','attended')
  ) then
    raise exception 'DUPLICATE_BOOKING';
  end if;

  v_secret := replace(replace(replace(encode(gen_random_bytes(32), 'base64'), '/', '_'), '+', '-'), '=', '');
  loop
    v_attempt := v_attempt + 1;
    v_ticket := to_char(p_date, 'YYMMDD') || '-' ||
                lpad((floor(random() * 900000 + 100000))::text, 6, '0');
    begin
      insert into public.bookings
        (service_id, full_name, cin, appt_date, time_slot, ticket_number, ticket_secret)
      values
        (p_service_id, btrim(p_full_name), upper(btrim(p_cin)), p_date, p_time, v_ticket, v_secret);
      exit;
    exception when unique_violation then
      if v_attempt >= 10 then raise exception 'TICKET_GENERATION_FAILED'; end if;
    end;
  end loop;

  return jsonb_build_object('ticket_number', v_ticket, 'ticket_secret', v_secret);
end;
$$;

revoke execute on function public.book_appointment(uuid,text,text,date,time) from public;
grant execute on function public.book_appointment(uuid,text,text,date,time) to anon, authenticated;

create or replace function public.get_ticket(
  p_ticket_number text,
  p_ticket_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
stable
as $$
declare
  v_booking bookings%rowtype;
begin
  if p_ticket_number is null or p_ticket_secret is null
     or length(p_ticket_secret) < 43 then
    return null;
  end if;

  select b.* into v_booking
  from public.bookings b
  where b.ticket_number = btrim(p_ticket_number)
    and b.ticket_secret = p_ticket_secret;
  if not found then return null; end if;

  return jsonb_build_object(
    'ticket_number', v_booking.ticket_number,
    'full_name', v_booking.full_name,
    'masked_cin', '***' || right(v_booking.cin, least(3, length(v_booking.cin))),
    'appt_date', v_booking.appt_date,
    'time_slot', v_booking.time_slot,
    'status', v_booking.status,
    'service_name', (select s.name from public.services s where s.id = v_booking.service_id)
  );
end;
$$;

revoke execute on function public.get_ticket(text,text) from public;
grant execute on function public.get_ticket(text,text) to anon, authenticated;

create or replace function public.get_staff_context()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
stable
as $$
declare
  v_staff staff%rowtype;
begin
  select s.* into v_staff
  from public.staff s
  where s.id = auth.uid();
  if not found or v_staff.is_active is false or v_staff.role not in ('staff','super_admin') then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_staff.id,
    'full_name', v_staff.full_name,
    'role', v_staff.role,
    'is_active', v_staff.is_active,
    'service_id', v_staff.service_id,
    'service_name', (select s.name from public.services s where s.id = v_staff.service_id)
  );
end;
$$;

revoke execute on function public.get_staff_context() from public;
grant execute on function public.get_staff_context() to authenticated;

create or replace function public.get_staff_bookings_today()
returns setof jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
stable
as $$
declare
  v_service_id uuid;
begin
  if not public.is_active_staff() then
    return;
  end if;
  v_service_id := public.staff_service_id();
  if v_service_id is null then
    return;
  end if;
  return query
    select jsonb_build_object(
      'id', b.id,
      'time_slot', b.time_slot,
      'full_name', b.full_name,
      'masked_cin', '***' || right(b.cin, least(3, length(b.cin))),
      'ticket_number', b.ticket_number,
      'status', b.status
    )
    from public.bookings b
    where b.service_id = v_service_id
      and b.appt_date = current_date
    order by b.time_slot;
end;
$$;

revoke execute on function public.get_staff_bookings_today() from public;
grant execute on function public.get_staff_bookings_today() to authenticated;

create or replace function public.check_in_booking(p_booking_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_service_id uuid;
  v_updated int;
begin
  if p_booking_id is null or not public.is_active_staff() then
    return false;
  end if;
  v_service_id := public.staff_service_id();
  if v_service_id is null then return false; end if;

  update public.bookings b
  set status = 'attended'
  where b.id = p_booking_id
    and b.service_id = v_service_id
    and b.appt_date = current_date
    and b.status in ('confirmed','late');
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke execute on function public.check_in_booking(uuid) from public;
grant execute on function public.check_in_booking(uuid) to authenticated;

create or replace function public.update_booking_statuses()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.bookings
  set status = 'late'
  where status = 'confirmed'
    and (appt_date + time_slot) < (now() - interval '20 minutes');

  update public.bookings
  set status = 'cancelled'
  where status in ('confirmed','late')
    and (appt_date + time_slot) < (now() - interval '1 hour');
end;
$$;

revoke execute on function public.update_booking_statuses() from public, anon, authenticated;

-- RLS
alter table services enable row level security;
alter table slots enable row level security;
alter table bookings enable row level security;
alter table staff enable row level security;

drop policy if exists "public_read_active_services" on services;
create policy "public_read_active_services" on services
  for select to anon, authenticated
  using (is_active = true);

drop policy if exists "admin_manage_services" on services;
create policy "admin_manage_services" on services
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "public_read_slots" on slots;
create policy "public_read_slots" on slots
  for select to anon, authenticated
  using (exists (
    select 1 from public.services s
    where s.id = slots.service_id
      and s.is_active = true
      and s.requires_booking = true
  ));

drop policy if exists "admin_manage_slots" on slots;
create policy "admin_manage_slots" on slots
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "public_read_own_ticket" on bookings;
drop policy if exists "staff_read_own_service_bookings" on bookings;
create policy "staff_read_own_service_bookings" on bookings
  for select to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_active_staff()
      and public.staff_service_id() = bookings.service_id
    )
  );

drop policy if exists "staff_update_own_service_bookings" on bookings;
create policy "staff_checkin_own_service_bookings" on bookings
  for update to authenticated
  using (
    public.is_active_staff()
    and not public.is_super_admin()
    and public.staff_service_id() = bookings.service_id
    and bookings.appt_date = current_date
    and bookings.status in ('confirmed','late')
  )
  with check (
    public.is_active_staff()
    and not public.is_super_admin()
    and public.staff_service_id() = bookings.service_id
    and bookings.appt_date = current_date
    and bookings.status = 'attended'
  );

drop policy if exists "staff_read_self" on staff;
create policy "staff_read_self" on staff
  for select to authenticated
  using (id = auth.uid());

drop policy if exists "admin_manage_staff" on staff;
create policy "admin_read_staff" on staff
  for select to authenticated
  using (public.is_super_admin());

create policy "admin_insert_staff" on staff
  for insert to authenticated
  with check (public.is_super_admin());

create policy "admin_update_staff" on staff
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "admin_delete_staff" on staff
  for delete to authenticated
  using (public.is_super_admin());

-- Least privilege table grants. Public booking writes happen only through RPC.
revoke all on table public.bookings from anon, authenticated;
revoke all on table public.staff from anon, authenticated;
revoke all on table public.services from anon, authenticated;
revoke all on table public.slots from anon, authenticated;

grant select on table public.services to anon, authenticated;
grant select on table public.slots to anon, authenticated;
grant select on table public.staff to authenticated;
grant select on table public.bookings to authenticated;
grant update on table public.bookings to authenticated;
grant insert, update, delete on table public.staff to authenticated;
grant all on table public.services to authenticated;
grant all on table public.slots to authenticated;

-- Initial data
insert into services (name, icon, requires_booking) values
  ('مصلحة الموارد المالية', '💰', true),
  ('مصلحة الميزانية والمحاسبة والموارد البشرية', '💻', true),
  ('مصلحة التجهيز والبيئة والتعمير والصفقات', '🏠', true),
  ('مصلحة الممتلكات والآليات والأشغال والصيانة', '🔧', false),
  ('مصلحة الحالة المدنية والمصادقة على الوثائق', '🪪', false),
  ('مصلحة الشؤون القانونية والاجتماعية والثقافية', '🛡️', false)
on conflict do nothing;

insert into slots (service_id, slot_time, capacity)
select id, t, 5
from services,
     unnest(array['09:00','10:00','11:00','12:00','14:00','15:00','16:00']::time[]) as t
where requires_booking = true
on conflict do nothing;
