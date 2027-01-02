# Bagian 8 — Keamanan berkelanjutan

## Jadwal
| Kapan | Tugas |
|---|---|
| Tiap minggu | Tinjau log Aktivitas admin dan daftar staff (8.4, 8.6) |
| Tiap bulan | Uji pulihkan backup (8.5) |
| Tiap 3 bulan | Audit RLS (8.1); cek dependensi (8.2) |
| Tiap 3–6 bulan | Putar ulang kunci (8.3) |
| Tiap tahun | Uji penetrasi (8.7) |

## 8.1 Audit RLS (tiap 3 bulan)
Jalankan `sql/audit-rls.sql` di Supabase SQL Editor. Hasil sehat pada pengecekan terakhir:
- A (tabel tanpa RLS): kosong · B (anon bisa tulis): kosong · E (fungsi admin tanpa penjaga): kosong · F (RLS tanpa policy tapi ada grant): kosong
- C (anon bisa baca): hanya `blog_posts, services, site_settings`
- D (fungsi yang bisa dipanggil anon): hanya `explorer_services, public_order_status, public_system_status`
Jika ada baris lain muncul: itu temuan, perbaiki sebelum hal lain. Lalu jalankan tes akses peran (Bagian 1, GitHub Actions) dan Advisors: Supabase → Advisors → Security.

## 8.2 Dependensi
Situs memuat `supabase-js` dan `qrcode-generator` dari CDN dengan versi terkunci. Tiap 3 bulan: cek catatan rilis keduanya; bila ada kerentanan tercatat, naikkan versi di `index.html`, uji, deploy dalam 48 jam. Aktifkan Dependabot di GitHub (Settings → Code security) untuk `package.json` dan Actions.

## 8.3 Putar ulang kunci (3–6 bulan, atau segera bila dicurigai bocor)
Kunci yang ada di Supabase Edge Function Secrets: kunci penyedia SMM, kunci penyedia nokos, rahasia jembatan login (BRIDGE_SECRET), kunci email, rahasia Clerk/Google. Langkah per kunci: buat kunci baru di dashboard penyedia → ganti di Supabase → Edge Functions → Secrets → uji satu pesanan/login → cabut kunci lama. Catat tanggal. **Jangan kirim kunci ke chat atau simpan di GitHub.** Rotasi BRIDGE_SECRET belum terkonfirmasi sejak pernah terekspos: lakukan.

## 8.4 Tinjau log admin (mingguan)
Panel Admin → Aktivitas. Curiga bila: konfirmasi deposit di jam aneh, banyak refund manual, perubahan pengaturan nokos/situs yang tidak Anda lakukan, login staff dari waktu tidak wajar, pembuatan staff baru.

## 8.5 Uji pulihkan backup (bulanan)
- [ ] Supabase → Database → Backups: ada cadangan dalam 24 jam terakhir? (Ketersediaan, jadwal, dan fitur pulihkan tergantung paket Supabase Anda: belum saya cek.)
- [ ] Pulihkan ke proyek uji baru (bukan proyek produksi), cek jumlah baris tabel inti (`profiles`, `orders`, `wa_deposits`, `wallet_transactions`) mendekati produksi.
- [ ] Catat hasil dan waktu yang dibutuhkan (RTO).

## 8.6 Akses staff
Panel Admin → Manajemen Staff: daftar aktif, izin, login terakhir. Hapus yang tidak aktif 30 hari.

## 8.7 Uji penetrasi (tahunan)
- Tes sendiri: jalankan tes akses peran (Bagian 1) dan `audit-rls.sql`.
- Tambahan gratis: ZAP (OWASP) baseline scan terhadap situs dari komputer.
- Uji eksternal berbayar atau platform bounty: pertimbangkan bila volume transaksi sudah besar. Bukan keharusan sekarang.

## 8.8 Bug bounty kecil — template
```
Kebijakan pelaporan keamanan BoostAja.ID
Lapor ke: [email domain]. Sertakan langkah mereproduksi. Jangan akses data pengguna lain,
jangan uji di luar akun sendiri, jangan ganggu layanan.
Hadiah (kebijakan Anda, tulis angka yang sanggup): kerentanan rendah Rp[ ], sedang Rp[ ], tinggi Rp[ ].
Kami membalas dalam 3 hari kerja dan tidak menindak pelapor yang mengikuti aturan ini.
```
