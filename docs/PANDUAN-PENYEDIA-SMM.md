# Panduan Penghubung Panel Penyedia (SMM Indonesia API v2)

## Cara kerja
1. Pelanggan memesan di situs. Saldo dipotong dan pesanan dibuat oleh database (anti double order tetap berlaku).
2. Browser memanggil Edge Function `smm-provider` (aksi `forward`). Fungsi itu mengirim pesanan ke panel penyedia (`action=add`) memakai kunci API dari Supabase Secrets.
3. Status pesanan disinkronkan dari penyedia (`action=status`) saat pelanggan membuka Riwayat atau saat Owner menekan "Sinkronkan Pesanan". Perubahan status memakai fungsi database yang sama dengan admin, jadi cooldown In Progress 20 menit dan refund otomatis ikut bekerja.
4. Tombol Refill di Riwayat memanggil `action=refill` (hanya pesanan Completed, satu kali).

## Pemasangan (sekali saja)
1. Supabase > Project BoostAja-ID > Edge Functions > Secrets > tambah:
   - `SMM_API_KEY` = API key dari halaman profil panel penyedia (jangan kirim ke chat).
   - `SMM_API_URL` (opsional) = `https://smmindonesia.com/api/v2` (sudah bawaan).
2. Edge Function `smm-provider` dan migrasi `provider_link` sudah terpasang.
3. Unggah file situs yang baru ke GitHub (`index.html`, `script.js`, `supabase.js`).
4. Login sebagai Owner > Kelola Layanan > kartu "Penyedia" > Cek Saldo Penyedia (memastikan kunci benar).
5. "Impor Layanan": isi markup (%), pilih layanan, impor. Layanan masuk NONAKTIF; periksa harga lalu aktifkan.

## Aturan keamanan yang dipakai
- Kunci API hanya di server, tidak pernah ke browser, log, atau audit.
- Satu pesanan hanya bisa dikirim sekali (klaim atomik). Jika jaringan putus saat mengirim, pesanan ditandai "TIDAK PASTI" dan TIDAK dikirim ulang otomatis; cek manual di panel penyedia (kolom `provider_error`).
- Penyedia menolak jelas (mis. link tidak valid): pesanan Failed dan dana dikembalikan penuh, sekali.
- Saldo penyedia kurang: pesanan tetap Pending dan dicoba lagi saat Owner menekan Sinkronkan.
- Layanan tanpa `provider_service_id` (dibuat manual) tidak dikirim otomatis; ditangani manual seperti sebelumnya.

## Belum dibuat
- Pembatalan pesanan ke penyedia (`action=cancel`) dan sinkron otomatis terjadwal (saat ini saat dibuka/ditekan).
- Metode HTTP dokumentasi tidak terlihat jelas; dipakai POST form (standar API v2). Jika penyedia menolak, kabari saya.
