# Bagian 10 — Roadmap 90 hari

## Hari 1–14: Stabilize
- **Mgg 1:** selesaikan 6 pesanan macet (4 di antaranya tertahan di penyedia sejak Des; 1 karena saldo penyedia kurang); isi saldo penyedia; jalankan `harian.sql` tiap hari. Perbaiki FAQ dan Ketentuan ke alur QRIS. Jalankan tes E2E (Bagian 1) dan tutup celah yang ketahuan. Uji QRIS Rp1.000 × 3.
- **Mgg 2:** ganti email kontak ke alamat domain. Pasang pemantau uptime. Cek backup. Putar ulang BRIDGE_SECRET. Aktifkan proteksi kata sandi bocor di Supabase Auth dan atur Rate Limits Auth. Aktifkan Turnstile bila site key siap (butuh Anda).
## Hari 15–30: Trust
- **Mgg 3:** kumpulkan testimoni nyata dari pelanggan yang setuju (tanpa dikarang). Buat halaman Tentang Kami dan kontak lengkap.
- **Mgg 4:** uji pulihkan backup; ukur waktu pesanan diteruskan ke penyedia selama 2 minggu untuk SLA; dasar laporan keuangan bulan pertama.
## Hari 31–60: Growth (hanya bila gate Bagian 12 terpenuhi)
- **Mgg 5–6:** lengkapi halaman SEO statis yang belum ada (nokos sudah dibuat) dan perbarui sitemap. Google Business Profile.
- **Mgg 7–8:** 8 artikel blog (2/minggu). Halaman referral.
## Hari 61–90: Scale
- **Mgg 9–10:** affiliate, komunitas Telegram, tier reseller.
- **Mgg 11:** laporan keuangan 3 bulan, audit RLS kuartal pertama, tinjau harga dan penyedia.
- **Mgg 12:** rencana 6 bulan berdasar metrik Bagian 9.
Jika metrik keandalan (berhasil, refund, macet) belum membaik, tunda Growth dan ulangi Stabilize.
