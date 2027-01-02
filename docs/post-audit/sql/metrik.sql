-- Metrik BoostAja.ID (Bagian 9). Tempel di Supabase > SQL Editor. Hanya SELECT.
-- 9.1a Pesanan dan omzet per hari (30 hari)
select created_at::date as hari, count(*) as pesanan, coalesce(sum(total_price),0) as nilai_pesanan
from public.orders where created_at > now() - interval '30 days' group by 1 order by 1 desc;

-- 9.1b Rata-rata nilai pesanan (target > Rp20.000), 30 hari
select round(avg(total_price)) as rata_rata_order from public.orders where created_at > now() - interval '30 days';

-- 9.1c Konversi deposit (target > 60%): deposit QRIS yang dikredit / semua yang dibuat, 30 hari
select count(*) as dibuat, count(*) filter (where credited_at is not null) as dikredit,
       round(100.0 * count(*) filter (where credited_at is not null) / nullif(count(*),0)) as persen_konversi
from public.wa_deposits where method = 'qris' and created_at > now() - interval '30 days';

-- 9.2a Registrasi per hari (14 hari)
select created_at::date as hari, count(*) as daftar from public.profiles
where created_at > now() - interval '14 days' group by 1 order by 1 desc;

-- 9.2b Order pertama < 24 jam setelah daftar (pengguna yang mendaftar 7-60 hari lalu)
with u as (select id, created_at from public.profiles where role = 'customer' and created_at between now() - interval '60 days' and now() - interval '7 days'),
f as (select o.user_id, min(o.created_at) as first_order from public.orders o group by 1)
select count(*) as pengguna, count(f.user_id) as pernah_order,
       count(*) filter (where f.first_order <= u.created_at + interval '24 hours') as order_pertama_24j,
       round(100.0 * count(*) filter (where f.first_order <= u.created_at + interval '24 hours') / nullif(count(*),0)) as persen_24j
from u left join f on f.user_id = u.id;

-- 9.2c Retensi 7 hari (target > 30%): dari pengguna yang sudah pernah order, berapa yang order lagi dalam 7 hari sesudah order pertama
with f as (select user_id, min(created_at) as first_order from public.orders group by 1 having min(created_at) < now() - interval '7 days')
select count(*) as pelanggan, count(*) filter (where exists (
  select 1 from public.orders o where o.user_id = f.user_id and o.created_at > f.first_order + interval '1 minute' and o.created_at <= f.first_order + interval '7 days')) as order_lagi,
  round(100.0 * count(*) filter (where exists (
  select 1 from public.orders o where o.user_id = f.user_id and o.created_at > f.first_order + interval '1 minute' and o.created_at <= f.first_order + interval '7 days')) / nullif(count(*),0)) as persen_retensi
from f;

-- 9.3 Operasional 30 hari: berhasil (> 95%), refund (< 5%), macet (< 1%)
select count(*) as pesanan,
  round(100.0 * count(*) filter (where status = 'completed') / nullif(count(*) filter (where status in ('completed','failed','cancelled','partial')),0)) as persen_berhasil,
  round(100.0 * count(*) filter (where refunded_at is not null) / nullif(count(*),0)) as persen_refund,
  round(100.0 * count(*) filter (where status in ('pending','processing','in_progress') and created_at < now() - interval '24 hours') / nullif(count(*),0), 1) as persen_macet_24j
from public.orders where created_at > now() - interval '30 days';

-- 9.4 Penyedia: berhasil dan waktu proses rata-rata (pesanan yang sudah sampai penyedia), 30 hari
select count(*) as dikirim_ke_penyedia,
  round(100.0 * count(*) filter (where status = 'completed') / nullif(count(*) filter (where status in ('completed','failed','cancelled','partial')),0)) as persen_berhasil,
  round(avg(extract(epoch from (completed_at - created_at)) / 60) filter (where status = 'completed' and completed_at is not null)) as rata_menit_selesai
from public.orders where provider_order_id is not null and created_at > now() - interval '30 days';

-- 9.5 Deposit pending (target < 5%), 30 hari: menunggu dan sudah lewat batas waktu tanpa dibayar
select count(*) as dibuat, count(*) filter (where status = 'waiting' and credited_at is null and expires_at < now()) as kedaluwarsa_belum_bayar,
  round(100.0 * count(*) filter (where status = 'waiting' and credited_at is null and expires_at < now()) / nullif(count(*),0)) as persen
from public.wa_deposits where created_at > now() - interval '30 days';
-- Catatan: error rate halaman dan login gagal tidak tersimpan di database; lihat Supabase > Logs > Auth dan Edge Functions.
