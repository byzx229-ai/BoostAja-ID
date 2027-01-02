# Bagian 3 — SOP operasional

Semua cek harian dijalankan dengan `sql/harian.sql` (Supabase → SQL Editor → Run; hanya membaca data).
Saat dokumen ini dibuat, hasil nyata: 4 pesanan macet > 24 jam, 1 tiket terbuka > 2 jam, 0 deposit QRIS menunggu konfirmasi.

## 3.1 Harian (10 menit, pagi dan sore)
- [ ] Buka halaman **Status Sistem** di situs: harus "Normal".
- [ ] Jalankan `harian.sql` bagian 1: deposit QRIS diklaim dibayar > 10 menit → cocokkan dengan mutasi e-wallet/bank, lalu konfirmasi di Panel Admin → Deposit QRIS. Nominal harus sama persis (termasuk kode unik). Kalau tidak cocok: batalkan, jangan kredit.
- [ ] Bagian 2: pesanan macet > 24 jam → buka di panel penyedia, cek statusnya. Bila sudah selesai/gagal di sana, sinkronkan; bila hilang, batalkan di Panel Admin (saldo kembali otomatis).
- [ ] Bagian 3: pesanan "TIDAK PASTI" → cari di panel penyedia berdasarkan link dan jumlah. Ada → biarkan. Tidak ada → batalkan dari Panel Admin. **Jangan kirim ulang manual sebelum dipastikan tidak ada** (risiko ganda).
- [ ] Bagian 4: tiket belum dibalas > 2 jam → balas.
- [ ] Saldo di panel penyedia masih cukup untuk pesanan 2 hari ke depan. Kalau hampir habis, isi dulu, karena pesanan akan tertahan.
- [ ] Log error: Supabase → Edge Functions → pilih `smm-provider` dan `nokos` → Logs. Ada error berulang? Catat.

## 3.2 Mingguan (30 menit)
- [ ] Rekonsiliasi: jumlah deposit terkonfirmasi minggu ini = jumlah uang masuk di mutasi bank/e-wallet (tanpa biaya). Selisih sekecil apa pun → selidiki per kode deposit.
- [ ] Refund: telaah pesanan gagal/partial. Ada layanan dengan gagal tinggi → nonaktifkan atau ganti.
- [ ] Performa penyedia: halaman Monitoring Layanan (7 hari). Layanan berhasil < 90% → tinjau.
- [ ] Akses admin: Panel Admin → Manajemen Staff. Siapa yang masih aktif? Hapus yang tidak perlu.
- [ ] Cadangan: pastikan ada cadangan terbaru di Supabase → Database → Backups; uji pulihkan sebulan sekali (lihat Bagian 8).

## 3.3 Bulanan (1 jam)
- [ ] Laporan keuangan sederhana (lihat Bagian 7).
- [ ] Laporan layanan: 10 layanan terlaris, 10 layanan dengan gagal terbanyak.
- [ ] Tinjau harga terhadap harga modal dan 3 pesaing.
- [ ] Tinjau penyedia: berhasil, kecepatan, kejadian macet.
- [ ] Catat perubahan di halaman Pembaruan (changelog).

## Template laporan bulanan (salin ke Google Sheets)
| Bulan | Pesanan | Selesai | Gagal/batal | Partial | % berhasil | Deposit masuk | Refund | Modal penyedia | Laba kotor |
|---|---|---|---|---|---|---|---|---|---|
| (isi) | | | | | | | | | |
Laba kotor = deposit terpakai untuk pesanan − modal penyedia − refund.
