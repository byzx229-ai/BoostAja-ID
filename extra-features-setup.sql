-- =====================================================================
-- BoostAja.ID - fitur tambahan: Tiket, Voucher, Pembaruan layanan, Monitoring, Blog, Status pesanan publik
-- Aman dijalankan ulang. RLS tetap aktif. Semua perubahan data lewat fungsi yang memeriksa peran di dalamnya.
-- Izin Staff memakai kunci yang sudah ada: support.manage (tiket). Voucher & Blog hanya Owner.
-- =====================================================================

-- ---------- TIKET ----------
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  department text not null check (department in ('pesanan', 'deposit', 'akun', 'lainnya')),
  subject text not null check (char_length(subject) between 3 and 120),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tickets_user_idx on public.tickets (user_id, updated_at desc);
create index if not exists tickets_status_idx on public.tickets (status, updated_at desc);

create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  is_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists ticket_messages_ticket_idx on public.ticket_messages (ticket_id, created_at);

alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;
revoke all on public.tickets, public.ticket_messages from anon, authenticated;
grant select on public.tickets, public.ticket_messages to authenticated;
drop policy if exists tickets_select on public.tickets;
create policy tickets_select on public.tickets for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_perm('support.manage')));
drop policy if exists ticket_messages_select on public.ticket_messages;
create policy ticket_messages_select on public.ticket_messages for select to authenticated
  using (exists (select 1 from public.tickets t where t.id = ticket_id
                  and (t.user_id = (select auth.uid()) or (select public.has_perm('support.manage')))));

create or replace function public.create_ticket(p_department text, p_subject text, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); tid uuid; subj text := btrim(coalesce(p_subject, '')); b text := btrim(coalesce(p_body, ''));
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = uid and status = 'active') then raise exception 'ACCOUNT_BLOCKED'; end if;
  if p_department not in ('pesanan', 'deposit', 'akun', 'lainnya') then raise exception 'VALUE_INVALID'; end if;
  if char_length(subj) < 3 or char_length(subj) > 120 then raise exception 'SUBJECT_INVALID'; end if;
  if char_length(b) < 1 or char_length(b) > 2000 then raise exception 'MESSAGE_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtextextended('ticket:' || uid::text, 0));
  if (select count(*) from public.tickets where user_id = uid and status <> 'closed') >= 5 then raise exception 'TICKET_LIMIT'; end if;
  insert into public.tickets (user_id, department, subject) values (uid, p_department, subj) returning id into tid;
  insert into public.ticket_messages (ticket_id, author_id, is_staff, body) values (tid, uid, false, b);
  return tid;
end $$;

create or replace function public.reply_ticket(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); t public.tickets; b text := btrim(coalesce(p_body, ''));
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  if char_length(b) < 1 or char_length(b) > 2000 then raise exception 'MESSAGE_INVALID'; end if;
  select * into t from public.tickets where id = p_id for update;
  if not found or t.user_id <> uid then raise exception 'NOT_FOUND'; end if;
  if t.status = 'closed' then raise exception 'TICKET_CLOSED'; end if;
  if (select count(*) from public.ticket_messages where ticket_id = p_id) >= 100 then raise exception 'TICKET_FULL'; end if;
  insert into public.ticket_messages (ticket_id, author_id, is_staff, body) values (p_id, uid, false, b);
  update public.tickets set status = 'open', updated_at = now() where id = p_id;
end $$;

create or replace function public.close_ticket(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); t public.tickets;
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  select * into t from public.tickets where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.user_id <> uid and not public.has_perm('support.manage') then raise exception 'NOT_FOUND'; end if;
  if t.status <> 'closed' then
    update public.tickets set status = 'closed', updated_at = now() where id = p_id;
    if t.user_id <> uid then perform public.app_audit(uid, 'ticket_close', p_id::text, '{}'::jsonb); end if;
  end if;
end $$;

create or replace function public.admin_reply_ticket(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); t public.tickets; b text := btrim(coalesce(p_body, ''));
begin
  if not public.has_perm('support.manage') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if char_length(b) < 1 or char_length(b) > 2000 then raise exception 'MESSAGE_INVALID'; end if;
  select * into t from public.tickets where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.status = 'closed' then raise exception 'TICKET_CLOSED'; end if;
  insert into public.ticket_messages (ticket_id, author_id, is_staff, body) values (p_id, uid, true, b);
  update public.tickets set status = 'answered', updated_at = now() where id = p_id;
  perform public.app_audit(uid, 'ticket_reply', p_id::text, jsonb_build_object('length', char_length(b)));
