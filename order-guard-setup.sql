-- =====================================================================
-- BoostAja.ID - Pemesanan aman, anti double order, cooldown, refund, refill
-- Migrasi: order_guard_system
-- Semua uang dan semua pemeriksaan dilakukan di database. Browser hanya memanggil
-- create_order() / check_order_target(); status & refund hanya lewat admin_set_order_status().
-- =====================================================================

-- 1. Status pesanan baru + kolom pelacak ---------------------------------
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending','processing','in_progress','completed','partial','failed','cancelled'));

alter table public.orders
  add column if not exists target_key         text,
  add column if not exists status_changed_at  timestamptz not null default now(),
  add column if not exists in_progress_at     timestamptz,
  add column if not exists completed_at       timestamptz,
  add column if not exists refunded_at        timestamptz,
  add column if not exists refunded_amount    numeric not null default 0,
  add column if not exists remains            integer,
  add column if not exists refill_status      text,
  add column if not exists refill_started_at  timestamptz,
  add column if not exists lock_released_at   timestamptz,
  add column if not exists lock_released_by   uuid references auth.users(id);
alter table public.orders drop constraint if exists orders_refill_status_check;
alter table public.orders add constraint orders_refill_status_check
  check (refill_status is null or refill_status in ('processing','completed'));
create index if not exists orders_user_target_idx on public.orders (user_id, target_key);

-- 2. Normalisasi link target -------------------------------------------------
create or replace function public.app_normalize_target(p text)
returns text language plpgsql immutable set search_path = public as $$
declare s text := lower(btrim(coalesce(p, '')));
begin
  s := regexp_replace(s, '^[a-z][a-z0-9+.-]*://', '');
  s := regexp_replace(s, '^(www\.|m\.|mobile\.|web\.)', '');
  s := regexp_replace(s, '^twitter\.com', 'x.com');
  if s ~ '^youtu\.be/' then
    s := 'youtube.com/watch?v=' || split_part(split_part(substr(s, 10), '?', 1), '/', 1);
  elsif s ~ '^youtube\.com/watch' then
    s := 'youtube.com/watch?v=' || coalesce(substring(s from '[?&]v=([^&#]+)'), '');
  elsif s ~ '^facebook\.com/profile\.php' then
    s := 'facebook.com/profile.php?id=' || coalesce(substring(s from '[?&]id=([0-9]+)'), '');
  else
    s := split_part(split_part(s, '#', 1), '?', 1);
  end if;
  s := regexp_replace(s, '/{2,}', '/', 'g');
  s := regexp_replace(s, '/+$', '');
  return left(s, 500);
end $$;
revoke execute on function public.app_normalize_target(text) from public, anon, authenticated;

update public.orders set target_key = public.app_normalize_target(target_url) where target_key is null;

-- 3. Pengaturan, riwayat duplikasi, cooldown per layanan -------------------------
create table if not exists public.order_guard_settings (
  id                         boolean primary key default true check (id),
  enabled                    boolean not null default true,
  in_progress_minutes        integer not null default 20    check (in_progress_minutes between 1 and 1440),
  completed_cooldown_minutes integer not null default 1440  check (completed_cooldown_minutes between 0 and 43200),
  partial_cooldown_minutes   integer not null default 1440  check (partial_cooldown_minutes between 0 and 43200),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.order_guard_settings (id) values (true) on conflict (id) do nothing;
alter table public.order_guard_settings enable row level security;
revoke all on public.order_guard_settings from anon, authenticated;
grant select on public.order_guard_settings to authenticated;
drop policy if exists order_guard_settings_read on public.order_guard_settings;
create policy order_guard_settings_read on public.order_guard_settings for select to authenticated using (true);

alter table public.services add column if not exists cooldown_minutes integer;
alter table public.services drop constraint if exists services_cooldown_check;
alter table public.services add constraint services_cooldown_check
  check (cooldown_minutes is null or cooldown_minutes between 0 and 43200);

create table if not exists public.order_duplicate_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  service_id bigint,
  target_key text not null,
  target_url text,
  blocking_order_id uuid,
  order_status text,
  reason text not null,
  remaining_seconds integer,
  created_at timestamptz not null default now()
);
create index if not exists order_duplicate_log_created_idx on public.order_duplicate_log (created_at desc);
alter table public.order_duplicate_log enable row level security;
revoke all on public.order_duplicate_log from anon, authenticated;

