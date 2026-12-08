-- =====================================================================
-- BoostAja.ID - Owner / Staff / Customer, izin Staff, audit log
-- Migrasi ini sudah diterapkan lewat Supabase (nama: staff_owner_permissions).
-- Tidak menyentuh data saldo, deposit, atau pesanan.
-- =====================================================================

-- 1. Kolom baru di profiles ------------------------------------------
alter table public.profiles
  add column if not exists username     text,
  add column if not exists status       text    not null default 'active',
  add column if not exists staff_active boolean not null default true,
  add column if not exists staff_since  timestamptz;

alter table public.profiles drop constraint if exists profiles_role_check;
-- role lama 'admin' menjadi 'owner' (hanya ada satu akun admin)
update public.profiles set role = 'owner' where role = 'admin';
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'staff', 'owner'));
alter table public.profiles add constraint profiles_status_check
  check (status in ('active', 'suspended'));

create or replace function public.app_make_username(p_email text, p_id uuid)
returns text language plpgsql stable set search_path = public as $$
declare b text;
begin
  b := lower(regexp_replace(split_part(coalesce(p_email, ''), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if b = '' then b := 'user'; end if;
  b := left(b, 24);
  if exists (select 1 from public.profiles where lower(username) = b and id <> p_id) then
    b := b || substr(replace(p_id::text, '-', ''), 1, 4);
  end if;
  return b;
end $$;
revoke all on function public.app_make_username(text, uuid) from public, anon, authenticated;

update public.profiles p
   set username = public.app_make_username(u.email, p.id)
  from auth.users u
 where u.id = p.id and p.username is null;

create unique index if not exists profiles_username_uq on public.profiles (lower(username));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name  text := nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 100), '');
  v_phone text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g');
begin
  insert into public.profiles (id, full_name, phone, username)
  values (new.id, v_name,
          case when v_phone ~ '^\+?[0-9]{8,15}$' then v_phone else null end,
          public.app_make_username(new.email, new.id));
  return new;
end $$;

-- 2. Fungsi peran & izin ---------------------------------------------
-- is_admin() sekarang berarti OWNER aktif (semua kebijakan lama tetap hanya untuk Owner)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                  where id = (select auth.uid()) and role = 'owner' and status = 'active');
$$;

create table if not exists public.staff_permissions (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  permission text not null,
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, permission),
  constraint staff_permissions_key check (permission in (
    'customers.list','customers.detail','orders.manage','orders.status',
    'services.list','services.create','services.edit','services.delete','services.price',
    'deposits.list','deposits.verify','balances.view','support.manage',
    'reports.transactions','reports.finance'))
);
alter table public.staff_permissions enable row level security;
revoke all on public.staff_permissions from anon, authenticated;
grant select on public.staff_permissions to authenticated;
drop policy if exists staff_permissions_select on public.staff_permissions;
create policy staff_permissions_select on public.staff_permissions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create or replace function public.has_perm(p_perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.staff_permissions sp
      join public.profiles pr on pr.id = sp.user_id
     where sp.user_id = (select auth.uid()) and sp.permission = p_perm
       and pr.role = 'staff' and pr.status = 'active' and pr.staff_active);
$$;

create or replace function public.is_panel()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.profiles pr
     where pr.id = (select auth.uid()) and pr.role = 'staff' and pr.status = 'active' and pr.staff_active);
$$;

grant execute on function public.is_admin(), public.has_perm(text), public.is_panel() to authenticated;
revoke execute on function public.has_perm(text), public.is_panel() from public, anon;

-- 3. Perlindungan kolom sensitif di profiles --------------------------
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then return new; end if;                      -- backend / migrasi
  if coalesce(current_setting('app.priv_ok', true), '') = '1' then return new; end if; -- fungsi Owner di bawah
  if tg_op = 'INSERT' then
    if new.role <> 'customer' or new.status <> 'active' or new.staff_since is not null then
      raise exception 'Tidak diizinkan membuat profil dengan hak khusus' using errcode = '42501';
    end if;
  elsif new.id is distinct from old.id
     or new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.staff_active is distinct from old.staff_active
     or new.staff_since is distinct from old.staff_since
     or new.username is distinct from old.username then
    raise exception 'Perubahan role, status, atau username tidak diizinkan' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.protect_profile_role() from public, anon, authenticated;

