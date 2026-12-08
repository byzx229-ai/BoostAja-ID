-- =====================================================================
-- BoostAja.ID - deposit-setup.sql  (Deposit Dynamic QRIS)
-- Jalankan SEKALI di Supabase > SQL Editor. Aman dijalankan ulang.
-- Tidak menghapus tabel/data lama, tidak mematikan RLS, tidak memakai service_role di frontend.
--
-- Yang ditambahkan:
--   tabel baru  : deposit_settings, payment_events, admin_audit_log
--   kolom baru  : deposits (provider, biaya, QR, kedaluwarsa, dst), wallet_transactions.deposit_id
--   fungsi      : app_* (hanya dipanggil Edge Function lewat service_role),
--                 expire_my_deposits, admin_deposit_stats, admin_update_deposit_settings
--
-- Aturan uang:
--   * Saldo masuk = nominal deposit 100% (deposits.amount).
--   * Biaya layanan (fee_amount) ditambahkan ke tagihan QR: payable_amount = amount + fee_amount.
--   * Saldo hanya bertambah di app_process_payment_event, satu transaksi atomik,
--     dijaga indeks unik wallet_transactions.deposit_id dan payment_events(provider, event_id).
--   * Pelanggan dan admin TIDAK punya izin menulis ke deposits / wallet_transactions.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Pengaturan deposit (satu baris). Diubah admin hanya lewat admin_update_deposit_settings().
-- ---------------------------------------------------------------------
create table if not exists public.deposit_settings (
  id          boolean primary key default true check (id),
  min_amount  numeric not null default 1000 check (min_amount >= 1000),
  fee_percent numeric not null default 0.7  check (fee_percent >= 0 and fee_percent <= 5),
  ttl_minutes integer not null default 15   check (ttl_minutes between 5 and 120),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id)
);
insert into public.deposit_settings (id) values (true) on conflict (id) do nothing;

alter table public.deposit_settings enable row level security;
revoke all on table public.deposit_settings from anon, authenticated;
grant select on table public.deposit_settings to authenticated;

drop policy if exists boostaja_deposit_settings_read on public.deposit_settings;
create policy boostaja_deposit_settings_read on public.deposit_settings
  for select to authenticated using (true);


-- ---------------------------------------------------------------------
-- 2. Kolom tambahan di deposits (tabel lama dipakai, tidak dibuat ulang)
--    payment_reference (sudah ada, unik) = ID pesanan yang dikirim ke provider.
-- ---------------------------------------------------------------------
alter table public.deposits
  add column if not exists provider              text,
  add column if not exists provider_ref          text,
  add column if not exists fee_percent           numeric,
  add column if not exists fee_amount            numeric not null default 0 check (fee_amount >= 0),
  add column if not exists payable_amount        numeric,
  add column if not exists qr_string             text,
  add column if not exists qr_url                text,
  add column if not exists expires_at            timestamptz,
  add column if not exists paid_at               timestamptz,
  add column if not exists credited_at           timestamptz,
  add column if not exists wallet_transaction_id uuid,
  add column if not exists failure_reason        text,
  add column if not exists updated_at            timestamptz not null default now();

create unique index if not exists deposits_provider_ref_key
  on public.deposits (provider, provider_ref) where provider_ref is not null;
create index if not exists idx_deposits_status_created
  on public.deposits (status, created_at desc);

-- Satu deposit hanya boleh punya satu catatan saldo (penjaga anti-ganda tingkat database)
alter table public.wallet_transactions
  add column if not exists deposit_id uuid references public.deposits(id);
create unique index if not exists wallet_transactions_deposit_id_key
  on public.wallet_transactions (deposit_id) where deposit_id is not null;


-- ---------------------------------------------------------------------
-- 3. Log webhook / status provider (hanya service_role menulis, admin membaca)
-- ---------------------------------------------------------------------
create table if not exists public.payment_events (
  id              uuid primary key default gen_random_uuid(),
  provider        text not null,
  event_id        text not null,
  deposit_id      uuid references public.deposits(id),
  event_status    text,
  paid_amount     numeric,
  signature_valid boolean not null,
  result          text,
  payload         jsonb,
  received_at     timestamptz not null default now(),
  unique (provider, event_id)
);
create index if not exists idx_payment_events_deposit on public.payment_events (deposit_id);

alter table public.payment_events enable row level security;
revoke all on table public.payment_events from anon, authenticated;
grant select on table public.payment_events to authenticated;

