# Deposit QRIS lewat GoPay Merchant sendiri (provider "gopay-bridge")

Status: kode, database, dan Edge Function `deposit` sudah terpasang. **Belum aktif**: selama secret `PAYMENT_PROVIDER` kosong,
tombol Buat QRIS tetap menjawab "Deposit otomatis belum diaktifkan". Jangan aktifkan sebelum semua uji di bawah lulus.
Tidak ada API GoPay yang dipakai atau ditebak. Konfirmasi bayar = notifikasi "pembayaran diterima" di HP merchant yang diteruskan ke website.

## Alur
1. Pelanggan isi nominal. Server mengubah QRIS statis milik kamu menjadi QRIS dinamis bernominal (tag 54, CRC dihitung ulang).
2. Nominal dibuat UNIK untuk setiap deposit yang sedang menunggu (selisih Rp0-99, masuk ke biaya layanan; saldo yang masuk tetap sebesar nominal deposit).
   Contoh: deposit Rp10.000, biaya 0,7% = 70, QR = Rp10.070 sampai Rp10.169 bila ada deposit lain menunggu dengan nominal sama.
3. Pelanggan scan dan bayar. HP merchant menerima notifikasi.
4. Aplikasi pembaca notifikasi di HP merchant mengirim isi notifikasi ke `https://jsdzluohrqamadoyzszy.supabase.co/functions/v1/deposit/webhook`.
5. Server memeriksa rahasia, mengambil nominal dari teks, mencari TEPAT SATU deposit menunggu dengan nominal itu, lalu mengkredit saldo
   lewat `app_process_payment_event` (atomik, idempoten, nominal harus sama persis). Halaman Deposit pelanggan berubah menjadi Berhasil.
Kasus yang tidak dikreditkan otomatis dan muncul di Kelola Deposit: nominal tidak cocok, dua deposit nominal sama, dibayar setelah kedaluwarsa.

## Langkah kamu (semua dari HP Android)
1. Ambil QRIS statis: aplikasi GoPay Merchant, menu QRIS, simpan/screenshot kode QR toko. Buka dengan aplikasi pemindai QR yang bisa menyalin teks.
   Teksnya panjang dan diawali `000201`. Itu RAHASIA TOKO: jangan kirim di chat, jangan taruh di GitHub.
2. Supabase, Edge Functions, Secrets (Chrome mode desktop). Isi tiga secret:
   - `QRIS_STATIC` = teks QRIS statis di atas
   - `BRIDGE_SECRET` = kata acak panjang buatanmu (minimal 32 karakter)
   - `PAYMENT_PROVIDER` = `gopay-bridge`  (isi TERAKHIR, ini yang mengaktifkan)
   - opsional `BRIDGE_KEYWORDS` = kata kunci notifikasi pembayaran, pisah dengan `|` (bawaan: `pembayaran|diterima|masuk|received|payment`)
3. Pasang MacroDroid (atau Tasker) di HP merchant:
   - Pemicu: Notifikasi Diterima, aplikasi GoPay Merchant saja.
   - Aksi: HTTP Request, metode POST, URL webhook di atas.
   - Header: `Content-Type: application/json` dan `x-bridge-token: ` diikuti BRIDGE_SECRET kamu.
   - Isi (JSON): `{"title":"<judul notifikasi>","text":"<isi notifikasi>","id":"<id notifikasi bila ada>"}`
     (pakai tombol magic text {} di MacroDroid untuk judul dan isi notifikasi).
   - Matikan penghematan baterai untuk MacroDroid dan GoPay Merchant, biarkan data/WiFi aktif.
4. Kirim ke saya screenshot satu notifikasi pembayaran asli dari GoPay Merchant (tutup nama pembayar). Saya cek apakah kata kunci dan
   pembacaan nominalnya cocok. Format notifikasi tidak saya tebak.

## Uji berurutan
1. Deposit Rp1.000 -> QR muncul, nominal akhir Rp1.007-Rp1.106, status Menunggu.
2. Scan dan bayar sesuai nominal QR dari HP lain -> status jadi Berhasil dalam beberapa detik, saldo naik tepat Rp1.000, satu kali.
3. Kirim ulang notifikasi yang sama -> saldo tidak bertambah (event duplikat).
4. Bayar nominal salah -> tidak dikreditkan, muncul di Kelola Deposit.
5. Webhook tanpa/dengan token salah -> ditolak 401.

## Batasan yang perlu kamu tahu
- Bergantung HP merchant: harus menyala, ada internet, dan notifikasi tidak diblokir. Jika mati, deposit tetap Menunggu lalu Kedaluwarsa; pembayaran yang masuk belakangan tidak otomatis dikreditkan (cek manual di Kelola Deposit).
- Siapa pun yang tahu BRIDGE_SECRET bisa memalsukan pembayaran. Simpan hanya di Supabase dan di MacroDroid. Bila bocor, ganti segera.
- Pembayaran bernominal sama dari sumber lain (bukan deposit) bisa salah dicocokkan; nominal unik dan batas waktu 15 menit mengurangi risiko itu, tidak menghilangkannya.
- Kirim WhatsApp otomatis ke pelanggan memerlukan WhatsApp Business API resmi (Meta). Tidak dibuat di sini; pelanggan mendapat konfirmasi langsung di halaman Deposit.
- Jangan klaim siap produksi sebelum uji 1-5 lulus dengan uang sungguhan nominal kecil.