end $$;

create or replace function public.admin_list_tickets(p_status text default null, p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_perm('support.manage') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x) from (
    select t.id, t.subject, t.department, t.status, t.created_at, t.updated_at,
           coalesce(nullif(pr.username, ''), pr.full_name, 'pelanggan') as customer,
           (select count(*) from public.ticket_messages m where m.ticket_id = t.id) as messages
      from public.tickets t join public.profiles pr on pr.id = t.user_id
     where (p_status is null or t.status = p_status)
     order by (t.status = 'open') desc, t.updated_at desc
     limit least(greatest(coalesce(p_limit, 100), 1), 200)) x), '[]'::jsonb);
end $$;

-- ---------- VOUCHER ----------
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{4,32}$'),
  amount numeric not null check (amount >= 1000 and amount <= 5000000),
  max_uses int not null check (max_uses between 1 and 100000),
  used_count int not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint vouchers_used_le_max check (used_count <= max_uses)
);
create table if not exists public.voucher_redemptions (
  id uuid primary key default gen_random_uuid(),
  voucher_id uuid not null references public.vouchers(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (voucher_id, user_id)
);
create table if not exists public.voucher_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists voucher_attempts_user_idx on public.voucher_attempts (user_id, created_at desc);
alter table public.vouchers enable row level security;
alter table public.voucher_redemptions enable row level security;
alter table public.voucher_attempts enable row level security;
revoke all on public.vouchers, public.voucher_redemptions, public.voucher_attempts from anon, authenticated;

-- Menukar kode. Kegagalan DIKEMBALIKAN sebagai hasil (bukan exception) supaya percobaan gagal tetap tercatat untuk pembatasan.
create or replace function public.redeem_voucher(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); c text := upper(btrim(coalesce(p_code, ''))); v public.vouchers; fails int;
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = uid and status = 'active') then raise exception 'ACCOUNT_BLOCKED'; end if;
  perform pg_advisory_xact_lock(hashtextextended('voucher:' || uid::text, 0));
  select count(*) into fails from public.voucher_attempts where user_id = uid and created_at > now() - interval '10 minutes';
  if fails >= 8 then return jsonb_build_object('ok', false, 'code', 'VOUCHER_RATE_LIMIT'); end if;
  if c !~ '^[A-Z0-9_-]{4,32}$' then
    insert into public.voucher_attempts (user_id) values (uid);
    return jsonb_build_object('ok', false, 'code', 'VOUCHER_INVALID');
  end if;
  select * into v from public.vouchers where code = c for update;
  if not found then
    insert into public.voucher_attempts (user_id) values (uid);
    return jsonb_build_object('ok', false, 'code', 'VOUCHER_INVALID');
  end if;
  if not v.is_active then return jsonb_build_object('ok', false, 'code', 'VOUCHER_INACTIVE'); end if;
  if v.expires_at is not null and v.expires_at <= now() then return jsonb_build_object('ok', false, 'code', 'VOUCHER_EXPIRED'); end if;
  if v.used_count >= v.max_uses then return jsonb_build_object('ok', false, 'code', 'VOUCHER_EXHAUSTED'); end if;
  if exists (select 1 from public.voucher_redemptions where voucher_id = v.id and user_id = uid) then
    return jsonb_build_object('ok', false, 'code', 'VOUCHER_USED');
  end if;
  insert into public.voucher_redemptions (voucher_id, user_id, amount) values (v.id, uid, v.amount);
  update public.vouchers set used_count = used_count + 1 where id = v.id;
  insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
  values (uid, 'credit', v.amount, 'completed', 'voucher:' || v.id::text || ':' || uid::text, 'Voucher ' || v.code);
  perform public.app_audit(uid, 'voucher_redeem', v.id::text, jsonb_build_object('amount', v.amount));
  return jsonb_build_object('ok', true, 'amount', v.amount);
end $$;

create or replace function public.my_voucher_history()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select r.created_at, r.amount, v.code
      from public.voucher_redemptions r join public.vouchers v on v.id = r.voucher_id
     where r.user_id = (select auth.uid()) order by r.created_at desc limit 50) x;
$$;

