-- =====================================================================
-- BoostAja.ID - admin-setup.sql
-- Jalankan SEKALI di Supabase > SQL Editor (tempel seluruh isi, tekan Run).
-- Aman dijalankan ulang. TIDAK membuat tabel baru, TIDAK mematikan RLS,
-- TIDAK memakai service_role. Hanya memakai 5 tabel yang sudah ada:
-- profiles, services, orders, wallet_transactions, deposits.
--
-- Isi:
--   1. is_admin()            : cek apakah pengguna login adalah admin
--   2. Trigger pengaman      : pelanggan tidak bisa menjadikan dirinya admin
--                              dan tidak bisa mengubah isi pesanan (hanya status, oleh admin)
--   3. Policy RLS            : akses baca/ubah untuk admin + akses baca data milik sendiri
--   4. get_my_balance()      : saldo pelanggan dihitung di server dari wallet_transactions
--
-- Pelanggan TIDAK diberi izin menulis pesanan, deposit, atau transaksi.
-- Itu sengaja: semua yang menyangkut uang harus lewat backend aman (Tahap 7).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Fungsi pemeriksa admin
--    security definer agar tidak terjadi putaran RLS saat membaca profiles.
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;


-- ---------------------------------------------------------------------
-- 2a. Pengaman kolom role di profiles
--     Hanya admin yang boleh mengubah role atau membuat profil ber-role admin.
--     Dari SQL Editor / service role (auth.uid() kosong) tetap diizinkan,
--     itulah cara membuat admin pertama (lihat bagian 5).
-- ---------------------------------------------------------------------
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      if new.role = 'admin' then
        raise exception 'Tidak diizinkan membuat profil admin' using errcode = '42501';
      end if;
    elsif new.role is distinct from old.role then
      raise exception 'Perubahan role tidak diizinkan' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists boostaja_protect_profile_role on public.profiles;
create trigger boostaja_protect_profile_role
  before insert or update on public.profiles
  for each row execute function public.protect_profile_role();


-- ---------------------------------------------------------------------
-- 2b. Pengaman tabel orders: dari aplikasi hanya kolom status yang boleh berubah.
--     Harga, jumlah, target, dan pemilik pesanan tidak bisa diubah lewat klien.
--     Backend aman (service role, auth.uid() kosong) tidak dibatasi.
-- ---------------------------------------------------------------------
create or replace function public.orders_status_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is not null then
    if (new.id, new.user_id, new.service_id, new.target_url, new.quantity,
        new.unit_price, new.total_price, new.created_at)
       is distinct from
       (old.id, old.user_id, old.service_id, old.target_url, old.quantity,
        old.unit_price, old.total_price, old.created_at) then
      raise exception 'Hanya status pesanan yang boleh diubah' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists boostaja_orders_status_only on public.orders;
create trigger boostaja_orders_status_only
  before update on public.orders
  for each row execute function public.orders_status_only();


-- ---------------------------------------------------------------------
-- 3. Policy RLS (bersifat menambah; policy lama Anda tidak dihapus.
--    Semua policy berawalan "boostaja_" sehingga mudah dikenali.)
-- ---------------------------------------------------------------------

-- profiles ------------------------------------------------------------
drop policy if exists boostaja_profiles_self_select on public.profiles;
create policy boostaja_profiles_self_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists boostaja_profiles_self_update on public.profiles;
create policy boostaja_profiles_self_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists boostaja_profiles_admin_select on public.profiles;
create policy boostaja_profiles_admin_select on public.profiles
  for select to authenticated
  using (public.is_admin());

drop policy if exists boostaja_profiles_admin_update on public.profiles;
create policy boostaja_profiles_admin_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- services ------------------------------------------------------------
-- Katalog publik: semua orang hanya melihat layanan yang aktif.
drop policy if exists boostaja_services_public_read on public.services;
create policy boostaja_services_public_read on public.services
  for select to anon, authenticated
  using (is_active = true);

