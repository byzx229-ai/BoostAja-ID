# Bagian 5 — Monitoring dan respon insiden

## 5.1 Status page
LIVE di situs: menu **Status Sistem** (`#sistem`). Datanya dari database, bukan tulisan manual:
- Normal/Terganggu: Terganggu bila ada 3 pesanan atau lebih yang belum berhasil diteruskan ke penyedia lebih dari 1 jam, atau (minimal 10 pesanan selesai dalam 24 jam) dan berhasil < 80%. Pesanan yang memang lama dikerjakan penyedia tidak dihitung.
- Status deposit QRIS dan Beli Nomor (aktif/nonaktif), jumlah pesanan 24 jam, persentase berhasil.
Belum ada: subdomain `status.boostaja.my.id`, uptime monitoring dari luar, dan peringatan otomatis. Opsi gratis untuk uptime: layanan pemantau yang bisa ping `https://boostaja.my.id` tiap 5 menit dan kirim notifikasi ke Telegram/email. Daftarkan sendiri, jangan bagikan akses ke orang lain.

## 5.2 Runbook insiden
**Langkah pertama (5 menit):**
1. Buka halaman Status Sistem dan `sql/harian.sql`. Apa yang gagal: pesanan, deposit, login, atau situs tidak terbuka?
2. Situs tidak terbuka → cek GitHub Pages (Settings → Pages) dan status Supabase.
3. Pesanan macet banyak → cek saldo di panel penyedia dan log `smm-provider`.
4. Deposit tidak masuk → cek log `deposit`, cocokkan mutasi, konfirmasi manual.
5. Nokos kosong/error → matikan sementara di Panel Admin → Beli Nomor bila error terus.
**Yang dilakukan dulu:** hentikan kerugian (matikan layanan/fitur yang bermasalah), baru cari sebab.
**Jangan:** kirim ulang pesanan yang "TIDAK PASTI", atau kredit deposit tanpa mutasi.

**Template komunikasi (tempel di WA/status/Telegram):**
- Awal: "Halo, saat ini [layanan] sedang mengalami kendala. Kami sedang menanganinya. Saldo pesanan yang gagal dikembalikan otomatis. Update berikutnya maksimal [X] jam lagi."
- Selesai: "Kendala [layanan] sudah teratasi sejak [jam]. Pesanan yang tertunda sedang diproses. Jika masih ada masalah, buat tiket dengan Order ID."

## 5.3 Saluran darurat
- WhatsApp admin (nomor di halaman Kontak Kami) sebagai utama.
- Telegram dan email sebagai cadangan. Email sebaiknya alamat domain sendiri (lihat Bagian 2).
- Catat di tempat terpisah dari HP yang sama: kontak penyedia layanan dan dukungan hosting.

## 5.4 Template post-mortem (isi maksimal 24 jam setelah selesai)
```
# Post-mortem: [judul] — [tanggal]
- Dampak: siapa/berapa pesanan atau deposit terdampak, durasi
- Kronologi: [jam] terdeteksi · [jam] ditangani · [jam] pulih
- Penyebab akar:
- Apa yang berjalan baik:
- Apa yang buruk / terlambat:
- Tindakan perbaikan (penanggung jawab + tenggat):
- Kompensasi ke pelanggan (bila ada):
```

## 5.5 Backup komunikasi
Siapkan grup/kanal Telegram sebagai papan pengumuman, agar bila WhatsApp admin terblokir pelanggan tetap tahu kabar. Tautannya tampilkan di halaman Kontak Kami (Pengaturan Situs).

## 5.6 SLA publik — DRAFT, jangan publikasikan sebelum terbukti
- "Respon bantuan dalam 2 jam pada jam kerja (ISI jam kerja)". Bisa dipenuhi bila cek harian tiket dijalankan.
- "Pesanan mulai diproses dalam 5 menit". **Belum terverifikasi**: kecepatan pesanan diteruskan ke penyedia belum diukur. Ukur dulu (selisih `created_at` dan `provider_synced_at` di tabel pesanan) selama 2 minggu, lalu tulis angka yang benar-benar tercapai.
