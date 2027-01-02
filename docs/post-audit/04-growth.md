# Bagian 4 — Growth dan akuisisi (rencana 90 hari)

**Prasyarat (Bagian 11.1):** jangan promosi sebelum GATE di Bagian 1 dan checklist Bagian 12 terpenuhi. Data 30 hari terakhir masih jauh dari target: berhasil 55%, refund 31% (sampel 32 pesanan, termasuk pesanan uji). Promosi sekarang hanya akan mendatangkan keluhan.

**Aturan isi (semua bagian):** tidak boleh klaim "termurah", "garansi permanen", jumlah pelanggan, testimoni, atau angka yang belum terbukti. Testimoni hanya dari pelanggan nyata dan dengan izin. Nama dan logo platform hanya sebagai teks.

## Kondisi SEO saat ini (koreksi)
Repo sudah punya halaman SEO statis (mis. `/smm-panel/`, `/suntik-sosmed/`, `/beli-followers/`, `/jasa-followers-instagram/`, dan lainnya) beserta `sitemap.xml` dan `robots.txt`. Catatan sebelumnya bahwa halaman statis belum ada **salah**. Tabel di bawah adalah daftar kata kunci untuk memeriksa dan melengkapi halaman yang ada, bukan untuk membuat dari nol. Halaman nokos: `/beli-nokos/` (dibuat 2 Januari 2027). Alamat `/nokos/` dipakai oleh aplikasi dan jangan dijadikan halaman statis.

## 4.1 Sepuluh halaman target (meta title ≤ 60 karakter, description ≤ 155)
| # | URL | Kata kunci | Title | Description | H1 |
|---|---|---|---|---|---|
| 1 | `/` | suntik sosmed | Suntik Sosmed dan Nokos - BoostAja.ID | Layanan suntik sosmed dan nokos. Daftar, isi saldo QRIS, pesan dari HP. | Suntik Sosmed dan Nokos di Satu Tempat |
| 2 | `/suntik-instagram/` | suntik instagram, beli followers instagram | Beli Followers Instagram Murah - BoostAja.ID | Tambah followers, likes, dan views Instagram. Harga tertera jelas per 1.000, bayar lewat QRIS. | Beli Followers Instagram |
| 3 | `/suntik-tiktok/` | jasa tambah followers tiktok | Jasa Tambah Followers TikTok - BoostAja.ID | Followers, likes, dan views TikTok. Pesan dari HP, status bisa dicek kapan saja. | Jasa Tambah Followers TikTok |
| 4 | `/suntik-youtube/` | tambah subscribers youtube | Tambah Subscribers YouTube - BoostAja.ID | Subscribers, views, dan likes YouTube dengan harga per 1.000 yang jelas. | Tambah Subscribers YouTube |
| 5 | `/suntik-facebook/` | jasa followers facebook | Jasa Followers Facebook - BoostAja.ID | Followers dan likes Facebook. Cek syarat refill sebelum memesan. | Jasa Followers Facebook |
| 6 | `/smm-panel/` | smm panel murah, smm panel indonesia | SMM Panel Indonesia - BoostAja.ID | Panel layanan sosial media: katalog, harga per 1.000, API untuk reseller. | SMM Panel Indonesia |
| 7 | `/beli-nokos/` (sudah dibuat) | nokos whatsapp, beli nomor otp | Nokos WhatsApp dan Aplikasi Lain - BoostAja.ID | Nomor verifikasi sementara untuk menerima kode OTP. Saldo kembali bila kode tidak masuk. | Nokos untuk Verifikasi OTP |
| 8 | `/reseller/` | reseller smm panel | Jadi Reseller SMM Panel - BoostAja.ID | Pakai API BoostAja.ID untuk menjual layanan di panelmu sendiri. | Program Reseller |
| 9 | `/cara-pesan/` | cara beli followers | Cara Pesan Suntik Sosmed - BoostAja.ID | Panduan daftar, isi saldo QRIS, dan memesan dalam 3 langkah. | Cara Pesan dalam 3 Langkah |
| 10 | `/faq/` | apa itu suntik sosmed, followers turun | Pertanyaan Umum Suntik Sosmed - BoostAja.ID | Jawaban soal refill, partial, refund, dan risiko layanan. | Pertanyaan Umum |
Struktur tiap halaman layanan: H1, 2 kalimat penjelasan, tabel harga (diambil dari katalog, bukan diketik manual), syarat refill, 3 pertanyaan umum, tombol Daftar, tautan Disclaimer dan Ketentuan. Tambahkan JSON-LD `Service`/`FAQPage` hanya bila isinya benar.