-- Owner tidak lagi mengubah profil lewat tabel langsung; semua lewat fungsi ber-audit
drop policy if exists boostaja_profiles_admin_update on public.profiles;

-- 4. Audit log --------------------------------------------------------
drop policy if exists boostaja_audit_own_select on public.admin_audit_log;
create policy boostaja_audit_own_select on public.admin_audit_log for select to authenticated
  using (admin_id = (select auth.uid()));

create or replace function public.app_audit(p_actor uuid, p_action text, p_target text, p_details jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_audit_log (admin_id, action, target, details)
  values (p_actor, p_action, p_target, p_details);
$$;
revoke execute on function public.app_audit(uuid, text, text, jsonb) from public, anon, authenticated;

-- 5. Kebijakan RLS berbasis izin (Owner otomatis lolos lewat has_perm) -
-- orders
drop policy if exists boostaja_orders_admin_select on public.orders;
drop policy if exists boostaja_orders_admin_update on public.orders;
create policy boostaja_orders_panel_select on public.orders for select to authenticated
  using ((select public.has_perm('orders.manage')) or (select public.has_perm('orders.status')));
create policy boostaja_orders_panel_update on public.orders for update to authenticated
  using ((select public.has_perm('orders.status'))) with check ((select public.has_perm('orders.status')));

-- services
drop policy if exists boostaja_services_admin_all on public.services;
create policy boostaja_services_panel_select on public.services for select to authenticated
  using ((select public.has_perm('services.list')) or (select public.has_perm('services.create'))
      or (select public.has_perm('services.edit')) or (select public.has_perm('services.price'))
      or (select public.has_perm('services.delete')));
create policy boostaja_services_panel_insert on public.services for insert to authenticated
  with check ((select public.has_perm('services.create')));
create policy boostaja_services_panel_update on public.services for update to authenticated
  using ((select public.has_perm('services.edit')) or (select public.has_perm('services.price')))
  with check ((select public.has_perm('services.edit')) or (select public.has_perm('services.price')));
create policy boostaja_services_panel_delete on public.services for delete to authenticated
  using ((select public.has_perm('services.delete')));
-- hak tabel dibatasi per kolom; RLS + trigger di atas menentukan siapa yang boleh
grant insert, delete on public.services to authenticated;
grant update (name, platform, description, price_per_1000, min_quantity, max_quantity, is_active) on public.services to authenticated;
grant update (status) on public.orders to authenticated;

-- Staff yang hanya boleh ubah harga tidak boleh ubah kolom lain, dan sebaliknya
create or replace function public.services_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null or public.is_admin() then return new; end if;
  if new.price_per_1000 is distinct from old.price_per_1000 and not public.has_perm('services.price') then
    raise exception 'Tidak punya izin mengubah harga layanan' using errcode = '42501';
  end if;
  if (new.name, new.platform, new.description, new.min_quantity, new.max_quantity, new.is_active)
     is distinct from (old.name, old.platform, old.description, old.min_quantity, old.max_quantity, old.is_active)
     and not public.has_perm('services.edit') then
    raise exception 'Tidak punya izin mengedit layanan' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists boostaja_services_guard on public.services;
create trigger boostaja_services_guard before update on public.services
  for each row execute function public.services_guard();
revoke execute on function public.services_guard() from public, anon, authenticated;

-- deposits & payment_events & wallet
drop policy if exists boostaja_deposits_admin_select on public.deposits;
create policy boostaja_deposits_panel_select on public.deposits for select to authenticated
  using ((select public.has_perm('deposits.list')) or (select public.has_perm('deposits.verify')));
drop policy if exists boostaja_payment_events_admin_select on public.payment_events;
create policy boostaja_payment_events_panel_select on public.payment_events for select to authenticated
  using ((select public.has_perm('deposits.verify')));
drop policy if exists boostaja_wallet_admin_select on public.wallet_transactions;
create policy boostaja_wallet_panel_select on public.wallet_transactions for select to authenticated
  using ((select public.has_perm('reports.transactions')) or (select public.has_perm('balances.view')));

-- 6. Audit otomatis perubahan layanan & status pesanan ------------------
create or replace function public.audit_services()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    perform public.app_audit(uid, 'service_create', new.id::text, jsonb_build_object('name', new.name, 'price', new.price_per_1000));
  elsif tg_op = 'DELETE' then
    perform public.app_audit(uid, 'service_delete', old.id::text, jsonb_build_object('name', old.name));
  else
    if new.price_per_1000 is distinct from old.price_per_1000 then
      perform public.app_audit(uid, 'service_price', new.id::text,
        jsonb_build_object('name', new.name, 'from', old.price_per_1000, 'to', new.price_per_1000));
    end if;
    if (new.name, new.platform, new.description, new.min_quantity, new.max_quantity, new.is_active)
       is distinct from (old.name, old.platform, old.description, old.min_quantity, old.max_quantity, old.is_active) then
      perform public.app_audit(uid, 'service_edit', new.id::text, jsonb_build_object('name', new.name, 'active', new.is_active));
    end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists boostaja_audit_services on public.services;
create trigger boostaja_audit_services after insert or update or delete on public.services
  for each row execute function public.audit_services();

create or replace function public.audit_orders()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is not null and new.status is distinct from old.status then
    perform public.app_audit((select auth.uid()), 'order_status', new.id::text,
      jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end $$;
drop trigger if exists boostaja_audit_orders on public.orders;
create trigger boostaja_audit_orders after update on public.orders
  for each row execute function public.audit_orders();
revoke execute on function public.audit_services(), public.audit_orders() from public, anon, authenticated;

-- 7. Fungsi baca (RPC) -------------------------------------------------
create or replace function public.app_user_balance(p_user uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(case when transaction_type in ('credit','refund') then abs(amount)
                           when transaction_type = 'debit' then -abs(amount) else 0 end), 0)
    from public.wallet_transactions
   where user_id = p_user and status in ('success','completed','paid');
$$;
revoke execute on function public.app_user_balance(uuid) from public, anon, authenticated;

create or replace function public.my_access()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); pr public.profiles; perms jsonb;
begin
  select * into pr from public.profiles where id = uid;
  if not found then return jsonb_build_object('role', 'customer', 'permissions', '[]'::jsonb); end if;
  if pr.role = 'owner' and pr.status = 'active' then
    select coalesce(jsonb_agg(k), '[]') into perms from unnest(array[
      'customers.list','customers.detail','orders.manage','orders.status','services.list','services.create',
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

create or replace function public.panel_user_names(p_ids uuid[])
returns table (id uuid, full_name text, username text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_panel() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return query select p.id, p.full_name, p.username from public.profiles p
                where p.id = any (p_ids) limit 500;
end $$;

create or replace function public.admin_overview_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_panel() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return jsonb_build_object(
    'customers',    case when public.has_perm('customers.list') then (select count(*) from public.profiles) end,
    'orders',       case when public.has_perm('orders.manage') or public.has_perm('orders.status') then (select count(*) from public.orders) end,
    'active',       case when public.has_perm('orders.manage') or public.has_perm('orders.status') then (select count(*) from public.orders where status in ('pending','processing')) end,
    'completed',    case when public.has_perm('orders.manage') or public.has_perm('orders.status') then (select count(*) from public.orders where status = 'completed') end,
    'deposits',     case when public.has_perm('deposits.list') or public.has_perm('deposits.verify') then (select count(*) from public.deposits where status = 'pending') end,
    'transactions', case when public.has_perm('reports.transactions') then (select count(*) from public.wallet_transactions) end,
    'review',       case when public.has_perm('deposits.verify') then (select count(*) from public.payment_events where result in ('amount_mismatch','paid_after_expired','paid_after_failed')) end
  );
end $$;

-- statistik deposit: Staff biasa hanya melihat jumlah, nominal uang butuh reports.finance
create or replace function public.admin_deposit_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_day   timestamptz := date_trunc('day',   now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_month timestamptz := date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_fin boolean; r jsonb;
begin
  if not (public.has_perm('deposits.list') or public.has_perm('deposits.verify')) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  v_fin := public.has_perm('reports.finance');
  perform public.app_expire_deposits(null);
  select jsonb_build_object(
    'today_total',    case when v_fin then coalesce(sum(amount)     filter (where status = 'paid' and paid_at >= v_day), 0) end,
    'month_total',    case when v_fin then coalesce(sum(amount)     filter (where status = 'paid' and paid_at >= v_month), 0) end,
    'today_fee',      case when v_fin then coalesce(sum(fee_amount) filter (where status = 'paid' and paid_at >= v_day), 0) end,
    'month_fee',      case when v_fin then coalesce(sum(fee_amount) filter (where status = 'paid' and paid_at >= v_month), 0) end,
    'paid_count',     count(*) filter (where status = 'paid'),
    'pending_count',  count(*) filter (where status = 'pending'),
    'expired_count',  count(*) filter (where status = 'expired'),
    'failed_count',   count(*) filter (where status = 'failed'),
    'credited_total', case when v_fin then coalesce(sum(amount)     filter (where status = 'paid'), 0) end,
    'fee_total',      case when v_fin then coalesce(sum(fee_amount) filter (where status = 'paid'), 0) end,
    'review_count',   case when public.has_perm('deposits.verify') then
                        (select count(*) from public.payment_events
                          where result in ('amount_mismatch','paid_after_expired','paid_after_failed')) end
  ) into r from public.deposits;
  return r;
end $$;

-- Daftar pelanggan (pencarian, filter, urutan, halaman)
create or replace function public.admin_list_customers(
  p_search text default null, p_role text default null, p_status text default null,
  p_sort text default 'newest', p_limit int default 20, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_q text := nullif(trim(coalesce(p_search, '')), '');
  v_bal boolean; v_total bigint; v_rows jsonb;
  v_lim int := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_off int := greatest(coalesce(p_offset, 0), 0);
begin
  if not public.has_perm('customers.list') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if v_q is not null then v_q := '%' || replace(replace(replace(left(v_q, 100), '\', '\\'), '%', '\%'), '_', '\_') || '%'; end if;
  v_bal := public.has_perm('balances.view');

  select count(*) into v_total
    from public.profiles p join auth.users u on u.id = p.id
   where (v_q is null or p.username ilike v_q or p.full_name ilike v_q or u.email ilike v_q)
     and (p_role   in ('customer','staff','owner')  is not true or p.role = p_role)
     and (p_status in ('active','suspended')        is not true or p.status = p_status);

  select coalesce(jsonb_agg(t), '[]') into v_rows from (
    select p.id, p.username, p.full_name, u.email, p.phone, p.role, p.status, p.created_at,
           case when v_bal then public.app_user_balance(p.id) end as balance
      from public.profiles p join auth.users u on u.id = p.id
     where (v_q is null or p.username ilike v_q or p.full_name ilike v_q or u.email ilike v_q)
       and (p_role   in ('customer','staff','owner')  is not true or p.role = p_role)
       and (p_status in ('active','suspended')        is not true or p.status = p_status)
     order by case when p_sort = 'oldest' then p.created_at end asc,
              case when coalesce(p_sort, 'newest') <> 'oldest' then p.created_at end desc
     limit v_lim offset v_off) t;
  return jsonb_build_object('total', v_total, 'rows', v_rows);
end $$;

create or replace function public.admin_customer_detail(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare pr public.profiles; u auth.users; r jsonb;
begin
  if not public.has_perm('customers.detail') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into pr from public.profiles where id = p_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  select * into u from auth.users where id = p_id;
  r := jsonb_build_object('id', pr.id, 'username', pr.username, 'full_name', pr.full_name, 'email', u.email,
        'phone', pr.phone, 'role', pr.role, 'status', pr.status, 'staff_active', pr.staff_active,
        'created_at', pr.created_at, 'last_sign_in_at', u.last_sign_in_at);
  if public.has_perm('balances.view') then r := r || jsonb_build_object('balance', public.app_user_balance(p_id)); end if;
  if public.has_perm('deposits.list') or public.has_perm('deposits.verify') then
    r := r || jsonb_build_object('deposits', (select coalesce(jsonb_agg(d), '[]') from (
      select id, amount, fee_amount, payable_amount, status, created_at from public.deposits
       where user_id = p_id order by created_at desc limit 20) d));
  end if;
  if public.has_perm('orders.manage') or public.has_perm('orders.status') then
    r := r || jsonb_build_object('orders', (select coalesce(jsonb_agg(o), '[]') from (
      select o.id, s.name as service_name, o.quantity, o.total_price, o.status, o.created_at
        from public.orders o left join public.services s on s.id = o.service_id
       where o.user_id = p_id order by o.created_at desc limit 20) o));
  end if;
  return r;
end $$;

create or replace function public.admin_list_staff()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(t order by t.staff_since desc nulls last), '[]') from (
    select p.id, p.username, p.full_name, u.email, p.status, p.staff_active, p.staff_since,
           coalesce((select jsonb_agg(sp.permission order by sp.permission) from public.staff_permissions sp where sp.user_id = p.id), '[]') as permissions,
           (select max(a.created_at) from public.admin_audit_log a where a.admin_id = p.id) as last_activity
      from public.profiles p join auth.users u on u.id = p.id
     where p.role = 'staff') t);
end $$;

-- Riwayat aktivitas: Owner melihat semua (atau satu akun), Staff hanya miliknya
create or replace function public.admin_audit_list(p_actor uuid default null, p_limit int default 50, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); v_actor uuid;
begin
  if not public.is_panel() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  v_actor := case when public.is_admin() then p_actor else uid end;
  return (select coalesce(jsonb_agg(t), '[]') from (
    select a.id, a.admin_id, coalesce(p.full_name, p.username, 'Akun') as actor_name, p.username as actor_username,
           p.role as actor_role, a.action, a.target, a.details, a.created_at
      from public.admin_audit_log a left join public.profiles p on p.id = a.admin_id
     where v_actor is null or a.admin_id = v_actor
     order by a.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0)) t);
end $$;

create or replace function public.staff_touch_login()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid());
begin
  if not public.is_panel() then return; end if;
  if not exists (select 1 from public.admin_audit_log
                  where admin_id = uid and action = 'staff_login' and created_at > now() - interval '10 minutes') then
    perform public.app_audit(uid, 'staff_login', null, '{}'::jsonb);
  end if;
end $$;

-- 8. Fungsi Owner (perubahan peran & izin) ------------------------------
create or replace function public.owner_set_role(p_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); pr public.profiles;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_role not in ('staff','customer') then raise exception 'ROLE_INVALID'; end if;
  if p_id = uid then raise exception 'SELF_NOT_ALLOWED'; end if;
  select * into pr from public.profiles where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if pr.role = 'owner' then raise exception 'OWNER_PROTECTED'; end if;
  if pr.role = p_role then return; end if;
  perform set_config('app.priv_ok', '1', true);
  if p_role = 'staff' then
    update public.profiles set role = 'staff', staff_active = true, staff_since = now() where id = p_id;
    perform public.app_audit(uid, 'staff_appoint', p_id::text, jsonb_build_object('username', pr.username));
  else
    delete from public.staff_permissions where user_id = p_id;
    update public.profiles set role = 'customer', staff_active = true, staff_since = null where id = p_id;
    perform public.app_audit(uid, 'staff_remove', p_id::text, jsonb_build_object('username', pr.username));
  end if;
  perform set_config('app.priv_ok', '', true);
end $$;

create or replace function public.owner_set_permissions(p_id uuid, p_perms text[])
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); pr public.profiles; v_old text[]; v_new text[];
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_id = uid then raise exception 'SELF_NOT_ALLOWED'; end if;
  select * into pr from public.profiles where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if pr.role <> 'staff' then raise exception 'NOT_STAFF'; end if;
  v_new := (select coalesce(array_agg(distinct x order by x), '{}') from unnest(coalesce(p_perms, '{}')) x);
  select coalesce(array_agg(permission order by permission), '{}') into v_old from public.staff_permissions where user_id = p_id;
  delete from public.staff_permissions where user_id = p_id;
  insert into public.staff_permissions (user_id, permission, granted_by)
    select p_id, x, uid from unnest(v_new) x;   -- kunci tidak valid ditolak oleh check constraint
  perform public.app_audit(uid, 'staff_permissions', p_id::text,
    jsonb_build_object('username', pr.username, 'from', to_jsonb(v_old), 'to', to_jsonb(v_new)));
end $$;

create or replace function public.owner_set_staff_active(p_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); pr public.profiles;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into pr from public.profiles where id = p_id;
  if not found or pr.role <> 'staff' then raise exception 'NOT_STAFF'; end if;
  perform set_config('app.priv_ok', '1', true);
  update public.profiles set staff_active = coalesce(p_active, true) where id = p_id;
  perform set_config('app.priv_ok', '', true);
  perform public.app_audit(uid, case when p_active then 'staff_activate' else 'staff_deactivate' end, p_id::text,
                           jsonb_build_object('username', pr.username));
end $$;

create or replace function public.owner_update_customer(p_id uuid, p_full_name text, p_phone text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); pr public.profiles; v_name text; v_phone text;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into pr from public.profiles where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if pr.role = 'owner' and p_id <> uid then raise exception 'OWNER_PROTECTED'; end if;
  v_name := nullif(left(trim(coalesce(p_full_name, '')), 100), '');
  v_phone := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), '');
  if v_phone is not null and v_phone !~ '^\+?[0-9]{8,15}$' then raise exception 'PHONE_INVALID'; end if;
  update public.profiles set full_name = v_name, phone = v_phone where id = p_id;
  perform public.app_audit(uid, 'customer_update', p_id::text, jsonb_build_object(
    'username', pr.username, 'name_from', pr.full_name, 'name_to', v_name, 'phone_from', pr.phone, 'phone_to', v_phone));
end $$;

-- 9. Hak eksekusi --------------------------------------------------------
revoke execute on function
  public.my_access(), public.panel_user_names(uuid[]), public.admin_overview_stats(),
  public.admin_deposit_stats(), public.admin_list_customers(text,text,text,text,int,int),
  public.admin_customer_detail(uuid), public.admin_list_staff(), public.admin_audit_list(uuid,int,int),
  public.staff_touch_login(), public.owner_set_role(uuid,text), public.owner_set_permissions(uuid,text[]),
  public.owner_set_staff_active(uuid,boolean), public.owner_update_customer(uuid,text,text)
  from public, anon;
grant execute on function
  public.my_access(), public.panel_user_names(uuid[]), public.admin_overview_stats(),
  public.admin_deposit_stats(), public.admin_list_customers(text,text,text,text,int,int),
  public.admin_customer_detail(uuid), public.admin_list_staff(), public.admin_audit_list(uuid,int,int),
  public.staff_touch_login(), public.owner_set_role(uuid,text), public.owner_set_permissions(uuid,text[]),
  public.owner_set_staff_active(uuid,boolean), public.owner_update_customer(uuid,text,text)
  to authenticated;
