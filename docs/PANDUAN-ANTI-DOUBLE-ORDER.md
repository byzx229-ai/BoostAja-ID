# Panduan Anti Double Order, Informasi Pemesanan, dan Refund

## 1. Cara kerja
Semua aturan dijalankan oleh database Supabase, bukan oleh browser.

- Pesanan hanya dibuat lewat fungsi `create_order` (browser tidak bisa menulis tabel `orders` atau mengubah statusnya).
- Satu pelanggan diproses satu per satu (kunci per pelanggan), jadi dua permintaan bersamaan tidak bisa lolos.
- Target dinormalisasi: `https://www.instagram.com/Nama/?igsh=x`, `m.instagram.com/nama`, dan `instagram.com/nama/` dianggap sama. `youtu.be/ID` sama dengan `youtube.com/watch?v=ID`.
- Kunci berlaku per pelanggan + target (bukan antar pelanggan).
- Waktu memakai jam database. Hitung mundur di browser hanya tampilan; saat nol, browser bertanya ulang ke server.

| Status pesanan | Perilaku |
|---|---|
| Pending, Processing | Terkunci sampai status berubah |
| In Progress | Terkunci 20 menit sejak pertama kali menjadi In Progress. Setelah itu BOLEH memesan lagi walau masih In Progress. Waktu mulai tidak diulang oleh refresh/login |
| Completed | Cooldown Completed (default 24 jam, bisa diatur Owner, bisa per layanan) |
| Partial | Cooldown Partial (default 24 jam, diatur Owner) |
| Canceled / Failed | Terkunci sampai refund tercatat (otomatis saat admin mengubah status), lalu terbuka |
| Refill Processing | Terkunci tanpa batas waktu, walau 20 menit lewat |

## 2. Refund otomatis (saat admin mengubah status)
- Canceled atau Failed: dana pesanan dikembalikan penuh, satu kali.
- Partial: admin mengisi jumlah yang BELUM terkirim (remains). Refund = total x remains / jumlah (dibulatkan ke bawah).
- Status setelah refund tidak bisa diubah lagi (mencegah refund ganda).
- Setiap refund masuk riwayat transaksi pelanggan dan log aktivitas.

## 3. Halaman admin "Anti Double Order"
- Owner: aktif/nonaktif, cooldown In Progress (default 20 menit, hanya Owner), cooldown Completed (preset 1 jam sampai 7 hari atau custom), kebijakan Partial, cooldown per layanan.
- Owner dan Staff berizin `orders.locks`: daftar target terkunci + sisa waktu, riwayat percobaan duplikat, tombol Buka Kunci (alasan opsional).
- Semua perubahan tercatat di halaman Aktivitas.
- Izin Staff baru: "Anti double order (lihat kunci, buka kunci)". Staff berizin "Mengubah status pesanan" juga dapat mengatur status/refund/refill.

## 4. Memasang
1. Jalankan `order-guard-setup.sql` di Supabase SQL Editor (sudah dipasang pada proyek BoostAja-ID sebagai migrasi `order_guard_system`; aman dijalankan ulang).
2. Unggah ke GitHub (replace): `index.html`, `script.js`, `supabase.js`, `info.css` (baru), folder `assets/` (video + gambar sampul, baru). Jangan menempel `script.js` langsung di Acode; unggah sebagai file.

## 5. Yang masih perlu Anda lakukan
- URL alat cek Flag of Review: isi `flagToolUrl` di bagian `CONFIG` pada `script.js` (harus diawali `https://`). Selama kosong, tombol "CEK FLAG OF REVIEW" nonaktif dan memberi tahu pelanggan. URL tidak dikarang.
- Video tutorial berukuran 1280x624 (landscape), bukan 9:16. Ditampilkan apa adanya tanpa diubah. Untuk 9:16, unggah rekaman vertikal baru.
- Halaman Terms of Service belum ada di situs. Tautan "Ketentuan Refill" membuka bagian Refill di halaman pesan.
- Tombol "Refill" bagi pelanggan di riwayat pesanan belum dibuat. Saat ini klaim lewat Customer Support dan admin menandai "Refill diproses/selesai".
- Layanan masih kosong: tambahkan lewat Kelola Layanan.
