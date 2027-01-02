# Bagian 12 — Checklist final sebelum promosi

Legenda: ✔ terbukti · ◐ sebagian · ☐ belum · ? belum bisa saya cek. Status per 2 Januari 2027. Tandai sendiri saat berubah (di GitHub, file ini bisa diedit dari HP).

| # | Syarat | Status | Catatan |
|---|---|---|---|
| 1 | Semua bug kritis fix | ◐ | Celah hak akses dan bug baca blog diperbaiki. Pesanan macet dan refund tinggi masih ada |
| 2 | Tes E2E lulus | ☐ | Tes sudah ditulis, belum pernah dijalankan (butuh akun tes + GitHub Actions) |
| 3 | Metode pembayaran aktif | ◐ | QRIS tercatat aktif di database. Uji bayar nyata Rp1.000 × 3 belum dilaporkan |
| 4 | Privacy Policy dan ToS live | ◐ | Privasi dan Disclaimer sudah di-push (belum dicek di situs live). ToS dan FAQ masih menyebut alur lama |
| 5 | Kontak resmi (WA, email domain) | ◐ | WA ada. Email masih Gmail |
| 6 | Monitoring dan alert aktif | ◐ | Status Sistem ada. Alert otomatis dan pemantau uptime belum |
| 7 | Backup harian dan uji pulihkan | ? | Belum saya cek; lihat 8.5 |
| 8 | Rate limiting aktif | ◐ | Order dan deposit ya. Login dan daftar: atur di Supabase Auth |
| 9 | CAPTCHA di form kritikal | ☐ | Butuh site key Turnstile dari Anda |
| 10 | Audit log aktif | ◐ | Konfirmasi deposit, refund, pembuatan deposit tercatat. Belum append-only/ekspor |
| 11 | Akses staff least-privilege | ✔ | Fungsi sensitif hanya Owner (diuji lewat database). Tinjau izin staff tiap minggu |
| 12 | Beli Nomor OTP dimatikan atau risiko dipahami | ☐ | Sekarang aktif. Isi checklist di Bagian 2.5 |
| 13 | Harga kompetitif (cek 3 pesaing) | ☐ | Belum dicek |
| 14 | Testimoni 5–10 pengguna pertama | ☐ | Belum ada. Jangan dikarang |
| 15 | Status page live | ✔ | Menu Status Sistem |
| 16 | SOP support tertulis | ◐ | SOP ada (Bagian 3 dan 6). SLA masih draf |
| 17 | Rekening/e-wallet usaha terpisah | ? | Anda yang tahu |
| 18 | Buffer kas 3 bulan | ? | Anda yang tahu; template di Bagian 7 |
| 19 | Rencana 90 hari ditulis | ✔ | Bagian 4 dan 10 |

**Keputusan:** jangan promosi dulu. Penghalang utamanya adalah keandalan pesanan (berhasil 55%, refund 31%, macet 18,8% pada sampel 32 pesanan) dan belum adanya bukti tes. Lihat Bagian 9.
