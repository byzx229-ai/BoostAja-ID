-- Deposit QRIS statis dengan konfirmasi manual oleh Owner.
-- Pelanggan membuat permintaan, membayar ke QRIS statis, menekan "Saya sudah bayar".
-- Owner mengecek mutasi lalu menekan Konfirmasi: saldo masuk lewat wallet_transactions (kunci reference_id mencegah dobel).
-- Tidak ada saldo otomatis. Default NONAKTIF sampai Owner menyalakannya di halaman Deposit WhatsApp.
-- Aman dijalankan ulang. RLS tidak diubah; semua lewat fungsi SECURITY DEFINER.
alter table public.wa_deposits add column if not exists method text not null default 'voucher';
alter table public.wa_deposits add column if not exists unique_code integer not null default 0;
alter table public.wa_deposits add column if not exists claimed_at timestamptz;
alter table public.wa_deposits add column if not exists payer_note text;
alter table public.wa_deposits add column if not exists credited_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wa_deposits_method_check') then
    alter table public.wa_deposits add constraint wa_deposits_method_check check (method in ('voucher','qris'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'wa_deposits_unique_code_check') then
    alter table public.wa_deposits add constraint wa_deposits_unique_code_check check (unique_code between 0 and 150);
  end if;
end $$;
create table if not exists public.qris_manual_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  image text not null default '',
  merchant_name text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.qris_manual_config enable row level security;
insert into public.qris_manual_config (id) values (true) on conflict (id) do nothing;

create or replace function public._wa_dep_json(d wa_deposits) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'id', d.id, 'code', d.code, 'amount', d.amount, 'fee', d.fee, 'total', d.total,
    'created_at', d.created_at, 'expires_at', d.expires_at, 'server_time', now(),
    'method', d.method, 'unique_code', d.unique_code, 'claimed_at', d.claimed_at, 'payer_note', d.payer_note, 'credited_at', d.credited_at,
    'status', case
      when d.status = 'cancelled' then 'cancelled'
      when d.credited_at is not null then 'redeemed'
      when d.voucher_id is not null and coalesce((select used_count from public.vouchers where id = d.voucher_id), 0) >= 1 then 'redeemed'
      when d.voucher_id is not null then 'voucher_ready'
      when d.method = 'qris' and d.claimed_at is not null then 'paid_claimed'
      when d.expires_at <= now() then 'expired'
      else 'waiting' end);
$$;

create or replace function public.qris_manual_info() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('enabled', c.enabled, 'image', c.image, 'name', c.merchant_name) from public.qris_manual_config c where c.id;
$$;

create or replace function public.admin_qris_set(p_enabled boolean, p_image text, p_name text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare img text := btrim(coalesce(p_image,'')); nm text := btrim(coalesce(p_name,''));
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if img <> '' and img !~ '^(assets/[A-Za-z0-9._-]{1,60}|https://[A-Za-z0-9._~:/?#@!$&''()*+,;=%-]{4,300})$' then raise exception 'QRIS_SETTING_INVALID'; end if;
  if char_length(nm) > 40 then raise exception 'QRIS_SETTING_INVALID'; end if;
  if p_enabled and img = '' then raise exception 'QRIS_IMAGE_REQUIRED'; end if;
  update public.qris_manual_config set enabled = coalesce(p_enabled, false), image = img, merchant_name = nm, updated_at = now() where id;
  perform public.app_audit((select auth.uid()), 'qris_manual_set', 'qris', jsonb_build_object('enabled', p_enabled));
  return public.qris_manual_info();
end $$;

create or replace function public.create_qris_deposit(p_amount numeric) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := (select auth.uid()); a int; f int; u int; c text; n int := 0; i int; alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; d public.wa_deposits;
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = uid and status = 'active') then raise exception 'ACCOUNT_BLOCKED'; end if;
  if coalesce((public.qris_manual_info()->>'enabled')::boolean, false) is not true then raise exception 'QRIS_MANUAL_OFF'; end if;
  if p_amount is null or p_amount <> trunc(p_amount) or p_amount < 1000 or p_amount > 5000000 then raise exception 'WA_AMOUNT_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtextextended('wadep:' || uid::text, 0));
  if (select count(*) from public.wa_deposits where user_id = uid and method = 'qris' and status = 'waiting' and credited_at is null and claimed_at is null and expires_at > now()) >= 3 then
    raise exception 'WA_DEPOSIT_LIMIT';
  end if;
  a := p_amount::int;
  f := floor((a * 70 + 5000) / 10000.0)::int;
  -- kode unik 1-150 agar nominal bayar berbeda antar permintaan yang masih terbuka
  loop
    u := 1 + floor(random() * 150)::int;
    exit when not exists (select 1 from public.wa_deposits where method = 'qris' and status <> 'cancelled' and credited_at is null and total = a + f + u);
    n := n + 1; if n > 60 then raise exception 'SERVER_ERROR'; end if;
  end loop;
  n := 0;
  loop
    c := 'DEP-';
    for i in 1..6 loop c := c || substr(alpha, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.wa_deposits where code = c);
    n := n + 1; if n > 20 then raise exception 'SERVER_ERROR'; end if;
  end loop;
  insert into public.wa_deposits (code, user_id, amount, fee, total, method, unique_code) values (c, uid, a, f, a + f + u, 'qris', u) returning * into d;
  perform public.app_audit(uid, 'qris_deposit_create', d.id::text, jsonb_build_object('code', c, 'amount', a));
  return public._wa_dep_json(d);