-- izin Staff baru: melihat kunci, riwayat duplikasi, membuka kunci
alter table public.staff_permissions drop constraint if exists staff_permissions_key;
alter table public.staff_permissions add constraint staff_permissions_key check (permission in (
  'customers.list','customers.detail','orders.manage','orders.status','orders.locks',
  'services.list','services.create','services.edit','services.delete','services.price',
  'deposits.list','deposits.verify','balances.view','support.manage',
  'reports.transactions','reports.finance'));

drop policy if exists order_duplicate_log_select on public.order_duplicate_log;
create policy order_duplicate_log_select on public.order_duplicate_log for select to authenticated
  using ((select public.has_perm('orders.locks')));
grant select on public.order_duplicate_log to authenticated;

create or replace function public.my_access()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); pr public.profiles; perms jsonb;
begin
  select * into pr from public.profiles where id = uid;
  if not found then return jsonb_build_object('role', 'customer', 'permissions', '[]'::jsonb); end if;
  if pr.role = 'owner' and pr.status = 'active' then
    select coalesce(jsonb_agg(k), '[]') into perms from unnest(array[
      'customers.list','customers.detail','orders.manage','orders.status','orders.locks','services.list','services.create',
      'services.edit','services.delete','services.price','deposits.list','deposits.verify','balances.view',
      'support.manage','reports.transactions','reports.finance']) k;
  elsif pr.role = 'staff' and pr.status = 'active' and pr.staff_active then
    select coalesce(jsonb_agg(permission order by permission), '[]') into perms
      from public.staff_permissions where user_id = uid;
  else
    perms := '[]'::jsonb;
  end if;
  return jsonb_build_object('role', pr.role, 'status', pr.status, 'staff_active', pr.staff_active,
                            'username', pr.username, 'staff_since', pr.staff_since, 'permissions', perms);
end $$;

-- 4. Pelacak waktu status (berlaku untuk semua jalur perubahan) -----------------
create or replace function public.orders_track_status()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at := now();
    if new.status = 'in_progress' and old.in_progress_at is null then new.in_progress_at := now(); end if;
    if new.status = 'completed' then new.completed_at := now(); end if;
  end if;
  return new;
end $$;
drop trigger if exists boostaja_orders_track_status on public.orders;
create trigger boostaja_orders_track_status before update on public.orders
  for each row execute function public.orders_track_status();
revoke execute on function public.orders_track_status() from public, anon, authenticated;

-- 5. Inti pemeriksaan kunci pesanan ------------------------------------------
create or replace function public.app_order_lock(p_user uuid, p_key text)
returns table (blocked boolean, order_id uuid, status text, reason text, until timestamptz, remaining_seconds integer)
language plpgsql stable security definer set search_path = public as $$
declare
  cfg public.order_guard_settings;
  r record; v_until timestamptz; v_reason text; v_block boolean;
  b_id uuid; b_status text; b_reason text; b_until timestamptz; b_open boolean := false; b_found boolean := false;