create or replace function public.admin_create_voucher(p_code text, p_amount numeric, p_max_uses int, p_expires_at timestamptz, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); c text := upper(btrim(coalesce(p_code, ''))); v public.vouchers; n int := 0;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_amount is null or p_amount < 1000 or p_amount > 5000000 then raise exception 'VOUCHER_AMOUNT_INVALID'; end if;
  if p_max_uses is null or p_max_uses < 1 or p_max_uses > 100000 then raise exception 'VOUCHER_USES_INVALID'; end if;
  if p_expires_at is not null and p_expires_at <= now() then raise exception 'VOUCHER_EXPIRY_INVALID'; end if;
  if c = '' then
    loop
      c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
      exit when c ~ '^[A-Z0-9]{8,10}$' and not exists (select 1 from public.vouchers where code = c);
      n := n + 1; if n > 20 then raise exception 'SERVER_ERROR'; end if;
    end loop;
  elsif c !~ '^[A-Z0-9_-]{4,32}$' then raise exception 'VOUCHER_CODE_INVALID';
  elsif exists (select 1 from public.vouchers where code = c) then raise exception 'VOUCHER_CODE_TAKEN';
  end if;
  insert into public.vouchers (code, amount, max_uses, expires_at, note, created_by)
  values (c, p_amount, p_max_uses, p_expires_at, nullif(left(btrim(coalesce(p_note, '')), 200), ''), uid) returning * into v;
  perform public.app_audit(uid, 'voucher_create', v.id::text, jsonb_build_object('code', v.code, 'amount', v.amount, 'max_uses', v.max_uses));
  return to_jsonb(v);
end $$;

create or replace function public.admin_list_vouchers()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(v) order by v.created_at desc) from (select * from public.vouchers order by created_at desc limit 200) v), '[]'::jsonb);
end $$;

create or replace function public.admin_set_voucher_active(p_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid());
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.vouchers set is_active = coalesce(p_active, false) where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform public.app_audit(uid, 'voucher_toggle', p_id::text, jsonb_build_object('active', coalesce(p_active, false)));
end $$;

-- ---------- PEMBARUAN LAYANAN (otomatis dari perubahan harga/status) ----------
create table if not exists public.service_updates (
  id bigint generated always as identity primary key,
  service_id bigint,
  service_name text not null,
  kind text not null check (kind in ('price_up', 'price_down', 'activated', 'deactivated')),
  old_value numeric,
  new_value numeric,
  created_at timestamptz not null default now()
);
create index if not exists service_updates_created_idx on public.service_updates (created_at desc);
alter table public.service_updates enable row level security;
revoke all on public.service_updates from anon, authenticated;

create or replace function public.log_service_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.price_per_1000 is distinct from old.price_per_1000 then
    insert into public.service_updates (service_id, service_name, kind, old_value, new_value)
    values (new.id, new.name, case when new.price_per_1000 > old.price_per_1000 then 'price_up' else 'price_down' end, old.price_per_1000, new.price_per_1000);
  end if;
  if new.is_active is distinct from old.is_active then
    insert into public.service_updates (service_id, service_name, kind)
    values (new.id, new.name, case when new.is_active then 'activated' else 'deactivated' end);
  end if;
  return new;
end $$;
drop trigger if exists services_log_update on public.services;
create trigger services_log_update after update of price_per_1000, is_active on public.services
  for each row execute function public.log_service_update();

create or replace function public.list_service_updates(p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(x) from (
    select service_name, kind, old_value, new_value, created_at from public.service_updates
     order by created_at desc, id desc limit least(greatest(coalesce(p_limit, 100), 1), 200)) x), '[]'::jsonb);
end $$;

-- ---------- MONITORING (agregat dari pesanan nyata, tanpa data pribadi) ----------
create or replace function public.service_monitoring(p_days int default 7)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d int := least(greatest(coalesce(p_days, 7), 1), 90);
begin
  if (select auth.uid()) is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(x) from (
    select s.id, s.name, s.platform, s.is_active,
           count(o.id) as orders,
           count(*) filter (where o.status = 'completed') as completed,
           count(*) filter (where o.status = 'partial') as partial,
           count(*) filter (where o.status in ('failed', 'cancelled')) as failed,
           round(avg(extract(epoch from (o.completed_at - o.created_at))) filter (where o.status = 'completed' and o.completed_at is not null))::bigint as avg_seconds
      from public.services s
      join public.orders o on o.service_id = s.id and o.created_at > now() - make_interval(days => d)
     group by s.id order by count(o.id) desc limit 100) x), '[]'::jsonb);
end $$;

