-- =====================================================================
-- BoostAja.ID - Beli Nomor (nokos / nomor OTP). Jalankan di Supabase SQL Editor.
-- Kunci penyedia (NOKOS_API_KEY) HANYA di Supabase Edge Function Secrets, bukan di sini.
-- =====================================================================
create table if not exists public.nokos_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  markup_percent numeric(6,2) not null default 30 check (markup_percent >= 0 and markup_percent <= 500),
  updated_at timestamptz not null default now()
);
insert into public.nokos_config (id) values (true) on conflict do nothing;
alter table public.nokos_config enable row level security;

create table if not exists public.nokos_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  provider_order_id text,
  service_name text not null default '',
  country_name text not null default '',
  phone text,
  price numeric not null check (price > 0),   -- yang dibayar pelanggan
  cost numeric,                               -- harga dari penyedia (hanya admin)
  status text not null default 'creating' check (status in ('creating','pending','received','finished','cancelled','expired','failed')),
  otp text,
  sms_text text,
  refunded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nokos_orders_user_idx on public.nokos_orders (user_id, created_at desc);
alter table public.nokos_orders enable row level security;

-- ---------- Fungsi internal (hanya service_role / Edge Function) ----------
create or replace function public.nokos_begin(p_user uuid, p_price numeric, p_service text, p_country text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pr public.profiles; v_bal numeric; v_id uuid; v_cfg public.nokos_config;
begin
  select * into v_cfg from public.nokos_config where id;
  if not found or not v_cfg.enabled then return jsonb_build_object('ok', false, 'code', 'NOKOS_DISABLED'); end if;
  select * into pr from public.profiles where id = p_user;
  if not found or pr.status <> 'active' then return jsonb_build_object('ok', false, 'code', 'ACCOUNT_BLOCKED'); end if;
  if p_price is null or p_price <= 0 then return jsonb_build_object('ok', false, 'code', 'PRICE_INVALID'); end if;
  perform pg_advisory_xact_lock(hashtextextended('nokos:' || p_user::text, 0));
  if (select count(*) from public.nokos_orders where user_id = p_user and status in ('creating','pending')) >= 5 then
    return jsonb_build_object('ok', false, 'code', 'TOO_MANY_ACTIVE');
  end if;
  v_bal := public.app_user_balance(p_user);
  if v_bal < p_price then return jsonb_build_object('ok', false, 'code', 'INSUFFICIENT_BALANCE', 'balance', v_bal); end if;
  insert into public.nokos_orders (user_id, service_name, country_name, price)
  values (p_user, left(coalesce(p_service,''), 120), left(coalesce(p_country,''), 80), p_price) returning id into v_id;
  insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
  values (p_user, 'debit', p_price, 'completed', 'nokos:' || v_id::text, left('Beli nomor ' || coalesce(p_service,''), 200));
  return jsonb_build_object('ok', true, 'id', v_id, 'balance', v_bal - p_price);
end $$;

create or replace function public.nokos_attach(p_id uuid, p_provider_order text, p_phone text, p_cost numeric)
returns void language sql security definer set search_path = public as $$
  update public.nokos_orders set provider_order_id = p_provider_order, phone = p_phone, cost = p_cost, status = 'pending', updated_at = now()
   where id = p_id and status = 'creating';
$$;

-- Ubah status; refund otomatis (sekali saja) bila batal / kedaluwarsa / gagal.
create or replace function public.nokos_apply(p_id uuid, p_status text, p_otp text default null, p_sms text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.nokos_orders; v_new text := p_status;
begin
  if v_new not in ('pending','received','finished','cancelled','expired','failed') then return jsonb_build_object('ok', false); end if;
  select * into o from public.nokos_orders where id = p_id for update;
  if not found then return jsonb_build_object('ok', false); end if;
  if o.status in ('cancelled','expired','failed') then return jsonb_build_object('ok', true, 'status', o.status); end if;
  if o.status in ('received','finished') and v_new in ('cancelled','expired','failed') then v_new := o.status; end if; -- sudah dapat OTP: tidak direfund
  if v_new = 'pending' and o.status in ('received','finished') then v_new := o.status; end if;
  update public.nokos_orders set status = v_new, otp = coalesce(p_otp, otp), sms_text = coalesce(p_sms, sms_text), updated_at = now() where id = p_id;
  if v_new in ('cancelled','expired','failed') and not o.refunded then
    insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
    values (o.user_id, 'refund', o.price, 'completed', 'nokosref:' || o.id::text, left('Refund nomor ' || o.service_name, 200))
    on conflict do nothing;
    update public.nokos_orders set refunded = true where id = p_id;
  end if;
  return jsonb_build_object('ok', true, 'status', v_new);
end $$;

revoke all on function public.nokos_begin(uuid, numeric, text, text), public.nokos_attach(uuid, text, text, numeric), public.nokos_apply(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.nokos_begin(uuid, numeric, text, text), public.nokos_attach(uuid, text, text, numeric), public.nokos_apply(uuid, text, text, text) to service_role;

-- ---------- RPC untuk web ----------
create or replace function public.nokos_public()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('enabled', coalesce((select enabled from public.nokos_config where id), false));
$$;

create or replace function public.nokos_my_orders(p_limit int default 30)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'service', o.service_name, 'country', o.country_name, 'phone', o.phone,
    'price', o.price, 'status', o.status, 'otp', o.otp, 'sms', o.sms_text, 'created_at', o.created_at,
    'expires_at', o.created_at + interval '20 minutes') order by o.created_at desc), '[]'::jsonb)
  from (select * from public.nokos_orders where user_id = (select auth.uid()) order by created_at desc limit least(greatest(coalesce(p_limit,30),1),100)) o;
$$;

create or replace function public.admin_nokos_get()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.nokos_config;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into c from public.nokos_config where id;
  return jsonb_build_object('enabled', c.enabled, 'markup_percent', c.markup_percent,
    'orders', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
       select o.id, o.service_name, o.country_name, o.phone, o.price, o.cost, o.status, o.refunded, o.created_at, p.full_name as customer
       from public.nokos_orders o left join public.profiles p on p.id = o.user_id order by o.created_at desc limit 100) x));
end $$;

create or replace function public.admin_nokos_set(p_enabled boolean, p_markup numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_markup is null or p_markup < 0 or p_markup > 500 then raise exception 'MARKUP_INVALID'; end if;
  update public.nokos_config set enabled = coalesce(p_enabled, false), markup_percent = p_markup, updated_at = now() where id;
  perform public.app_audit((select auth.uid()), 'nokos_config', null, jsonb_build_object('enabled', p_enabled, 'markup', p_markup));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.nokos_public(), public.nokos_my_orders(int), public.admin_nokos_get(), public.admin_nokos_set(boolean, numeric) from public, anon;
grant execute on function public.nokos_public(), public.nokos_my_orders(int), public.admin_nokos_get(), public.admin_nokos_set(boolean, numeric) to authenticated;