## 4.2 Blog: 8 artikel (2 per minggu)
| Mgg | Judul | Kata kunci | Outline |
|---|---|---|---|
| 1 | Apa itu suntik sosmed dan apakah aman? | apa itu suntik sosmed | definisi, cara kerja, risiko (tautkan Disclaimer), kapan layak dipakai |
| 1 | Kenapa followers turun dan cara refill | followers turun | penyebab, arti refill, syarat, cara klaim di BoostAja.ID |
| 2 | Cara memilih layanan followers Instagram | beli followers instagram | perbedaan kualitas, baca harga per 1.000, min/maks, akun jangan private |
| 2 | Partial, gagal, dibatalkan: arti status pesanan | status pesanan smm | tiap status, refund 99%, cara cek di halaman Status |
| 3 | Panduan isi saldo lewat QRIS | cara deposit qris | langkah, kode unik, batas waktu, bila salah nominal |
| 3 | Cara beli nokos dan terima OTP | cara beli nomor otp | langkah, batas waktu kode, saldo kembali, larangan penyalahgunaan |
| 4 | Jadi reseller SMM panel: apa saja yang perlu disiapkan | reseller smm panel | modal, API, harga jual, dukungan pelanggan |
| 4 | Cara menjaga akun sosmed tetap aman | keamanan akun | password, 2FA, jangan bagikan OTP, ciri penipuan |
Setiap artikel 600 sampai 900 kata, menulis pengalaman nyata sistem (angka dari data, bukan karangan). Terbitkan lewat Panel Admin → Kelola Blog.

## 4.3 Google Business Profile
- [ ] Pilih kategori "Layanan pemasaran internet".
- [ ] Jenis: area layanan/online. Boleh sembunyikan alamat bila tanpa kantor.
- [ ] Nama harus sama dengan nama merek. Tautan: situs dan WhatsApp.
- [ ] Verifikasi biasanya butuh alamat atau video; kalau ditolak, lewati, tidak wajib.

## 4.4 Marketplace
- [ ] Baca kebijakan kategori jasa media sosial di marketplace tujuan sebelum membuka toko. Banyak marketplace membatasi atau melarang listing jasa sejenis, dan akun toko bisa ditutup. Jika tidak jelas, jangan pakai.
- [ ] Bila diizinkan: listing sederhana dengan tautan ke situs sendiri hanya jika aturan mengizinkan.

## 4.5 Komunitas (tanpa spam)
- [ ] Gabung 5 grup relevan (kreator, UMKM, reseller). Jawab pertanyaan dulu seminggu sebelum menyebut layanan.
- [ ] Maksimal 1 promosi per grup per minggu, dan hanya bila aturan grup mengizinkan. Jangan kirim pesan massal ke pribadi.

## 4.6 Reseller
Struktur (usulan, ubah sesuai margin nyata di Bagian 7): Tier 1 mulai dari daftar; Tier 2 setelah total belanja tertentu; Tier 3 setelah total lebih tinggi. Diskon per tier dihitung dari margin, jangan melebihi separuh margin layanan. Leaderboard hanya tampilkan nama samaran dengan izin. Fitur API reseller sudah ada; yang belum ada adalah tier otomatis.

## 4.7 Referral
Sistem komisi referral sudah ada di database (`referral_*`). Yang dibutuhkan: satu halaman ajakan (alasan, cara kerja, syarat, contoh hitungan komisi). Tulis angka komisi sesuai konfigurasi sistem, jangan angka lain.

## 4.8 Affiliate
Pakai sistem referral yang sama. Bedakan dengan syarat: pemasar yang mengajak wajib menyampaikan syarat layanan dan tidak boleh menjanjikan hasil.

## 4.9 Konten YouTube/TikTok
Mulai dari video yang sudah ada (tutorial daftar, isi saldo, pesan). Rencana 3 per minggu: 1 tutorial, 1 penjelasan istilah (partial, refill), 1 tips keamanan akun. Ganti kata "nomor virtual" dengan "nokos" di suara video sebelum dipakai.

## 4.10 Partnership (pitch)
Target: kreator kecil, pemilik toko online, admin komunitas. Pesan: "Halo [nama], kami BoostAja.ID. Kami menyediakan [layanan]. Mau coba dengan saldo uji [jumlah yang Anda sanggupi]? Tanpa kewajiban. Detail: boostaja.my.id".

## 4.11 Status page
Sudah ada di situs (menu Status Sistem). Subdomain terpisah belum diperlukan.

## 4.12 Brand
- [ ] Logo: satu versi kotak dan satu horizontal. Hanya logo buatan sendiri atau berlisensi.
- [ ] Warna dan huruf: catat nilai yang sudah dipakai di situs.
- [ ] Nada: jelas, sopan, tidak menjanjikan berlebihan.

## 4.13 Komunitas sendiri
Kanal Telegram pengumuman (satu arah) dulu. Grup diskusi dibuka setelah ada moderator. Aturan: tanpa spam, tanpa tautan luar.

## 4.14 Event
Giveaway kecil dengan saldo (mis. 3 pemenang, nilai kecil). Syarat jelas, pemenang diundi terbuka, dan hadiah benar-benar dikirim.

## 4.15 Rilis pers milestone
Templat: "BoostAja.ID mencapai [milestone yang benar-benar tercapai] pada [tanggal]. Layanan: [..]. Kontak: [email domain]." Tulis hanya angka nyata dari sistem.

## Rencana 90 hari
- **Hari 1–14** (Stabilize): lulus Bagian 1; selesaikan pesanan macet; perbaiki FAQ/Ketentuan ke alur QRIS; email domain; backup dicek.
- **Hari 15–30** (Trust): testimoni dari pelanggan nyata (izin tertulis), halaman Tentang, status page, uji pulihkan backup.
- **Hari 31–60** (Growth): buat 10 halaman SEO statis, terbitkan 8 artikel, Google Business Profile, halaman referral.
- **Hari 61–90** (Scale): affiliate, komunitas Telegram, laporan keuangan bulanan, audit RLS, rencana 6 bulan.