begin
  select * into cfg from public.order_guard_settings where id;
  if not coalesce(cfg.enabled, true) then
    return query select false, null::uuid, null::text, null::text, null::timestamptz, null::integer; return;
  end if;

  for r in
    select o.id, o.status as st, o.refill_status, o.in_progress_at, o.completed_at, o.status_changed_at, o.refunded_at,
           s.cooldown_minutes as svc_cd
      from public.orders o left join public.services s on s.id = o.service_id
     where o.user_id = p_user and o.target_key = p_key and o.lock_released_at is null
  loop
    v_block := false; v_until := null; v_reason := null;
    if r.refill_status = 'processing' then
      v_block := true; v_reason := 'refill';
    elsif r.st in ('pending', 'processing') then
      v_block := true; v_reason := 'active';
    elsif r.st = 'in_progress' then
      v_until := coalesce(r.in_progress_at, r.status_changed_at) + make_interval(mins => cfg.in_progress_minutes);
      v_block := now() < v_until; v_reason := 'cooldown_in_progress';
    elsif r.st = 'completed' then
      v_until := coalesce(r.completed_at, r.status_changed_at) + make_interval(mins => coalesce(r.svc_cd, cfg.completed_cooldown_minutes));
      v_block := now() < v_until; v_reason := 'cooldown_completed';
    elsif r.st = 'partial' then
      v_until := r.status_changed_at + make_interval(mins => cfg.partial_cooldown_minutes);
      v_block := now() < v_until; v_reason := 'cooldown_partial';
    elsif r.st in ('cancelled', 'failed') then
      v_block := r.refunded_at is null; v_reason := 'awaiting_refund';
    end if;

    if v_block then
      -- pilih penyebab terkuat: tanpa batas waktu lebih dulu, lalu yang berakhir paling akhir
      if not b_found
         or (v_until is null and not b_open)
         or (not b_open and v_until is not null and v_until > b_until) then
        b_found := true; b_id := r.id; b_status := case when v_reason = 'refill' then 'refill' else r.st end;
        b_reason := v_reason; b_until := v_until; b_open := (v_until is null);
      end if;
    end if;
  end loop;

  if b_found then
    return query select true, b_id, b_status, b_reason, b_until,
      case when b_until is null then null else greatest(0, ceil(extract(epoch from (b_until - now()))))::integer end;
  else
    return query select false, null::uuid, null::text, null::text, null::timestamptz, null::integer;
  end if;
end $$;
revoke execute on function public.app_order_lock(uuid, text) from public, anon, authenticated;

