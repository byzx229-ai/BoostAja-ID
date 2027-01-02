# Bagian 6 — Tim dan organisasi

Kondisi sekarang (dari database): 1 owner, 1 staff, 79 pelanggan. Hak staff diatur per izin (`staff_permissions`); fungsi sensitif (konfirmasi deposit QRIS, pengaturan nokos, manajemen staff) hanya Owner.

## 6.1 Pisahkan akun owner dan admin harian
- [ ] Akun Owner hanya dipakai untuk: konfirmasi deposit, pengaturan situs/nokos, manajemen staff.
- [ ] Buat akun harian (peran staff) untuk balas tiket dan cek pesanan.
- [ ] Email Owner berbeda dari email publik/kontak. Aktifkan verifikasi 2 langkah di akun email Owner, GitHub, dan Supabase.
- [ ] Jangan login Owner di perangkat pinjaman.

## 6.2 SOP inti
**Deposit QRIS:** klaim masuk → cocokkan mutasi (nominal termasuk kode unik) → cocok: konfirmasi; tidak cocok: batalkan dan beri tahu pelanggan. Catat tiap kasus aneh. Tidak pernah kredit berdasar tangkapan layar saja.
**Refund:** otomatis untuk gagal/batal/partial (99%). Permintaan refund di luar aturan → hanya Owner, tulis alasannya di catatan tiket.
**Komplain:** balas < 2 jam kerja → minta Order ID → cek status → putuskan (refill, refund, tolak sesuai Ketentuan) → tutup tiket dengan ringkasan. Tidak berdebat; sopan dan merujuk ke Ketentuan.

## 6.3 Materi pelatihan staff (15 menit)
1. Kenapa akses dibatasi per akun: satu kebocoran password = data semua pelanggan terbuka.
2. Jangan pernah membagikan kunci API, kunci penyedia, atau kode OTP, lewat chat sekalipun.
3. Jangan mengaktifkan atau mematikan fitur tanpa izin Owner.
4. Semua tindakan admin tercatat di Aktivitas; penyalahgunaan terlihat.
5. Latihan: balas 3 tiket contoh.

## 6.4 Least privilege per peran
| Peran | Boleh | Tidak boleh |
|---|---|---|
| Pelanggan | pesanan dan saldo sendiri | apa pun milik orang lain |
| Staff | sesuai izin yang diberikan (tiket, pesanan, dll.) | deposit QRIS, nokos, staff, pengaturan situs |
| Owner | semuanya | — (dipakai seperlunya) |
Berikan izin staff seminimal mungkin; tambah hanya bila dibutuhkan. Tinjau tiap minggu.

## 6.5 Offboarding
- [ ] Nonaktifkan staff di Manajemen Staff (hari yang sama).
- [ ] Ganti password Owner bila staff pernah memegang akses luas.
- [ ] Putar ulang (rotate) kunci yang pernah bisa dilihat staff; lihat Bagian 8.3.
- [ ] Keluarkan dari grup WA/Telegram internal dan akses GitHub/Supabase bila pernah diberi.
- [ ] Catat tanggal dan alasan.

## 6.6 Dokumentasi internal
Gunakan folder `docs/` di repo ini (sudah ada di GitHub): `post-audit/` berisi SOP, runbook, checklist. Tambah `docs/akses.md` (tanpa rahasia: hanya siapa memegang apa dan di mana disimpan). Kata sandi dan kunci disimpan di pengelola kata sandi, bukan di dokumen.
