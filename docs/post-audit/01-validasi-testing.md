# Bagian 1 — Validasi & Testing Nyata (GATE sebelum promosi)

Status kolom: ☐ belum · ✔ lulus (isi tanggal) · ✖ gagal.

## Cara menjalankan tes otomatis dari HP
1. GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**. Isi:
   `SUPABASE_PUBLISHABLE_KEY`, lalu akun tes (buat 3 akun baru khusus tes, jangan akun asli):
   `TEST_CUSTOMER_EMAIL/PASSWORD`, `TEST_STAFF_EMAIL/PASSWORD`, `TEST_OWNER_EMAIL/PASSWORD`.
   Untuk tes race order: `TEST_SERVICE_ID`, `TEST_TARGET_URL` (akun/post MILIK ANDA), `TEST_QTY` (minimum layanan).
2. **Actions → Tes E2E BoostAja → Run workflow**. Isi `allow_spend` = 1 hanya kalau saldo akun tes sudah diisi dan siap terpotong.
3. Jangan pernah menaruh password/kunci di file kode. Tes hanya membaca dari Secrets.

## Yang dicek otomatis
| # | Tes | File | Catatan |
|---|-----|------|---------|
| 1.2 | Kebocoran akses anon / customer / staff / owner | `01-role-leak.test.mjs` | Butuh akun tes. Tanpa akun, bagian itu dilewati (skip), bukan lulus. |
| 1.3 | Tampilan 4 ukuran layar (emulasi) | `03-ui-smoke.test.mjs` | Emulasi ≠ perangkat nyata. Lihat daftar manual di bawah. |
| 1.4 | Jaringan 3G lambat | `03-ui-smoke.test.mjs` | Gagal jika halaman kosong. Waktu DOM dicetak di log. |
| 1.5 | 2 order paralel target sama | `02-race-order.test.mjs` | Membuat pesanan sungguhan (potong saldo). |

Hasil uji lokal (emulasi, salinan repo, tanpa akses ke Supabase): 6 dari 6 tes tampilan lulus. Tes akses peran dan race BELUM pernah dijalankan karena butuh akun tes dan akses ke situs live.

## Yang WAJIB manual (uang nyata atau perangkat nyata)
- ☐ **1.1 Alur penuh**: daftar → masuk → isi saldo → order → cek status → refill (bila layanan mendukung) → refund. Catat order ID di tiap langkah.
- ☐ **1.3 Perangkat nyata**: Android low-end, iPhone, tablet, desktop. Cek: menu bisa diklik, tombol tidak terpotong, form tidak tertutup keyboard.
- ☐ **1.6 Pembayaran QRIS Rp1.000 ×3**: bayar → saldo masuk otomatis. Lulus jika 3 dari 3 masuk < 2 menit, nominal tepat, dan tidak ada saldo ganda. Catat kode deposit + waktu.
- ☐ **1.7 Provider bermasalah.** Perilaku sistem sekarang (dari kode `smm-provider`):
  - Saldo/kunci provider bermasalah → pesanan tetap **pending** dan dicoba lagi pada sinkron berikutnya. Tidak hilang.
  - Provider menolak jelas (mis. link tidak valid) → pesanan **gagal + dana kembali penuh** sekali.
  - Jaringan/jawaban tidak jelas → pesanan **pending**, diberi tanda "TIDAK PASTI - cek manual". **Tidak dikirim ulang otomatis** (mencegah order ganda). Belum ada antrean retry otomatis untuk kasus ini. Harian: cek order yang bertanda itu.
  - Cara uji aman: lihat `provider_error` di panel admin setelah provider sengaja dimatikan di pengaturan, bukan dengan mematikan API asli saat ada pelanggan.
- ☐ **1.8 Refund Partial**: pada order berstatus partial, saldo kembali < 1 menit setelah status berubah. Rumus di database: 99% dari sisa × harga (ada potongan 1%). Pastikan teks di situs sama dengan rumus ini.

## GATE — jangan promosi sebelum semua ini terpenuhi
- [ ] 01-role-leak lulus dengan ketiga akun tes terisi (tidak ada yang skip)
- [ ] 02-race-order lulus 3 kali berturut-turut
- [ ] 03-ui-smoke lulus di situs live
- [ ] 1.1 sampai 1.8 manual semua ✔ dengan tanggal
- [ ] QRIS betul-betul aktif (halaman Deposit tidak lagi menampilkan "Deposit otomatis belum diaktifkan")