-- 6. Pemesanan atomik: kunci + saldo + pesanan + debit dalam satu transaksi -------
create or replace function public.create_order(p_service_id bigint, p_target text, p_quantity integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := (select auth.uid());
  pr public.profiles; svc public.services; lk record;
  v_target text := btrim(coalesce(p_target, ''));
  v_key text; v_total numeric; v_bal numeric; v_order public.orders;
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '42501'; end if;
  select * into pr from public.profiles where id = uid;
  if not found or pr.status <> 'active' then raise exception 'ACCOUNT_BLOCKED'; end if;
  if char_length(v_target) < 3 or char_length(v_target) > 500 or v_target ~ '\s' then raise exception 'TARGET_INVALID'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'QUANTITY_INVALID'; end if;
  select * into svc from public.services where id = p_service_id and is_active;
  if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;
  if p_quantity < svc.min_quantity or p_quantity > svc.max_quantity then raise exception 'QUANTITY_OUT_OF_RANGE'; end if;

  v_key := public.app_normalize_target(v_target);
  -- Satu antrean per pelanggan: dua permintaan bersamaan diproses berurutan, bukan paralel
  perform pg_advisory_xact_lock(hashtextextended('order:' || uid::text, 0));

  select * into lk from public.app_order_lock(uid, v_key);
  if lk.blocked then
    insert into public.order_duplicate_log (user_id, service_id, target_key, target_url, blocking_order_id, order_status, reason, remaining_seconds)
    values (uid, svc.id, v_key, left(v_target, 500), lk.order_id, lk.status, lk.reason, lk.remaining_seconds);
    return jsonb_build_object('ok', false, 'code', 'ORDER_LOCKED', 'status', lk.status, 'reason', lk.reason,
                              'remaining_seconds', lk.remaining_seconds, 'until', lk.until);
  end if;

  v_total := ceil(svc.price_per_1000 * p_quantity / 1000);
  if v_total <= 0 then raise exception 'PRICE_INVALID'; end if;
  v_bal := public.app_user_balance(uid);
  if v_bal < v_total then raise exception 'INSUFFICIENT_BALANCE'; end if;

  insert into public.orders (user_id, service_id, target_url, target_key, quantity, unit_price, total_price, status)
  values (uid, svc.id, v_target, v_key, p_quantity, svc.price_per_1000, v_total, 'pending')
  returning * into v_order;

  insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
  values (uid, 'debit', v_total, 'completed', v_order.id::text, left('Pesanan ' || svc.name, 200));

  return jsonb_build_object('ok', true, 'order_id', v_order.id, 'total', v_total, 'balance', v_bal - v_total, 'status', 'pending');
end $$;

-- Pemeriksaan langsung saat pelanggan mengisi link (tidak mengubah apa pun)
create or replace function public.check_order_target(p_target text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); lk record; v_key text := public.app_normalize_target(p_target);
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '42501'; end if;
  if char_length(v_key) < 3 then return jsonb_build_object('locked', false); end if;
  select * into lk from public.app_order_lock(uid, v_key);
  if not lk.blocked then return jsonb_build_object('locked', false); end if;
  return jsonb_build_object('locked', true, 'status', lk.status, 'reason', lk.reason,
                            'remaining_seconds', lk.remaining_seconds, 'until', lk.until);
end $$;

create or replace function public.get_order_guard_settings()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('enabled', enabled, 'in_progress_minutes', in_progress_minutes,
    'completed_cooldown_minutes', completed_cooldown_minutes, 'partial_cooldown_minutes', partial_cooldown_minutes)
  from public.order_guard_settings where id;
$$;

-- 7. Status pesanan + refund atomik ---------------------------------------------
create or replace function public.admin_set_order_status(p_id uuid, p_status text, p_remains integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := (select auth.uid());
  o public.orders; v_status text := case when p_status = 'canceled' then 'cancelled' else p_status end;
  v_refund numeric := 0; v_refunding boolean := false;
begin
  if not public.has_perm('orders.status') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if v_status not in ('pending','processing','in_progress','completed','partial','failed','cancelled') then raise exception 'STATUS_INVALID'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.refunded_at is not null then raise exception 'ORDER_FINAL'; end if;      -- sudah di-refund: status dikunci
  if v_status = o.status and v_status <> 'partial' then
    return jsonb_build_object('status', o.status, 'refunded', 0);
  end if;

  if v_status in ('cancelled', 'failed') then
    v_refunding := true; v_refund := o.total_price;
  elsif v_status = 'partial' then
    if p_remains is null or p_remains < 1 or p_remains > o.quantity then raise exception 'REMAINS_INVALID'; end if;
    v_refunding := true; v_refund := floor(o.total_price * p_remains / o.quantity);
  end if;

  update public.orders
     set status = v_status,
         remains = case when v_status = 'partial' then p_remains else remains end,
         refunded_at = case when v_refunding then now() else null end,
         refunded_amount = case when v_refunding then v_refund else refunded_amount end
   where id = p_id;

  if v_refunding and v_refund > 0 then
    insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
    values (o.user_id, 'refund', v_refund, 'completed', 'refund:' || o.id::text,
            'Pengembalian dana pesanan #' || left(o.id::text, 8));
    perform public.app_audit(uid, 'order_refund', o.id::text,
      jsonb_build_object('status', v_status, 'amount', v_refund, 'remains', p_remains));
  end if;
  return jsonb_build_object('status', v_status, 'refunded', v_refund);
end $$;

create or replace function public.admin_set_refill(p_id uuid, p_state text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); o public.orders; v text := nullif(p_state, '');
begin
  if not public.has_perm('orders.status') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if v is not null and v not in ('processing', 'completed') then raise exception 'STATUS_INVALID'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.orders set refill_status = v,
         refill_started_at = case when v = 'processing' then now() else refill_started_at end
   where id = p_id;
  perform public.app_audit(uid, 'order_refill', o.id::text, jsonb_build_object('from', o.refill_status, 'to', v));
end $$;

-- 8. Pengaturan & pemantauan untuk dashboard ---------------------------------------
create or replace function public.admin_update_order_guard(p_enabled boolean, p_in_progress integer, p_completed integer, p_partial integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); old jsonb;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_enabled is null or p_in_progress is null or p_completed is null or p_partial is null then raise exception 'VALUE_INVALID'; end if;
  if p_in_progress < 1 or p_in_progress > 1440 or p_completed < 0 or p_completed > 43200 or p_partial < 0 or p_partial > 43200 then
    raise exception 'VALUE_INVALID';
  end if;
  old := public.get_order_guard_settings();
  update public.order_guard_settings set enabled = p_enabled, in_progress_minutes = p_in_progress,
    completed_cooldown_minutes = p_completed, partial_cooldown_minutes = p_partial, updated_by = uid, updated_at = now() where id;
  perform public.app_audit(uid, 'update_order_guard', null, jsonb_build_object('old', old, 'new', public.get_order_guard_settings()));
  return public.get_order_guard_settings();
end $$;

create or replace function public.owner_set_service_cooldown(p_service bigint, p_minutes integer)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); s public.services;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_minutes is not null and (p_minutes < 0 or p_minutes > 43200) then raise exception 'VALUE_INVALID'; end if;
  select * into s from public.services where id = p_service;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.services set cooldown_minutes = p_minutes where id = p_service;
  perform public.app_audit(uid, 'service_cooldown', p_service::text,
    jsonb_build_object('name', s.name, 'from', s.cooldown_minutes, 'to', p_minutes));
end $$;

create or replace function public.admin_order_guard_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_perm('orders.locks') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return jsonb_build_object('settings', public.get_order_guard_settings(),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'platform', platform, 'cooldown_minutes', cooldown_minutes) order by platform, name), '[]') from public.services));
end $$;

