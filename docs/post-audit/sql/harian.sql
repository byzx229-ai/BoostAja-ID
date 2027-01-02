-- Cek harian BoostAja.ID. Tempel di Supabase > SQL Editor > Run. Hanya membaca data (SELECT).
-- 1) Deposit QRIS yang sudah diklaim dibayar tapi belum dikonfirmasi > 10 menit
select code, amount + unique_code as nominal_transfer, claimed_at, payer_note
from public.wa_deposits
where method = 'qris' and claimed_at is not null and credited_at is null and status <> 'cancelled'
  and claimed_at < now() - interval '10 minutes'
order by claimed_at;

-- 2) Pesanan macet > 24 jam (belum selesai/gagal)
select left(id::text, 8) as kode, status, created_at, provider_status, left(coalesce(provider_error, ''), 80) as catatan_provider
from public.orders
where status in ('pending', 'processing', 'in_progress') and created_at < now() - interval '24 hours'
order by created_at;

-- 3) Pesanan bertanda "TIDAK PASTI" (jaringan ke penyedia bermasalah): cek manual di panel penyedia, jangan kirim ulang
select left(id::text, 8) as kode, created_at, left(provider_error, 120) as catatan
from public.orders
where provider_error like 'TIDAK PASTI%' and provider_order_id is null and status = 'pending'
order by created_at;

-- 4) Tiket belum dibalas > 2 jam
select left(id::text, 8) as kode, subject, updated_at
from public.tickets
where status = 'open' and updated_at < now() - interval '2 hours'
order by updated_at;

-- 5) Ringkasan 7 hari: tingkat berhasil dan refund
select count(*) as pesanan,
       count(*) filter (where status = 'completed') as selesai,
       count(*) filter (where status in ('failed', 'cancelled')) as gagal_batal,
       count(*) filter (where status = 'partial') as partial,
       round(100.0 * count(*) filter (where status = 'completed')
             / nullif(count(*) filter (where status in ('completed','failed','cancelled','partial')), 0)) as persen_berhasil,
       coalesce(sum(refunded_amount), 0) as total_refund
from public.orders where created_at > now() - interval '7 days';

-- 6) Pesanan belum diteruskan ke penyedia > 1 jam (biasanya saldo penyedia habis): isi saldo penyedia, pesanan dicoba lagi otomatis
select left(id::text, 8) as kode, status, created_at, left(coalesce(provider_error, ''), 90) as catatan
from public.orders where status in ('pending','processing') and provider_order_id is null and created_at < now() - interval '1 hour'
order by created_at;

-- 7) Kapan sinkron status penyedia terakhir jalan (sinkron dipicu saat panel/halaman pesanan dibuka, belum terjadwal)
select max(provider_synced_at) as sinkron_terakhir, now() - max(provider_synced_at) as umur from public.orders;
