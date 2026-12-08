# Panduan Deposit Dynamic QRIS - BoostAja.ID

Status per 8 Desember 2026: kode, database, dan Edge Function sudah terpasang.
**Pembayaran sungguhan BELUM aktif** karena provider payment gateway belum dipilih dan belum ada akun merchant.
Selama itu, tombol Buat Deposit menjawab "Deposit otomatis belum diaktifkan" dan tidak membuat QR atau saldo apa pun.

## Alur uang (ringkas)
1. Pelanggan mengisi nominal (minimal Rp1.000). Biaya layanan 0,7% ditambahkan ke tagihan.
   Contoh: deposit Rp10.000 -> QR Rp10.070 -> saldo masuk Rp10.000.
2. Edge Function `deposit` (action create) memanggil fungsi database `app_create_deposit` (nominal divalidasi di server), lalu meminta QRIS ke provider lewat adapter.
3. Provider mengirim webhook ke `/functions/v1/deposit/webhook`. Adapter memverifikasi tanda tangan.
4. Fungsi database `app_process_payment_event` (atomik dan idempoten) memeriksa nominal = jumlah tagihan, lalu menulis satu baris `wallet_transactions` (credit) dan menandai deposit `paid`.
5. Saldo = jumlah `wallet_transactions` berstatus completed (fungsi `get_my_balance`).

Penjaga anti-ganda: `payment_events (provider, event_id)` unik, dan `wallet_transactions.deposit_id` unik.
Kasus yang TIDAK dikreditkan otomatis (dicatat dan muncul sebagai peringatan di Kelola Deposit): nominal tidak cocok, dibayar setelah kedaluwarsa, dibayar setelah gagal.

## Yang sudah terpasang di Supabase (proyek BoostAja-ID)
- Migration `deposit_qris_setup` (isi sama dengan `deposit-setup.sql`).
- Edge Function `deposit` (verify_jwt dimatikan karena rute webhook dipanggil provider; rute pelanggan memeriksa token login sendiri).

## Yang HARUS Anda lakukan sebelum deposit sungguhan aktif
1. Pilih provider yang mendukung Dynamic QRIS, punya API resmi, webhook, cek status, dan nominal bebas. Buat akun merchant dan selesaikan verifikasinya.
2. Kirim ke Claude: nama provider, link dokumentasi API resminya, dan format webhook-nya. Adapter ditulis dari dokumentasi itu (lihat `PROVIDER-ADAPTER.md`). Tidak ada API yang boleh ditebak.
3. Isi Secret di Supabase > Edge Functions > Secrets (HP: Chrome, mode desktop):
   - `PAYMENT_PROVIDER` = nama provider (kunci di providers.ts)
   - kunci API provider (nama persisnya sesuai adapter)
   - opsional `ALLOWED_ORIGINS` (bawaan: https://boostaja.my.id, https://www.boostaja.my.id, dan https://byzx229-ai.github.io)
4. Pasang URL webhook di dashboard provider:
   `https://jsdzluohrqamadoyzszy.supabase.co/functions/v1/deposit/webhook`
5. Uji di sandbox provider dulu. Jangan memakai kunci produksi sebelum semua uji lulus.

## Pengujian satu per satu (sandbox)
1. Login pelanggan -> Deposit -> isi 999 -> harus ditolak (minimal Rp1.000).
2. Isi 1000 -> ringkasan: biaya 7, total 1.007, saldo masuk 1.000 -> Buat QRIS.
3. QR muncul, countdown berjalan, status "Menunggu pembayaran", saldo belum berubah.
4. Bayar di sandbox sesuai nominal QR -> status menjadi Berhasil, saldo bertambah tepat Rp1.000.
5. Kirim ulang webhook yang sama dari dashboard provider -> saldo tidak bertambah lagi (cek `payment_events.result = duplicate`).
6. Buat deposit lalu biarkan lewat batas waktu -> status Kedaluwarsa, saldo tidak bertambah.
7. Kirim webhook dengan tanda tangan salah -> ditolak 401, saldo tidak berubah.
8. Login pelanggan lain -> tidak melihat deposit orang lain.
9. Login admin -> Kelola Deposit: statistik, daftar, filter, pengaturan; tidak ada tombol mengubah status pembayaran.

## Pemeriksaan di SQL Editor (tidak mengubah apa pun)
```sql
select * from public.deposit_settings;
select e.received_at, e.result, e.paid_amount, d.id, d.payable_amount, d.status
  from public.payment_events e join public.deposits d on d.id = e.deposit_id
 where e.result in ('amount_mismatch','paid_after_expired','paid_after_failed');
select deposit_id, count(*) from public.wallet_transactions
 where deposit_id is not null group by 1 having count(*) > 1;   -- harus 0 baris
```

## Checklist aktivasi produksi
- [ ] Akun merchant provider disetujui
- [ ] Adapter provider ditulis dari dokumentasi resmi dan lulus uji sandbox (poin 1-9 di atas)
- [ ] Secret produksi diisi di Supabase (bukan di file mana pun)
- [ ] URL webhook produksi dipasang di dashboard provider
- [ ] Satu deposit nominal kecil sungguhan (Rp1.000) berhasil masuk saldo satu kali
- [ ] Batas minimum QRIS provider dicek (jika lebih tinggi dari Rp1.000, naikkan minimal deposit di Kelola Deposit)
- [ ] Proteksi password bocor diaktifkan: Supabase > Authentication > Providers/Password
- [ ] Alamat situs GitHub Pages ada di Authentication > URL Configuration > Redirect URLs
- [ ] Ada rencana memeriksa daftar "perlu diperiksa manual" secara rutin

## Catatan jujur
- Biaya layanan 0,7% adalah biaya platform yang Anda tetapkan, bukan biaya merchant provider. Biaya merchant sebenarnya (MDR) tidak dicatat per transaksi; itu ada di laporan settlement provider.
- Deposit yang dibayar setelah QR kedaluwarsa tidak dikreditkan otomatis. Pelanggan sudah membayar, jadi admin perlu menanganinya lewat provider (refund) atau kebijakan sendiri.
- Tampilan QR memakai pustaka `qrcode-generator` dari CDN jsDelivr (versi dipatok 1.4.4). Isi QR berasal dari provider.