create or replace function public.admin_order_locks()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_perm('orders.locks') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(t order by t.remaining_seconds nulls first), '[]') from (
    select l.order_id, o.user_id, coalesce(p.full_name, p.username, 'Akun') as customer, p.username,
           o.target_url, s.name as service_name, l.status, l.reason, l.until, l.remaining_seconds, o.created_at
      from (select distinct user_id, target_key from public.orders where target_key is not null) pairs
      cross join lateral public.app_order_lock(pairs.user_id, pairs.target_key) l
      join public.orders o on o.id = l.order_id
      left join public.services s on s.id = o.service_id
      left join public.profiles p on p.id = o.user_id
     where l.blocked
     limit 200) t);
end $$;

create or replace function public.admin_duplicate_log(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_perm('orders.locks') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(t), '[]') from (
    select d.id, coalesce(p.full_name, p.username, 'Akun') as customer, p.username, d.target_url, d.order_status, d.reason,
           d.remaining_seconds, d.blocking_order_id, d.created_at, s.name as service_name
      from public.order_duplicate_log d
      left join public.profiles p on p.id = d.user_id
      left join public.services s on s.id = d.service_id
     order by d.created_at desc
     limit least(greatest(coalesce(p_limit, 100), 1), 200)) t);
end $$;

create or replace function public.admin_unlock_order(p_order uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); o public.orders;
begin
  if not public.has_perm('orders.locks') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.orders set lock_released_at = now(), lock_released_by = uid where id = p_order;
  perform public.app_audit(uid, 'order_unlock', p_order::text,
    jsonb_build_object('target', o.target_key, 'status', o.status, 'reason', left(coalesce(p_reason, ''), 200)));
end $$;

-- 9. Semua perubahan status/uang HANYA lewat fungsi di atas ------------------------
drop policy if exists boostaja_orders_panel_update on public.orders;
revoke update (status) on public.orders from authenticated;
revoke update on public.orders from authenticated;

revoke execute on function
  public.create_order(bigint, text, integer), public.check_order_target(text), public.get_order_guard_settings(),
  public.admin_set_order_status(uuid, text, integer), public.admin_set_refill(uuid, text),
  public.admin_update_order_guard(boolean, integer, integer, integer), public.owner_set_service_cooldown(bigint, integer),
  public.admin_order_guard_overview(), public.admin_order_locks(), public.admin_duplicate_log(integer),
  public.admin_unlock_order(uuid, text), public.my_access()
  from public, anon;
grant execute on function
  public.create_order(bigint, text, integer), public.check_order_target(text), public.get_order_guard_settings(),
  public.admin_set_order_status(uuid, text, integer), public.admin_set_refill(uuid, text),
  public.admin_update_order_guard(boolean, integer, integer, integer), public.owner_set_service_cooldown(bigint, integer),
  public.admin_order_guard_overview(), public.admin_order_locks(), public.admin_duplicate_log(integer),
  public.admin_unlock_order(uuid, text), public.my_access()
  to authenticated;
