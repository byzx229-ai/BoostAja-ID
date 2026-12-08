# Panduan Owner, Staff, dan Hak Akses (BoostAja.ID)

## Peran
| Role | Akses |
|---|---|
| **Customer** | Deposit, pesan layanan, lihat saldo dan riwayat sendiri. Tidak bisa membuka panel. |
| **Staff** | Panel sesuai izin yang diberikan Owner. Tidak bisa mengubah role/izin siapa pun, termasuk dirinya. |
| **Owner** | Semua akses: pelanggan, Staff, izin, layanan, harga, pesanan, deposit, pengaturan, reset password, audit log. |

Tidak ada role Admin. Akun admin lama (`adminboostaja@gmail.com`) sekarang berrole **Owner**.
Role Owner hanya bisa diberikan lewat SQL di Supabase oleh pemilik proyek (bukan lewat pendaftaran atau frontend).

## Yang sudah terpasang
- **Database** (migrasi `staff_owner_permissions`, file `staff-owner-setup.sql`): kolom `username`, `status`, `staff_active`, `staff_since` di `profiles`; tabel `staff_permissions`; fungsi `has_perm`, `is_panel`, `my_access`; kebijakan RLS berbasis izin; trigger yang menolak perubahan role/status/username dari browser; audit otomatis perubahan layanan, harga, status pesanan.
- **Edge Function `admin-users`** (hanya Owner): reset password dan blokir/aktifkan akun memakai Service Role Key di sisi server.
- **Halaman baru**: Manajemen Pelanggan (cari, filter, urut, halaman, detail), Manajemen Staff (izin, nonaktifkan, berhentikan), Aktivitas (audit log).

## Cara memakai
1. **Angkat Staff**: Manajemen Pelanggan, pilih akun, Detail, **Jadikan Staff**.
2. **Atur izin**: Manajemen Staff, **Atur Izin**, centang, Simpan. Izin turunan otomatis ikut (mis. "Mengubah harga" butuh "Melihat daftar layanan").
3. **Reset password pelanggan**: Detail pelanggan, isi password baru dua kali, konfirmasi. Password tidak ditampilkan dan tidak disimpan di log. Sampaikan ke pelanggan lewat jalur aman.
4. **Blokir akun**: Detail pelanggan, **Blokir Akun**. Akun tidak bisa masuk lagi sampai diaktifkan.
5. **Berhentikan Staff**: Manajemen Staff, **Jadikan Pelanggan** (izin dihapus) atau **Nonaktifkan** (izin berhenti berlaku, bisa diaktifkan lagi).

## Catatan jujur tentang izin
- **Memverifikasi deposit**: membuka log pembayaran dan kasus yang perlu diperiksa. Tidak ada izin yang bisa menambah saldo manual atau mengubah status deposit menjadi Paid.
- **Mengelola customer service**: izin disiapkan, tetapi fitur customer service belum ada di website.
- **Menghapus layanan**: ditolak database jika layanan sudah pernah dipesan; nonaktifkan saja.
- **Melihat laporan keuangan**: tanpa izin ini Staff hanya melihat jumlah deposit, bukan nominal uang dan biaya layanan.
- Pengubahan izin berlaku di database seketika. Tampilan menu Staff diperbarui saat ia memuat ulang halaman.
- Blokir akun menghentikan login baru dan pembaruan sesi. Sesi yang sudah terbuka bisa bertahan sampai maksimal sekitar 1 jam.
- Reset password tidak otomatis mengeluarkan sesi lama pelanggan di perangkat lain.

## Uji keamanan yang sudah dijalankan (di database, lalu dibatalkan)
Staff tidak bisa: mengangkat Staff, mengubah izin sendiri, mengubah role/status sendiri, menambah layanan tanpa izin, membuka detail tanpa izin, memanggil fungsi Owner. Pelanggan tidak bisa membuka daftar pelanggan atau mengubah role sendiri. Staff nonaktif kehilangan semua izin. Owner tidak bisa menurunkan dirinya sendiri atau Owner lain.

## Memasang lewat Acode (HP)
File sudah dikirim ke GitHub oleh Claude. Tunggu 1-2 menit, lalu buka `https://boostaja.my.id` dan tekan muat ulang keras (Chrome: tutup tab, buka lagi). Tidak perlu menyalin kode.