end $$;

create or replace function public.claim_qris_paid(p_code text, p_note text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare d public.wa_deposits; note text := left(btrim(regexp_replace(coalesce(p_note,''), '[[:cntrl:]]', ' ', 'g')), 60);
begin
  select * into d from public.wa_deposits where code = upper(btrim(coalesce(p_code,''))) and user_id = (select auth.uid()) for update;
  if not found then raise exception 'WA_DEPOSIT_NOT_FOUND'; end if;
  if d.method <> 'qris' or d.status = 'cancelled' or d.credited_at is not null then raise exception 'WA_DEPOSIT_LOCKED'; end if;
  if d.claimed_at is null then
    update public.wa_deposits set claimed_at = now(), payer_note = nullif(note, '') where id = d.id returning * into d;
    perform public.app_audit(d.user_id, 'qris_deposit_claim', d.id::text, jsonb_build_object('code', d.code));
  end if;
  return public._wa_dep_json(d);
end $$;

create or replace function public.admin_confirm_qris_deposit(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := (select auth.uid()); d public.wa_deposits;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into d from public.wa_deposits where id = p_id for update;
  if not found then raise exception 'WA_DEPOSIT_NOT_FOUND'; end if;
  if d.method <> 'qris' or d.status = 'cancelled' then raise exception 'WA_DEPOSIT_LOCKED'; end if;
  if d.credited_at is null then
    insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
    values (d.user_id, 'credit', d.amount + d.unique_code, 'completed', 'qrisdep:' || d.id::text, 'Deposit QRIS ' || d.code);
    update public.wa_deposits set credited_at = now(), handled_by = uid, handled_at = now() where id = d.id returning * into d;
    perform public.app_audit(uid, 'qris_deposit_confirm', d.id::text, jsonb_build_object('code', d.code, 'credited', d.amount + d.unique_code));
  end if;
  return public._wa_dep_json(d);
end $$;

create or replace function public.admin_cancel_qris_deposit(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare uid uuid := (select auth.uid()); d public.wa_deposits;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into d from public.wa_deposits where id = p_id for update;
  if not found then raise exception 'WA_DEPOSIT_NOT_FOUND'; end if;
  if d.method <> 'qris' or d.credited_at is not null then raise exception 'WA_DEPOSIT_LOCKED'; end if;
  update public.wa_deposits set status = 'cancelled', handled_by = uid, handled_at = now() where id = d.id returning * into d;
  perform public.app_audit(uid, 'qris_deposit_cancel', d.id::text, jsonb_build_object('code', d.code));
  return public._wa_dep_json(d);
end $$;

create or replace function public.cancel_wa_deposit(p_code text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare d public.wa_deposits;
begin
  select * into d from public.wa_deposits where code = upper(btrim(coalesce(p_code,''))) and user_id = (select auth.uid()) for update;
  if not found then raise exception 'WA_DEPOSIT_NOT_FOUND'; end if;
  if d.voucher_id is not null or d.credited_at is not null or d.claimed_at is not null then raise exception 'WA_DEPOSIT_LOCKED'; end if;
  update public.wa_deposits set status = 'cancelled' where id = d.id returning * into d;
  return public._wa_dep_json(d);
end $$;

revoke all on function public.qris_manual_info(), public.admin_qris_set(boolean,text,text), public.create_qris_deposit(numeric), public.claim_qris_paid(text,text),
  public.admin_confirm_qris_deposit(uuid), public.admin_cancel_qris_deposit(uuid) from public, anon;
grant execute on function public.qris_manual_info(), public.admin_qris_set(boolean,text,text), public.create_qris_deposit(numeric), public.claim_qris_paid(text,text),
  public.admin_confirm_qris_deposit(uuid), public.admin_cancel_qris_deposit(uuid) to authenticated;

-- Bukti transfer wajib sebelum "Saya sudah bayar" (gambar JPEG hasil kompres di browser, maks ~450 KB, RLS tanpa policy).
create table if not exists public.deposit_proofs (
  deposit_id uuid primary key references public.wa_deposits(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  image text not null check (char_length(image) <= 450000 and image like 'data:image/jpeg;base64,/9j/%'),
  created_at timestamptz not null default now()
);
alter table public.deposit_proofs enable row level security;
-- fungsi claim_qris_paid(p_code, p_note, p_proof) dan admin_qris_proof(p_id): lihat migrasi qris_proof_required di Supabase.
