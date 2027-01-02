# Bagian 9 — Metrik yang dipantau

Semua query ada di `sql/metrik.sql` (sudah dijalankan; hanya membaca). Salin hasilnya ke Google Sheets tiap minggu (tab per metrik) dan beri warna hijau/merah terhadap target.

## Hasil pengukuran saat ini (30 hari, SAMPEL KECIL, termasuk pesanan uji)
| Metrik | Target | Sekarang | Status |
|---|---|---|---|
| Rata-rata nilai pesanan | > Rp20.000 | Rp2.537 (32 pesanan) | jauh di bawah |
| Konversi deposit QRIS | > 60% | 45% (9 dari 20) | di bawah target |
| Order pertama < 24 jam | (tinggi) | 20% dari 59 pengguna (12 orang) | rendah |
| Retensi 7 hari | > 30% | 27% (4 dari 15) | hampir |
| Pesanan berhasil | > 95% | 55% | jauh di bawah |
| Tingkat refund | < 5% | 31% | jauh di bawah |
| Pesanan macet > 24 jam | < 1% | 18,8% | jauh di bawah |
| Rata-rata waktu selesai (penyedia) | — | ±52 jam | sangat lama |
Angka kecil (32 pesanan) dan mungkin memuat pesanan uji, jadi tren lebih penting dari angka. Tapi arahnya jelas: masalah utama ada di penyelesaian pesanan (berhasil, refund, macet), bukan di pemasaran. Penyebab yang sudah terlihat: satu pesanan tertahan sejak 24 Des karena saldo penyedia kurang; layanan tertentu lambat di penyedia. Tinjau layanan dengan gagal dan lambat terbanyak, lalu nonaktifkan yang buruk.

## Yang tidak bisa dihitung dari database
Error rate halaman, login gagal, uptime: lihat Supabase → Logs (Auth, Edge Functions) dan pemantau uptime dari luar (Bagian 5).

## Template sheet (kolom)
`Minggu | Pesanan | Nilai pesanan | Rata-rata order | Daftar baru | Konversi deposit % | Berhasil % | Refund % | Macet % | Tiket > 2 jam | Catatan`
