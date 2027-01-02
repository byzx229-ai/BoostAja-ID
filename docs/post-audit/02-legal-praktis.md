# Bagian 2 — Legal praktis (individu, tanpa badan usaha)

## Status
| Item | Status |
|---|---|
| 2.1 Kebijakan Privasi | LIVE di situs: menu Kebijakan Privasi (`#privacy`) |
| 2.2 Ketentuan Layanan | Sudah ada (`#terms`), perlu revisi, lihat bawah |
| 2.3 Disclaimer Risiko | LIVE: menu Disclaimer Risiko (`#disclaimer`) |
| 2.4 Kontak resmi | WA dan Telegram ada. **Email masih Gmail**, lihat bawah |
| 2.5 Risiko Beli Nomor OTP | Checklist di bawah. Sakelar nonaktif sudah ada |
| 2.6 Metode pembayaran | Rekomendasi di bawah |

## ASUMSI yang saya pakai di Kebijakan Privasi (ubah bila tidak sesuai)
- Catatan transaksi disimpan 2 tahun setelah akun dihapus.
- Permintaan akses/hapus data dijawab dalam 14 hari.
- Usia minimal pengguna 17 tahun.
- Berlaku sejak 2 Januari 2027.
Ubah di `halaman.js`, array `PRIVACY`.

## 2.2 Revisi yang perlu pada Ketentuan Layanan dan FAQ (belum saya ubah)
Teks lama masih bertentangan dengan alur deposit QRIS yang Anda sebut:
- FAQ "Bagaimana cara isi saldo?" masih menyuruh hubungi admin lewat WhatsApp setelah deposit.
- FAQ "Bagaimana cara memakai voucher?" dan menu Tukar Voucher: voucher sudah tidak dipakai untuk deposit.
- Ketentuan "Saldo dan deposit" perlu menyebut QRIS dan batas waktu pembayaran.
Perbaiki setelah alur deposit final dipastikan aktif, agar teks tidak berubah dua kali.
Tambahan klausul yang disarankan: batas waktu komplain (mis. 7 hari setelah pesanan selesai), dan kondisi saat penyedia layanan bermasalah (pesanan tertunda, bukan hilang).

## 2.4 Kontak resmi
- [ ] WA bisnis: sudah tampil di halaman Kontak Kami.
- [ ] **Email domain**: kontak saat ini memakai Gmail. Buat alamat `halo@boostaja.my.id` dengan layanan penerusan email gratis dari pengelola DNS domain Anda (Cloudflare Email Routing bila DNS di Cloudflare), lalu ganti di Panel Admin, Pengaturan Situs, kolom email.
- [ ] Alamat: kolom alamat sengaja kosong. Boleh diisi "Layanan online, tanpa kantor fisik".

## 2.5 Checklist risiko Beli Nomor (OTP)
Centang yang benar. Jika ada satu jawaban "tidak tahu" pada butir 1 sampai 3, matikan fitur dulu.
1. [ ] Saya paham nomor dipakai pembeli untuk membuat/menerima OTP akun layanan lain, dan kebijakan layanan-layanan itu sering melarang nomor sementara.
2. [ ] Saya bisa menolak/menonaktifkan akun yang terindikasi memakainya untuk penipuan.
3. [ ] Halaman Disclaimer Risiko (bagian nokos) sudah tampil dan Ketentuan menyebut larangan penyalahgunaan.
4. [ ] Penyedia nomor (pihak ketiga) punya kebijakan yang saya pahami dan tidak melarang penjualan ulang.
5. [ ] Saldo otomatis kembali bila OTP tidak masuk (sudah ada di sistem), dan saya memantau pesanan nokos yang gagal.
6. [ ] Ada pembatasan pemakaian harian per pengguna. **Belum ada** di sistem; batas 30 pesanan/menit hanya untuk order sosmed.
**Cara mematikan:** Panel Admin → Beli Nomor → matikan sakelar aktif → Simpan. Menu tetap ada, tapi tidak bisa dipakai.

## 2.6 Pembayaran (tanpa badan usaha)
Urutan dari paling aman ke paling berisiko untuk usaha informal:
1. **Transfer bank pribadi + konfirmasi manual.** Paling aman. Butuh Anda mengecek mutasi sebelum saldo dikreditkan (fitur konfirmasi admin sudah ada).
2. **QRIS statis dari e-wallet pribadi** (mode yang dipakai sekarang: deposit + kode unik + klaim sudah bayar + konfirmasi admin). Risiko: akun e-wallet dibatasi bila volume besar atau pola mencurigakan. Pakai rekening/e-wallet khusus usaha, bukan yang utama.
3. **Penyedia pembayaran yang menerima individu**: syaratnya berbeda-beda dan berubah, cek langsung di situs masing-masing sebelum mendaftar.
Mulai dari 1 atau 2; naik ke 3 bila volume naik.