-- Admin: tambah, ubah, hapus, dan melihat semua layanan (termasuk nonaktif).
drop policy if exists boostaja_services_admin_all on public.services;
create policy boostaja_services_admin_all on public.services
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- orders --------------------------------------------------------------
drop policy if exists boostaja_orders_own_select on public.orders;
create policy boostaja_orders_own_select on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists boostaja_orders_admin_select on public.orders;
create policy boostaja_orders_admin_select on public.orders
  for select to authenticated
  using (public.is_admin());

drop policy if exists boostaja_orders_admin_update on public.orders;
create policy boostaja_orders_admin_update on public.orders
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- wallet_transactions (hanya baca; penulisan lewat backend aman) ---------
drop policy if exists boostaja_wallet_own_select on public.wallet_transactions;
create policy boostaja_wallet_own_select on public.wallet_transactions
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists boostaja_wallet_admin_select on public.wallet_transactions;
create policy boostaja_wallet_admin_select on public.wallet_transactions
  for select to authenticated
  using (public.is_admin());

-- deposits (hanya baca; persetujuan deposit lewat backend aman) ----------
drop policy if exists boostaja_deposits_own_select on public.deposits;
create policy boostaja_deposits_own_select on public.deposits
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists boostaja_deposits_admin_select on public.deposits;
create policy boostaja_deposits_admin_select on public.deposits
  for select to authenticated
  using (public.is_admin());


-- ---------------------------------------------------------------------
-- 4. Saldo pelanggan, dihitung di server dari wallet_transactions milik sendiri.
--    credit dan refund menambah, debit mengurangi. Hanya transaksi yang
--    statusnya selesai yang dihitung. SESUAIKAN daftar status di bawah jika
--    di tabel Anda memakai kata lain (lihat query pemeriksaan di bagian 6).
--    security invoker: RLS tetap berlaku, pelanggan hanya bisa menghitung miliknya.
--    Fungsi ini hanya untuk TAMPILAN. Backend pemesanan tetap wajib memeriksa
--    saldo sendiri sebelum memotong.
-- ---------------------------------------------------------------------
create or replace function public.get_my_balance()
returns numeric
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(sum(
    case
      when transaction_type in ('credit', 'refund') then abs(amount)
      when transaction_type = 'debit'               then -abs(amount)
      else 0
    end
  ), 0)
  from public.wallet_transactions
  where user_id = (select auth.uid())
    and status in ('success', 'completed', 'paid');
$$;

revoke all on function public.get_my_balance() from public;
grant execute on function public.get_my_balance() to authenticated;


-- ---------------------------------------------------------------------
-- 5. ADMIN PERTAMA (jalankan terpisah, setelah mengganti emailnya)
--    Hapus tanda "--" di depan, ganti email dengan email akun Anda yang
--    sudah terdaftar dan terverifikasi, lalu Run.
--    Dari SQL Editor, trigger pengaman mengizinkan perubahan ini.
-- ---------------------------------------------------------------------
-- update public.profiles
--    set role = 'admin'
--  where id = (select id from auth.users where email = 'EMAIL_ADMIN_ANDA@contoh.com');


-- ---------------------------------------------------------------------
-- 6. PEMERIKSAAN (jalankan satu per satu, tidak mengubah apa pun)
-- ---------------------------------------------------------------------
-- a. Nilai status/jenis yang dipakai di data Anda (untuk menyesuaikan get_my_balance):
--    select status, transaction_type, count(*) from public.wallet_transactions group by 1, 2;
-- b. Aturan nilai status pesanan:
--    select conname, pg_get_constraintdef(oid) from pg_constraint
--     where conrelid = 'public.orders'::regclass and contype = 'c';
-- c. Daftar policy yang aktif:
--    select tablename, policyname, cmd, roles from pg_policies
--     where schemaname = 'public' order by tablename, policyname;
-- d. Siapa saja admin:
--    select id, full_name, role from public.profiles where role = 'admin';
