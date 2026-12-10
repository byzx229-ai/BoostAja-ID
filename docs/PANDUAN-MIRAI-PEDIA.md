# Penyedia mirai-pedia

Fungsi `smm-provider` memakai mirai-pedia otomatis begitu rahasia `MIRAI_SECRET_KEY` terpasang di Supabase.
Rahasia (Edge Functions -> Secrets), JANGAN ditulis di kode/GitHub/chat:
- `MIRAI_API_KEY`   = API Key dari mirai-pedia (Akun -> Pengaturan -> API)
- `MIRAI_SECRET_KEY` = Secret Key dari halaman yang sama
- `MIRAI_API_URL` (opsional, bawaan https://api.mirai-pedia.com)

Yang didukung: cek saldo, daftar layanan (hanya tipe "primary"), buat pesanan, cek status.
Belum ada: refill/cancel otomatis (dokumentasinya belum dilihat), layanan tipe lain (komentar kustom, dll).
Urutan ganti penyedia: pasang rahasia -> Cek Saldo Penyedia -> Hapus Semua Layanan -> Impor & Aktifkan Semua.