-- ---------- BLOG ----------
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 140),
  excerpt text not null default '' check (char_length(excerpt) <= 300),
  body text not null default '' check (char_length(body) <= 20000),
  category text not null default 'Umum' check (char_length(category) between 1 and 40),
  is_published boolean not null default false,
  published_at timestamptz,
  author_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists blog_posts_pub_idx on public.blog_posts (is_published, published_at desc);
alter table public.blog_posts enable row level security;
revoke all on public.blog_posts from anon, authenticated;
grant select on public.blog_posts to anon, authenticated;
drop policy if exists blog_posts_public on public.blog_posts;
create policy blog_posts_public on public.blog_posts for select to anon, authenticated
  using (is_published or (select public.is_admin()));

create or replace function public.admin_save_blog(p_id uuid, p_title text, p_excerpt text, p_body text, p_category text, p_publish boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); t text := btrim(coalesce(p_title, '')); cat text := btrim(coalesce(p_category, ''));
        pid uuid := p_id; s text; was boolean;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if char_length(t) < 3 or char_length(t) > 140 then raise exception 'TITLE_INVALID'; end if;
  if char_length(coalesce(p_excerpt, '')) > 300 or char_length(coalesce(p_body, '')) > 20000 then raise exception 'VALUE_INVALID'; end if;
  if cat = '' then cat := 'Umum'; end if;
  if char_length(cat) > 40 then raise exception 'VALUE_INVALID'; end if;
  if pid is null then
    pid := gen_random_uuid();
    s := trim(both '-' from left(regexp_replace(lower(t), '[^a-z0-9]+', '-', 'g'), 60));
    if s = '' then s := 'artikel'; end if;
    insert into public.blog_posts (id, slug, title, excerpt, body, category, is_published, published_at, author_id)
    values (pid, s || '-' || left(replace(pid::text, '-', ''), 6), t, btrim(coalesce(p_excerpt, '')), coalesce(p_body, ''), cat,
            coalesce(p_publish, false), case when coalesce(p_publish, false) then now() end, uid);
  else
    select is_published into was from public.blog_posts where id = pid for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    update public.blog_posts set title = t, excerpt = btrim(coalesce(p_excerpt, '')), body = coalesce(p_body, ''), category = cat,
           is_published = coalesce(p_publish, false),
           published_at = case when coalesce(p_publish, false) and not was then now() when not coalesce(p_publish, false) then null else published_at end,
           updated_at = now()
     where id = pid;
  end if;
  perform public.app_audit(uid, 'blog_save', pid::text, jsonb_build_object('published', coalesce(p_publish, false)));
  return pid;
end $$;

create or replace function public.admin_delete_blog(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := (select auth.uid());
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  delete from public.blog_posts where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform public.app_audit(uid, 'blog_delete', p_id::text, '{}'::jsonb);
end $$;

-- ---------- STATUS PESANAN PUBLIK (hanya status; tanpa target, nama, atau data pribadi) ----------
create or replace function public.public_order_status(p_id text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o record;
begin
  if p_id is null or btrim(p_id) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return jsonb_build_object('found', false);
  end if;
  select ord.status, ord.quantity, ord.remains, ord.created_at, ord.completed_at, s.name as service_name into o
    from public.orders ord left join public.services s on s.id = ord.service_id where ord.id = btrim(p_id)::uuid;
  if not found then return jsonb_build_object('found', false); end if;
  return jsonb_build_object('found', true, 'status', o.status, 'service', o.service_name, 'quantity', o.quantity,
                            'remains', o.remains, 'created_at', o.created_at, 'completed_at', o.completed_at);
end $$;

-- ---------- IZIN EKSEKUSI ----------
do $$
declare f text;
begin
  foreach f in array array[
    'create_ticket(text,text,text)', 'reply_ticket(uuid,text)', 'close_ticket(uuid)', 'admin_reply_ticket(uuid,text)',
    'admin_list_tickets(text,integer)', 'redeem_voucher(text)', 'my_voucher_history()',
    'admin_create_voucher(text,numeric,integer,timestamptz,text)', 'admin_list_vouchers()', 'admin_set_voucher_active(uuid,boolean)',
    'list_service_updates(integer)', 'service_monitoring(integer)', 'admin_save_blog(uuid,text,text,text,text,boolean)',
    'admin_delete_blog(uuid)', 'public_order_status(text)', 'log_service_update()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if f <> 'log_service_update()' then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $$;
grant execute on function public.public_order_status(text) to anon;