drop policy if exists boostaja_payment_events_admin_select on public.payment_events;
create policy boostaja_payment_events_admin_select on public.payment_events
  for select to authenticated using (public.is_admin());


-- ---------------------------------------------------------------------
-- 4. Audit log tindakan admin (ditulis oleh fungsi, tidak oleh klien)
-- ---------------------------------------------------------------------
create table if not exists public.admin_audit_log (
  id         uuid primary key default gen_random_uuid(),
  admin_id   uuid not null references auth.users(id),
  action     text not null,
  target     text,
  details    jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_audit_log enable row level security;
revoke all on table public.admin_audit_log from anon, authenticated;
grant select on table public.admin_audit_log to authenticated;

drop policy if exists boostaja_audit_admin_select on public.admin_audit_log;
create policy boostaja_audit_admin_select on public.admin_audit_log
  for select to authenticated using (public.is_admin());


-- ---------------------------------------------------------------------
-- 5. Fungsi backend (hanya service_role / Edge Function)
-- ---------------------------------------------------------------------

-- 5a. Kedaluwarsa. Masa tenggang 5 menit setelah expires_at agar webhook yang terlambat
--     tetap bisa dikreditkan (QR sudah tidak bisa dibayar setelah expires_at di sisi provider).
create or replace function public.app_expire_deposits(p_user uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  update public.deposits
     set status = 'expired', updated_at = now()
   where status = 'pending'
     and expires_at is not null
     and expires_at < now() - interval '5 minutes'
     and (p_user is null or user_id = p_user);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- 5b. Buat deposit pending. Nominal divalidasi di sini (bukan di browser).
create or replace function public.app_create_deposit(p_user uuid, p_amount numeric)
returns public.deposits
language plpgsql
security definer
set search_path = public
as $$
declare
  s    public.deposit_settings;
  v_id uuid := gen_random_uuid();
  v_fee numeric;
  v_open integer;
  r    public.deposits;
begin
  if p_user is null then raise exception 'USER_REQUIRED'; end if;
  select * into s from public.deposit_settings where id;

  if p_amount is null or p_amount <> trunc(p_amount) then raise exception 'AMOUNT_INVALID'; end if;
  if p_amount < s.min_amount then raise exception 'AMOUNT_TOO_LOW'; end if;
  if p_amount > 1000000000 then raise exception 'AMOUNT_TOO_HIGH'; end if;

  perform public.app_expire_deposits(p_user);
  select count(*) into v_open from public.deposits
   where user_id = p_user and status = 'pending' and expires_at > now();
  if v_open >= 3 then raise exception 'TOO_MANY_PENDING'; end if;

  v_fee := round(p_amount * s.fee_percent / 100);

  insert into public.deposits
    (id, user_id, amount, payment_method, payment_reference, status,
     fee_percent, fee_amount, payable_amount, expires_at)
  values
    (v_id, p_user, p_amount, 'QRIS', 'DEP-' || replace(v_id::text, '-', ''), 'pending',
     s.fee_percent, v_fee, p_amount + v_fee, now() + make_interval(mins => s.ttl_minutes))
  returning * into r;
  return r;
end;
$$;

-- 5c. Simpan data QR dari provider
create or replace function public.app_attach_deposit_qr(
  p_deposit uuid, p_provider text, p_provider_ref text,
  p_qr_string text, p_qr_url text, p_expires_at timestamptz)
returns public.deposits
language plpgsql
security definer
set search_path = public
as $$
declare r public.deposits;
begin
  update public.deposits
     set provider = p_provider,
         provider_ref = p_provider_ref,
         qr_string = p_qr_string,
         qr_url = p_qr_url,
         expires_at = case when p_expires_at is not null and p_expires_at > now() then p_expires_at else expires_at end,
         updated_at = now()
   where id = p_deposit and status = 'pending' and provider_ref is null
   returning * into r;
  if not found then raise exception 'DEPOSIT_NOT_ATTACHABLE'; end if;
  return r;
end;
$$;

-- 5d. Tandai gagal (hanya jika belum punya referensi provider)
create or replace function public.app_fail_deposit(p_deposit uuid, p_reason text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.deposits
     set status = 'failed', failure_reason = left(coalesce(p_reason, ''), 300), updated_at = now()
   where id = p_deposit and status = 'pending' and provider_ref is null;
$$;

-- 5e. Inti sistem: memproses kejadian pembayaran dari provider. ATOMIK dan IDEMPOTEN.
--     Hasil: duplicate | invalid_signature | deposit_not_found | credited | already_paid |
--            amount_mismatch | paid_after_expired | paid_after_failed | expired | failed | ignored
create or replace function public.app_process_payment_event(
  p_provider text, p_event_id text, p_provider_ref text, p_status text,
  p_paid_amount numeric, p_payload jsonb, p_signature_valid boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event uuid;
  d public.deposits;
  v_tx uuid;
  v_result text;
begin
  if p_status is null or p_status not in ('pending', 'paid', 'expired', 'failed') then
    raise exception 'STATUS_INVALID';
  end if;

  insert into public.payment_events
    (provider, event_id, event_status, paid_amount, signature_valid, payload)
  values
    (p_provider, p_event_id, p_status, p_paid_amount, coalesce(p_signature_valid, false), p_payload)
  on conflict (provider, event_id) do nothing
  returning id into v_event;

  if v_event is null then
    return jsonb_build_object('result', 'duplicate');
  end if;

  if not coalesce(p_signature_valid, false) then
    update public.payment_events set result = 'invalid_signature' where id = v_event;
    return jsonb_build_object('result', 'invalid_signature');
  end if;

  select * into d from public.deposits
   where provider = p_provider and provider_ref = p_provider_ref
   for update;
  if not found then
    update public.payment_events set result = 'deposit_not_found' where id = v_event;
    return jsonb_build_object('result', 'deposit_not_found');
  end if;

  update public.payment_events set deposit_id = d.id where id = v_event;

  if p_status = 'paid' then
    if d.status = 'paid' then
      v_result := 'already_paid';
    elsif d.status = 'pending' then
      if p_paid_amount is distinct from d.payable_amount then
        v_result := 'amount_mismatch';      -- nominal tidak cocok: JANGAN kredit, biarkan untuk diperiksa
      else
        insert into public.wallet_transactions
          (user_id, transaction_type, amount, status, reference_id, description, deposit_id)
        values
          (d.user_id, 'credit', d.amount, 'completed', 'deposit:' || d.id,
           'Deposit QRIS #' || left(d.id::text, 8), d.id)
        returning id into v_tx;

        update public.deposits
           set status = 'paid', paid_at = now(), credited_at = now(),
               wallet_transaction_id = v_tx, updated_at = now()
         where id = d.id;
        v_result := 'credited';
      end if;
    else
      v_result := 'paid_after_' || d.status; -- dibayar setelah kedaluwarsa/gagal: tidak dikreditkan otomatis
    end if;
  elsif p_status = 'expired' then
    if d.status = 'pending' then
      update public.deposits set status = 'expired', updated_at = now() where id = d.id;
      v_result := 'expired';
    else
      v_result := 'ignored';
    end if;
  elsif p_status = 'failed' then
    if d.status = 'pending' then
      update public.deposits set status = 'failed', failure_reason = 'Ditolak provider', updated_at = now() where id = d.id;
      v_result := 'failed';
    else
      v_result := 'ignored';
    end if;
  else
    v_result := 'ignored';
  end if;

  update public.payment_events set result = v_result where id = v_event;
  return jsonb_build_object('result', v_result, 'deposit_id', d.id, 'user_id', d.user_id);
end;
$$;

revoke all on function public.app_expire_deposits(uuid) from public, anon, authenticated;
revoke all on function public.app_create_deposit(uuid, numeric) from public, anon, authenticated;
revoke all on function public.app_attach_deposit_qr(uuid, text, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.app_fail_deposit(uuid, text) from public, anon, authenticated;
revoke all on function public.app_process_payment_event(text, text, text, text, numeric, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.app_expire_deposits(uuid) to service_role;
grant execute on function public.app_create_deposit(uuid, numeric) to service_role;
grant execute on function public.app_attach_deposit_qr(uuid, text, text, text, text, timestamptz) to service_role;
grant execute on function public.app_fail_deposit(uuid, text) to service_role;
grant execute on function public.app_process_payment_event(text, text, text, text, numeric, jsonb, boolean) to service_role;


-- ---------------------------------------------------------------------
-- 6. Fungsi untuk pelanggan dan admin (membaca / pengaturan, bukan mengubah uang)
-- ---------------------------------------------------------------------

-- Pelanggan: menandai deposit miliknya yang sudah lewat waktu sebagai kedaluwarsa.
create or replace function public.expire_my_deposits()
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then return 0; end if;
  return public.app_expire_deposits((select auth.uid()));
end;
$$;
revoke all on function public.expire_my_deposits() from public, anon;
grant execute on function public.expire_my_deposits() to authenticated;

-- Admin: statistik deposit (zona waktu Asia/Jakarta). Hanya admin; tidak mengubah status pembayaran.
create or replace function public.admin_deposit_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day   timestamptz := date_trunc('day',   now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_month timestamptz := date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  r jsonb;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  perform public.app_expire_deposits(null);

  select jsonb_build_object(
    'today_total',    coalesce(sum(amount)     filter (where status = 'paid' and paid_at >= v_day), 0),
    'month_total',    coalesce(sum(amount)     filter (where status = 'paid' and paid_at >= v_month), 0),
    'today_fee',      coalesce(sum(fee_amount) filter (where status = 'paid' and paid_at >= v_day), 0),
    'month_fee',      coalesce(sum(fee_amount) filter (where status = 'paid' and paid_at >= v_month), 0),
    'paid_count',     count(*) filter (where status = 'paid'),
    'pending_count',  count(*) filter (where status = 'pending'),
    'expired_count',  count(*) filter (where status = 'expired'),
    'failed_count',   count(*) filter (where status = 'failed'),
    'credited_total', coalesce(sum(amount)     filter (where status = 'paid'), 0),
    'fee_total',      coalesce(sum(fee_amount) filter (where status = 'paid'), 0),
    'review_count',   (select count(*) from public.payment_events
                        where result in ('amount_mismatch', 'paid_after_expired', 'paid_after_failed'))
  ) into r
  from public.deposits;
  return r;
end;
$$;
revoke all on function public.admin_deposit_stats() from public, anon;
grant execute on function public.admin_deposit_stats() to authenticated;

-- Admin: ubah minimal deposit, persentase biaya, masa berlaku QR. Berlaku untuk deposit BARU saja.
create or replace function public.admin_update_deposit_settings(p_min numeric, p_fee numeric, p_ttl integer)
returns public.deposit_settings
language plpgsql
security definer
set search_path = public
as $$
declare
  old public.deposit_settings;
  r   public.deposit_settings;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_min is null or p_min <> trunc(p_min) or p_min < 1000 then raise exception 'MIN_INVALID'; end if;
  if p_fee is null or p_fee < 0 or p_fee > 5 then raise exception 'FEE_INVALID'; end if;
  if p_ttl is null or p_ttl < 5 or p_ttl > 120 then raise exception 'TTL_INVALID'; end if;

  select * into old from public.deposit_settings where id;
  update public.deposit_settings
     set min_amount = p_min, fee_percent = p_fee, ttl_minutes = p_ttl,
         updated_at = now(), updated_by = (select auth.uid())
   where id
   returning * into r;

  insert into public.admin_audit_log (admin_id, action, target, details)
  values ((select auth.uid()), 'update_deposit_settings', 'deposit_settings',
          jsonb_build_object(
            'old', jsonb_build_object('min_amount', old.min_amount, 'fee_percent', old.fee_percent, 'ttl_minutes', old.ttl_minutes),
            'new', jsonb_build_object('min_amount', r.min_amount, 'fee_percent', r.fee_percent, 'ttl_minutes', r.ttl_minutes)));
  return r;
end;
$$;
revoke all on function public.admin_update_deposit_settings(numeric, numeric, integer) from public, anon;
grant execute on function public.admin_update_deposit_settings(numeric, numeric, integer) to authenticated;


-- ---------------------------------------------------------------------
-- 7. Perbaikan keamanan dari pemindai Supabase (temuan Tahap 1)
--    Fungsi trigger tidak perlu bisa dipanggil lewat API; is_admin() hanya untuk yang login.
-- ---------------------------------------------------------------------
revoke execute on function public.orders_status_only()   from public, anon, authenticated;
revoke execute on function public.protect_profile_role() from public, anon, authenticated;
revoke execute on function public.is_admin()             from public, anon;
grant  execute on function public.is_admin()             to authenticated;


-- ---------------------------------------------------------------------
-- 8. PEMERIKSAAN (jalankan satu per satu, tidak mengubah apa pun)
-- ---------------------------------------------------------------------
-- a. select * from public.deposit_settings;
-- b. Deposit yang perlu diperiksa manual (dibayar tapi tidak dikreditkan otomatis):
--    select e.received_at, e.result, e.paid_amount, d.id, d.payable_amount, d.status
--      from public.payment_events e join public.deposits d on d.id = e.deposit_id
--     where e.result in ('amount_mismatch', 'paid_after_expired', 'paid_after_failed');
-- c. Cek saldo tidak ganda: harus 0 baris
--    select deposit_id, count(*) from public.wallet_transactions
--     where deposit_id is not null group by 1 having count(*) > 1;
