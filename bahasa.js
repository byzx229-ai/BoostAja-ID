/* BoostAja.ID - dua bahasa (Indonesia / English).
   Bahasa dipilih dari setelan browser (navigator.languages): "id" -> Indonesia, selain itu -> English.
   Pilihan manual lewat tombol ID/EN disimpan di localStorage. Teks sumber tetap Bahasa Indonesia;
   saat bahasa English aktif, teks yang ada di kamus diganti (termasuk teks yang dibuat dinamis oleh script).
   Bagian yang belum ada di kamus (mis. panel admin, naskah ketentuan panjang) tetap tampil Bahasa Indonesia. */
(function () {
  'use strict';

  var KEY = 'ba_lang';
  function stored() { try { var v = localStorage.getItem(KEY); return v === 'id' || v === 'en' ? v : ''; } catch (e) { return ''; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* abaikan */ } }
  function detect() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'id'];
    for (var i = 0; i < list.length; i++) {
      var l = String(list[i] || '').toLowerCase();
      if (l.indexOf('id') === 0 || l.indexOf('in') === 0) return 'id';
      if (l.indexOf('en') === 0) return 'en';
    }
    return 'en';
  }
  var lang = stored() || detect();

  /* ---------------- Kamus Indonesia -> English ---------------- */
  var D = {
    /* umum */
    'Memuat...': 'Loading...', 'Konfirmasi': 'Confirm', 'Batal': 'Cancel', 'Lanjutkan': 'Continue', 'Simpan': 'Save', 'Tutup': 'Close',
    'Notifikasi': 'Notifications', 'Tandai dibaca': 'Mark as read', 'Hapus semua': 'Clear all', 'Belum ada notifikasi': 'No notifications yet',
    'Pemberitahuan akun dan pesanan Anda akan tampil di sini.': 'Updates about your account and orders will appear here.',
    'Menu dashboard': 'Dashboard menu', 'Tutup menu': 'Close menu', 'Navigasi dashboard': 'Dashboard navigation', 'Navigasi utama': 'Main navigation',
    'Buka menu': 'Open menu', 'Profil saya': 'My profile', 'Keluar': 'Log out', 'Hubungi Admin': 'Contact Admin',
    'BoostAja.ID membutuhkan JavaScript. Silakan aktifkan JavaScript di browser Anda.': 'BoostAja.ID requires JavaScript. Please enable JavaScript in your browser.',
    /* sidebar */
    'Menu': 'Menu', 'Dashboard': 'Dashboard', 'Profil': 'Profile', 'Referal': 'Referral', 'Pesanan': 'Orders', 'Buat Pesanan': 'New Order',
    'Riwayat Pesanan': 'Order History', 'Deposit': 'Deposit', 'Isi Saldo (Deposit)': 'Add Funds (Deposit)', 'Riwayat Transaksi': 'Transaction History',
    'Tukar Voucher': 'Redeem Voucher', 'Layanan': 'Services', 'Daftar Layanan': 'Service List', 'Pembaruan': 'Updates', 'Monitoring': 'Monitoring',
    'Bantuan': 'Help', 'Ketentuan Refill': 'Refill Policy', 'Tiket Bantuan': 'Support Tickets', 'Blog': 'Blog', 'Status Pesanan': 'Order Status',
    'Kontak Kami': 'Contact Us', 'Dokumentasi API': 'API Documentation', 'Pertanyaan Umum': 'FAQ', 'Ketentuan Layanan': 'Terms of Service',
    'Beranda': 'Home', 'Katalog': 'Catalog', 'Masuk': 'Log in', 'Daftar': 'Sign up', 'Pesan': 'Order',
    /* beranda */
    'Platform layanan media sosial': 'Social media services platform', 'Apa yang kami tawarkan?': 'What do we offer?', 'Layanan sosial media': 'Social media services', 'Harga jelas': 'Clear pricing',
    'Naikkan Pengaruh': 'Grow Your', 'Sosial Media Anda': 'Social Media Influence',
    'Pesan layanan Instagram, TikTok, YouTube dan banyak lagi dari satu dashboard. Harga jelas, pesanan massal, dan pantau status secara langsung.': 'Order Instagram, TikTok, YouTube and more services from a single dashboard. Clear pricing, bulk orders, and live status tracking.',
    'Daftar Gratis': 'Sign Up Free', 'Lihat Katalog': 'View Catalog', 'Keunggulan': 'Highlights',
    'Pesanan Massal': 'Bulk Orders', 'Layanan Favorit': 'Favorite Services', 'API untuk Reseller': 'Reseller API', 'Komisi Referal 1%': '1% Referral Commission',
    'Contoh tampilan': 'Preview', 'Pesanan massal': 'Bulk order', 'Sedang berjalan': 'Running', 'Selesai': 'Completed',
    '+ Referal 1%': '+ 1% Referral', 'Status real-time': 'Real-time status',
    'Kenapa BoostAja.ID': 'Why BoostAja.ID', 'Semua yang Anda butuhkan, dalam satu tempat': 'Everything you need, in one place',
    'Dibuat sederhana agar nyaman dipakai dari HP maupun komputer.': 'Built to be simple and comfortable on both phone and desktop.',
    'Katalog Jelas': 'Clear Catalog', 'Daftar layanan lengkap dengan harga, jumlah minimum, dan jumlah maksimum. Layanan termurah tampil paling atas.': 'A full service list with prices, minimum and maximum quantities. The cheapest services appear first.',
    'Kirim banyak target sekaligus dalam satu kotak. Tiap baris diperiksa dan diproses terpisah.': 'Send many targets at once in a single box. Each line is checked and processed separately.',
    'Simpan layanan yang sering dipesan agar bisa dipilih lagi dalam sekali ketuk.': 'Save the services you order often so you can pick them again in one tap.',
    'Riwayat Tercatat': 'Recorded History', 'Pantau pesanan, status, dan transaksi akun Anda dalam satu tempat.': 'Track your orders, statuses and transactions in one place.',
    'Akun Aman': 'Secure Account', 'Data akun dilindungi aturan akses di database. Kunci rahasia tidak pernah ada di halaman ini.': 'Account data is protected by database access rules. Secret keys are never exposed on this page.',
    'Bantuan Responsif': 'Responsive Support', 'Hubungi kami lewat tiket bantuan, WhatsApp, atau Instagram.': 'Reach us through support tickets, WhatsApp, or Instagram.',
    'Mulai dalam 4 langkah': 'Get started in 4 steps', 'Cara Memesan': 'How to Order',
    'Daftar & Masuk': 'Sign Up & Log In', 'Buat akun lalu masuk ke dashboard.': 'Create an account, then log in to the dashboard.',
    'Isi Saldo': 'Add Funds', 'Ajukan deposit dan selesaikan pembayaran.': 'Request a deposit and complete the payment.',
    'Pilih Layanan': 'Choose a Service', 'Pilih layanan, isi link target dan jumlah.': 'Pick a service, enter the target link and quantity.',
    'Pantau Pesanan': 'Track Your Order', 'Lihat status di halaman riwayat pesanan.': 'Check the status on the order history page.',
    'Kategori Layanan': 'Service Categories', 'Pilih platform untuk melihat layanan yang tersedia.': 'Choose a platform to see available services.',
    'Lainnya': 'Others', 'Semua': 'All',
    'Untuk reseller & agen': 'For resellers & agents', 'Punya panel sendiri? Sambungkan lewat API': 'Have your own panel? Connect through the API',
    'Setiap akun bisa membuat API key sendiri untuk melihat layanan, membuat pesanan, dan mengecek status dari aplikasi Anda. Ajak teman lewat tautan referal dan dapatkan komisi 1% dari pesanan mereka yang selesai.': 'Every account can create its own API key to list services, place orders and check statuses from your own application. Invite friends with your referral link and earn 1% commission on their completed orders.',
    'Baca Dokumentasi API': 'Read the API Documentation',
    'Siap mulai memesan?': 'Ready to start ordering?', 'Buat akun gratis atau masuk untuk melanjutkan.': 'Create a free account or log in to continue.',
    'Daftar Sekarang': 'Sign Up Now',
    'Butuh Bantuan?': 'Need Help?', 'Tim kami siap membantu lewat WhatsApp, Instagram, atau tiket bantuan.': 'Our team is ready to help via WhatsApp, Instagram, or a support ticket.',
    'Bantuan via WhatsApp': 'Help via WhatsApp',
    /* login & daftar */
    'Masuk ke akun BoostAja.ID Anda.': 'Log in to your BoostAja.ID account.', 'Username': 'Username', 'Masukkan username': 'Enter your username',
    'Password': 'Password', 'Masukkan password': 'Enter your password', 'Tampilkan password': 'Show password', 'Belum punya akun?': "Don't have an account?",
    'Daftar sekarang': 'Sign up now', 'Lupa password?': 'Forgot your password?', 'Hubungi admin via WhatsApp': 'Contact admin via WhatsApp',
    'Buat Akun': 'Create Account', 'Daftar untuk mulai memesan layanan.': 'Sign up to start ordering services.',
    'Nama Lengkap': 'Full Name', 'Jenis Kelamin': 'Gender', 'Receipt Saya': 'My Receipts', 'Cari Receipt': 'Find Receipts', 'Lihat Receipt': 'View Receipt', 'Unduh PDF': 'Download PDF', 'Bagikan': 'Share', 'Salin Invoice': 'Copy Invoice', 'Lihat Detail': 'View Details', 'Laki-laki': 'Male', 'Perempuan': 'Female', 'Belum dipilih': 'Not selected', 'Pilih jenis kelamin.': 'Select your gender.', 'Nama lengkap': 'Full name', 'Huruf kecil, angka, tanpa spasi': 'Lowercase letters, numbers, no spaces',
    'Minimal 4 karakter.': 'At least 4 characters.', 'Email': 'Email', 'nama@email.com': 'name@email.com', 'Nomor WhatsApp': 'WhatsApp Number',
    'Minimal 8 karakter': 'At least 8 characters', 'Konfirmasi Password': 'Confirm Password', 'Ulangi password': 'Repeat password',
    'Saya menyetujui syarat dan ketentuan layanan BoostAja.ID.': 'I agree to the BoostAja.ID terms of service.', 'Sudah punya akun?': 'Already have an account?',
    /* dashboard */
    'Halo,': 'Hello,', 'Pelanggan': 'Customer', 'Ringkasan akun dan aktivitas Anda.': 'A summary of your account and activity.',
    'Panel Admin': 'Admin Panel', 'Muat Ulang': 'Refresh', 'Total Pesanan': 'Total Orders', 'Diproses': 'Processing', 'Dibatalkan': 'Canceled',
    'Lihat semua': 'View all', 'Pesanan Terbaru': 'Recent Orders', 'Belum ada pesanan': 'No orders yet', 'Pesanan yang Anda buat akan tampil di sini.': 'Orders you place will appear here.',
    'Buat Pesanan Pertama': 'Place Your First Order', 'Informasi Akun': 'Account Information', 'Kelola profil': 'Manage profile', 'Nama': 'Name',
    'Informasi Layanan': 'Service Information', 'Baca Sebelum Memesan': 'Read Before Ordering',
    'Pilih layanan di katalog, isi link target dan jumlah, lalu pantau statusnya di Riwayat Pesanan.': 'Choose a service from the catalog, enter the target link and quantity, then track its status in Order History.',
    'Pesan Layanan': 'Order a Service', 'Pesanan Tunggal': 'Single Order', 'Lanjut ke Form Pesanan': 'Continue to Order Form',
    'Sisa Saldo': 'Balance', 'Sisa saldo, ketuk untuk deposit': 'Balance, tap to deposit',
    /* deposit */
    'Isi saldo lewat admin dengan kode voucher. Biaya penanganan 0,7%.': 'Top up through the admin using a voucher code. 0.7% handling fee.',
    'Video Tutorial Deposit via Kode Voucher': 'Deposit via Voucher Code Video Tutorial', 'Lihat 5 langkah isi saldo lewat kode voucher, dari membuat kode deposit sampai menukar voucher (sekitar 55 detik). Nominal dan kode di video hanya contoh.': 'Watch the 5 steps to top up with a voucher code, from creating a deposit code to redeeming the voucher (about 55 seconds). Amounts and codes in the video are examples only.', 'Video Tutorial Deposit': 'Deposit Video Tutorial', 'Lihat 5 langkah isi saldo lewat kode voucher, dari membuat kode deposit sampai menukar voucher. Nominal dan kode di video hanya contoh.': 'Watch the 5 steps to top up with a voucher code, from creating a deposit code to redeeming the voucher. Amounts and codes in the video are examples only.', 'Durasi sekitar 1 menit 10 detik.': 'About 1 minute 10 seconds long.', '5 langkah isi saldo lewat kode voucher, sekitar 1 menit 10 detik.': '5 steps to top up with a voucher code, about 1 minute 10 seconds.', 'Dari membuat kode deposit sampai menukar voucher. Nominal dan kode di video hanya contoh.': 'From creating a deposit code to redeeming the voucher. Amounts and codes in the video are examples only.',
    'Deposit via Admin (Kode Voucher)': 'Deposit via Admin (Voucher Code)', 'Deposit via Admin': 'Deposit via Admin',
    'Dynamic QRIS sedang dinonaktifkan sementara. Isi saldo sekarang lewat admin BoostAja.': 'Dynamic QRIS is temporarily disabled. Top up through a BoostAja admin for now.',
    'Jumlah Deposit (Rp)': 'Deposit Amount (Rp)', 'Konfirmasi Deposit': 'Confirm Deposit', 'Konfirmasi via WhatsApp Admin': 'Confirm via Admin WhatsApp',
    'Nominal deposit': 'Deposit amount', 'Biaya penanganan 0,7%': 'Handling fee 0.7%', 'Total bayar': 'Total to pay', 'Saldo masuk': 'Balance credited',
    'Kode deposit': 'Deposit code', 'Cara Pembayaran': 'How to Pay', 'Cara Memasukkan Kode Voucher': 'How to Enter the Voucher Code', 'Buka Tukar Voucher': 'Open Redeem Voucher',
    'Batalkan Deposit': 'Cancel Deposit', 'Kembali ke Deposit': 'Back to Deposit', 'Riwayat Deposit via Admin': 'Admin Deposit History',
    'Menunggu konfirmasi': 'Waiting for confirmation', 'Voucher siap ditukar': 'Voucher ready to redeem', 'Waktu konfirmasi habis': 'Confirmation time expired',
    'Konfirmasi ke admin via WhatsApp paling lama dalam ': 'Confirm with the admin on WhatsApp within ',
    'Mode Lite aktif': 'Lite mode on', 'Mode Pro aktif': 'Pro mode on',
    'Deposit Saldo': 'Deposit Funds', 'Isi saldo otomatis dengan Dynamic QRIS dari aplikasi bank atau e-wallet apa pun.': 'Top up automatically with Dynamic QRIS from any banking or e-wallet app.',
    'Saldo bertambah otomatis setelah pembayaran QRIS terverifikasi oleh sistem. Mengunggah bukti bayar atau menekan tombol di halaman ini tidak menambah saldo.': 'Your balance is credited automatically once the QRIS payment is verified by the system. Uploading proof of payment or pressing buttons on this page does not add balance.',
    'Deposit otomatis belum diaktifkan. Hubungi admin lewat WhatsApp untuk isi saldo.': 'Automatic deposit is not enabled yet. Contact the admin via WhatsApp to add funds.',
    'Saldo Anda': 'Your Balance', 'Belum terhubung ke server': 'Not connected to the server', '1. Pilih Pembayaran': '1. Choose Payment', 'Dipilih': 'Selected',
    'Semua bank dan e-wallet. Saldo masuk otomatis.': 'All banks and e-wallets. Balance is credited automatically.', 'Transfer Bank': 'Bank Transfer',
    'Segera tersedia': 'Coming soon', 'Belum aktif': 'Not active', 'Convenience Store': 'Convenience Store',
    'Metode selain QRIS aktif setelah penyedia pembayarannya terhubung.': 'Methods other than QRIS become active once their payment provider is connected.',
    '2. Masukkan Nominal': '2. Enter Amount', 'Minimal': 'Minimum', 'Biaya Layanan': 'Service Fee', 'Jumlah Deposit': 'Deposit Amount', 'Minimal 1.000': 'Minimum 1,000',
    'Saldo Didapat': 'Balance Received', 'Nominal cepat': 'Quick amounts', 'Nominal deposit': 'Deposit amount', 'Biaya layanan': 'Service fee',
    'Total bayar (nominal QR)': 'Total to pay (QR amount)', 'Saldo masuk': 'Balance credited',
    'Minimal deposit Rp1.000. Biaya layanan ditambahkan ke total bayar, saldo masuk 100% sesuai nominal deposit.': 'Minimum deposit is Rp1,000. The service fee is added to the total, and 100% of the deposit amount is credited to your balance.',
    'Buat Deposit': 'Create Deposit', 'Tanya Admin via WhatsApp': 'Ask Admin via WhatsApp', 'Pembayaran QRIS': 'QRIS Payment', 'Menunggu pembayaran': 'Awaiting payment',
    'Kode QRIS pembayaran': 'Payment QRIS code', 'Bayar tepat': 'Pay exactly', 'Sisa waktu': 'Time left', 'ID transaksi': 'Transaction ID',
    'Buka aplikasi bank atau e-wallet, pilih Scan QRIS, lalu bayar sesuai nominal di atas. Halaman ini diperbarui otomatis.': 'Open your banking or e-wallet app, choose Scan QRIS, and pay the exact amount above. This page updates automatically.',
    'Periksa Status': 'Check Status', 'Riwayat Deposit': 'Deposit History', 'Muat ulang deposit': 'Reload deposits', 'Belum ada deposit': 'No deposits yet',
    'Riwayat deposit akan tampil di sini.': 'Your deposit history will appear here.',
    /* katalog */
    'Daftar layanan beserta harga dan batas jumlah.': 'Services with prices and quantity limits.', 'Cari layanan...': 'Search services...', 'Cari layanan': 'Search services',
    'Urutkan layanan': 'Sort services', 'Urutan default': 'Default order', 'Harga terendah': 'Lowest price', 'Harga tertinggi': 'Highest price', 'Nama A - Z': 'Name A - Z',
    'Kategori': 'Category', 'Katalog belum tersedia': 'Catalog not available yet', 'Daftar layanan belum dimuat dari server. Coba muat ulang atau hubungi admin.': 'The service list could not be loaded from the server. Try reloading or contact the admin.',
    'Muat Ulang Katalog': 'Reload Catalog', 'Katalog Layanan': 'Service Catalog',
    /* pesan */
    'Pilih layanan, isi target, dan periksa total sebelum mengirim.': 'Choose a service, enter the target, and check the total before sending.',
    'Informasi Penting Sebelum Memesan': 'Important Information Before Ordering',
    'Pilih Sosial Media': 'Choose a Platform', 'Pilih sosial media': 'Choose a platform', 'Tampilkan atau sembunyikan pilihan sosial media': 'Show or hide platform choices',
    'Jenis pesanan': 'Order type', 'Cari Layanan': 'Search Service', 'Ketik nama layanan...': 'Type a service name...', 'Pilih kategori': 'Choose a category',
    '(termurah di atas)': '(cheapest first)', 'Favorit': 'Favorites', 'Pilih kategori terlebih dahulu': 'Choose a category first', 'Harga': 'Price', 'Minimum': 'Minimum', 'Maksimum': 'Maximum',
    'Link / Username Target': 'Target Link / Username', 'Pastikan akun atau konten target tidak diprivat.': 'Make sure the target account or content is not private.',
    'PESANAN BELUM DAPAT DILAKUKAN': 'ORDER CANNOT BE PLACED YET', 'Anda masih memiliki pesanan sebelumnya pada link/target ini.': 'You still have a previous order on this link/target.',
    'Status pesanan': 'Order status', 'Sisa waktu cooldown': 'Cooldown remaining', 'Silakan tunggu sampai masa tunggu berakhir sebelum melakukan pesanan baru.': 'Please wait until the cooldown ends before placing a new order.',
    'Setelah cooldown selesai, tombol pemesanan akan aktif kembali secara otomatis.': 'Once the cooldown ends, the order button will become active again automatically.',
    'Jumlah': 'Quantity', 'Masukkan jumlah': 'Enter quantity', 'Target & Jumlah': 'Targets & Quantity',
    'Maksimal 25 baris. Tiap baris dikirim sebagai pesanan terpisah dan tetap diperiksa anti double order.': 'Up to 25 lines. Each line is sent as a separate order and still goes through the anti double order check.',
    'Total Harga': 'Total Price', 'Saldo': 'Balance', 'Saya telah membaca info order dan menyetujui': 'I have read the order information and agree to the', 'Syarat & Ketentuan': 'Terms & Conditions',
    'Reset Formulir': 'Reset Form', 'Panduan Singkat': 'Quick Guide', 'Pastikan link target benar dan bersifat publik.': 'Make sure the target link is correct and public.',
    'Jumlah harus berada di antara batas minimum dan maksimum layanan.': "The quantity must be between the service's minimum and maximum limits.",
    'Pesanan yang sudah dikirim tidak bisa diubah dari halaman ini.': 'Orders that have been sent cannot be changed from this page.',
    'Ada kendala? Hubungi admin lewat WhatsApp.': 'Having trouble? Contact the admin via WhatsApp.', 'Pesan via WhatsApp': 'Order via WhatsApp', 'Muat Ulang Layanan': 'Reload Services',
    /* riwayat */
    'Semua pesanan yang pernah Anda buat.': 'All the orders you have placed.', 'Cari ID atau target...': 'Search ID or target...', 'Cari pesanan': 'Search orders',
    'Filter status pesanan': 'Filter by order status', 'Semua status': 'All statuses', 'Menunggu': 'Pending', 'Gagal': 'Failed',
    'Pesanan Anda akan tampil di sini setelah dibuat.': 'Your orders will appear here once placed.', 'Sebelumnya': 'Previous', 'Berikutnya': 'Next',
    'Catatan deposit dan penggunaan saldo.': 'Deposit and balance usage records.', 'Filter jenis transaksi': 'Filter by transaction type', 'Semua jenis': 'All types',
    'Pemesanan': 'Orders', 'Pengembalian': 'Refunds', 'Belum ada transaksi': 'No transactions yet', 'Deposit dan penggunaan saldo akan tercatat di sini.': 'Deposits and balance usage will be recorded here.',
    'Ke Halaman Deposit': 'Go to Deposit',
    /* profil */
    'Profil Saya': 'My Profile', 'Kelola data akun dan keamanan.': 'Manage your account data and security.', 'Username tidak dapat diubah.': 'Username cannot be changed.',
    'Simpan Profil': 'Save Profile', 'Ubah Password': 'Change Password', 'Password Saat Ini': 'Current Password', 'Password Baru': 'New Password',
    'Konfirmasi Password Baru': 'Confirm New Password', 'Sesi': 'Session', 'Keluar dari akun pada perangkat ini.': 'Log out of your account on this device.',
    'Halaman tidak ditemukan': 'Page not found', 'Alamat yang Anda tuju tidak tersedia.': 'The address you requested is not available.', 'Kembali ke Beranda': 'Back to Home',
    /* footer */
    'Boost your social media.': 'Boost your social media.', 'FAQ': 'FAQ', 'API': 'API', 'Kontak': 'Contact', 'Ketentuan': 'Terms', 'BoostAja.ID. Semua hak dilindungi.': 'BoostAja.ID. All rights reserved.',
    'Navigasi cepat': 'Quick navigation', 'Bantuan Pesanan': 'Order Help',
    /* status */
    'In Progress': 'In Progress', 'Partial': 'Partial', 'Diblokir': 'Blocked', 'Kedaluwarsa': 'Expired', 'Berhasil': 'Successful', 'Dikembalikan': 'Refunded', 'Dibayar': 'Paid',
    /* tema.js */
    'Periksa batas minimum dan maksimum tiap layanan serta pastikan link target benar. Pesanan yang sudah dikirim tidak dapat diubah dari halaman ini.': 'Check each service\'s minimum and maximum limits and make sure the target link is correct. Orders that have been sent cannot be changed from this page.',
    'Bantuan': 'Help', 'Ada kendala dengan pesanan atau deposit? Hubungi admin lewat WhatsApp.': 'Having trouble with an order or deposit? Contact the admin via WhatsApp.', 'Chat WhatsApp': 'Chat on WhatsApp',
    'Tutup pesan bantuan': 'Close help message',
    /* toast & pesan umum */
    'Anda telah keluar': 'You have logged out', 'Sampai jumpa kembali.': 'See you again.', 'Akun dibuat': 'Account created', 'Selamat datang di BoostAja.ID.': 'Welcome to BoostAja.ID.',
    'Silakan masuk dengan akun baru Anda.': 'Please log in with your new account.', 'Cek email Anda': 'Check your email', 'Klik tautan verifikasi yang kami kirim.': 'Click the verification link we sent.',
    'Masuk dulu': 'Log in first', 'Silakan masuk untuk memesan layanan.': 'Please log in to order services.', 'Silakan masuk untuk memakai layanan favorit.': 'Please log in to use favorite services.',
    'Silakan masuk': 'Please log in', 'Masuk terlebih dahulu untuk membuka halaman ini.': 'Log in first to open this page.', 'Akses ditolak': 'Access denied',
    'Anda tidak memiliki izin untuk halaman ini.': 'You do not have permission for this page.', 'Pesanan dikirim': 'Order sent', 'Pantau statusnya di riwayat pesanan.': 'Track its status in your order history.',
    'Semua pesanan dikirim': 'All orders sent', 'Profil diperbarui': 'Profile updated', 'Perubahan data profil tersimpan.': 'Your profile changes have been saved.',
    'Password diubah': 'Password changed', 'Gunakan password baru saat masuk berikutnya.': 'Use your new password next time you log in.',
    'Refill diajukan': 'Refill requested', 'Prosesnya 3-7 hari atau lebih.': 'This takes 3-7 days or more.', 'Dihapus dari favorit': 'Removed from favorites', 'Ditambahkan ke favorit': 'Added to favorites',
    'QRIS dibuat': 'QRIS created', 'Selesaikan pembayaran sebelum waktu habis.': 'Complete the payment before time runs out.', 'Belum ada pembayaran': 'No payment yet',
    'Pembayaran belum terdeteksi. Coba lagi setelah membayar.': 'No payment detected yet. Try again after paying.', 'Deposit berhasil': 'Deposit successful', 'Deposit belum aktif': 'Deposit not active',
    'Terjadi kesalahan': 'Something went wrong', 'Silakan coba lagi.': 'Please try again.', 'Gagal': 'Failed', 'Gagal memuat data': 'Failed to load data',
    'Server belum terhubung': 'Server not connected', 'Data belum dapat dimuat.': 'Data could not be loaded.', 'Pesanan belum dapat dilakukan': 'Order cannot be placed yet',
    'Isi pesanan massal': 'Fill in the bulk order', 'Isi minimal satu baris target|jumlah.': 'Enter at least one target|quantity line.', 'Maksimal 25 baris per pesanan massal.': 'A maximum of 25 lines per bulk order.',
    'Pilih layanan.': 'Choose a service.', 'Centang persetujuan sebelum memesan.': 'Tick the agreement box before ordering.',
    'Kirim Semua': 'Send All', 'Jumlah baris': 'Number of lines', 'Total perkiraan': 'Estimated total',
    'Tiap baris dikirim sebagai pesanan terpisah. Pemeriksaan saldo dan anti double order dilakukan server per baris.': 'Each line is sent as a separate order. Balance and anti double order checks run on the server per line.',
    'Baris yang gagal tetap ada di kotak untuk dicoba lagi.': 'Failed lines stay in the box so you can try again.',
    'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.': 'Cannot reach the server. Check your internet connection.',
    'Sesi berakhir. Silakan masuk lagi.': 'Your session has ended. Please log in again.',
    'Saldo tidak cukup. Silakan deposit terlebih dahulu.': 'Insufficient balance. Please deposit first.',
    'Akun Anda sedang tidak aktif. Hubungi admin.': 'Your account is not active. Please contact the admin.',
    'Layanan tidak tersedia atau sudah nonaktif.': 'The service is unavailable or inactive.', 'Jumlah di luar batas minimum/maksimum layanan.': 'Quantity is outside the service minimum/maximum.',
    'Link atau username target tidak valid (tanpa spasi, 3-500 karakter).': 'The target link or username is invalid (no spaces, 3-500 characters).',
    'Jumlah harus angka bulat lebih dari 0.': 'Quantity must be a whole number greater than 0.', 'Data ditolak oleh aturan database. Periksa nilai yang diisi.': 'The data was rejected by database rules. Check the values you entered.',
    'Anda tidak memiliki izin untuk tindakan ini.': 'You do not have permission for this action.', 'Data tidak dapat diproses saat ini. Coba lagi.': 'The data cannot be processed right now. Please try again.',
    /* referal */
    'Ajak teman, dapatkan komisi 1% dari pesanan mereka yang selesai.': 'Invite friends and earn 1% commission on their completed orders.',
    'Kode & Tautan Referalmu': 'Your Referral Code & Link',
    'Bagikan tautan ini. Setiap kali pesanan temanmu SELESAI, kamu mendapat komisi 1% dari nilai pesanannya, tanpa mengurangi apa pun dari temanmu.': 'Share this link. Every time your friend\'s order is COMPLETED, you earn 1% of its value, at no cost to your friend.',
    'Teman terdaftar': 'Friends registered', 'Total komisi': 'Total commission', 'Bisa ditarik': 'Available', 'Menunggu diproses': 'Pending', 'Sudah ditarik': 'Withdrawn',
    'Punya Kode Referal?': 'Have a Referral Code?', 'Kode dari temanmu': "Your friend's code", 'Kode referal teman': "Friend's referral code", 'Pakai Kode': 'Apply Code',
    'Hanya bisa dipakai di 7 hari pertama akun dan sebelum kamu membuat pesanan.': 'Can only be used in the first 7 days of your account and before you place an order.',
    'Tukar ke Saldo Akun': 'Convert to Account Balance', 'Nominal (min Rp1.000)': 'Amount (min Rp1,000)', 'Cairkan ke Saldo Akun': 'Move to Account Balance',
    'Langsung masuk ke saldo akun BoostAja dan bisa dipakai memesan.': 'Credited straight to your BoostAja balance, ready to use for orders.',
    'Tarik ke E-Wallet': 'Withdraw to E-Wallet', 'E-wallet': 'E-wallet', 'Nomor e-wallet': 'E-wallet number', 'Nama pemilik akun': 'Account holder name', 'Nominal (min Rp10.000)': 'Amount (min Rp10,000)',
    'Dibayar manual oleh admin ke nomor yang kamu isi. Pastikan nomor benar; kesalahan nomor bukan tanggung jawab kami.': 'Paid manually by the admin to the number you enter. Make sure it is correct; we are not responsible for wrong numbers.',
    'Ajukan Penarikan': 'Request Withdrawal', 'Riwayat': 'History', 'Belum ada riwayat': 'No history yet', 'Komisi muncul setelah pesanan temanmu selesai.': 'Commission appears after your friend\'s order is completed.',
    'Kode terpasang': 'Code applied', 'Terima kasih!': 'Thank you!', 'Kode referal tidak ditemukan.': 'Referral code not found.', 'Kamu tidak bisa memakai kode referalmu sendiri.': 'You cannot use your own referral code.',
    'Akunmu sudah terhubung dengan kode referal.': 'Your account is already linked to a referral code.', 'Kode referal hanya bisa dipakai di 7 hari pertama dan sebelum membuat pesanan.': 'A referral code can only be used in the first 7 days and before placing an order.',
    'Saldo komisi tidak cukup.': 'Insufficient commission balance.', 'Minimal pencairan ke saldo Rp1.000.': 'Minimum transfer to balance is Rp1,000.', 'Minimal penarikan ke e-wallet Rp10.000.': 'Minimum e-wallet withdrawal is Rp10,000.',
    'Menunggu ': 'Pending ', 'Masuk saldo': 'Credited', 'Sudah dibayar': 'Paid', 'Ditolak': 'Rejected',
    /* pusat bantuan */
    'Pusat Bantuan': 'Help Center', 'Asisten AI': 'AI Assistant', 'Tanya sekarang': 'Ask now',
    'Halo! Saya asisten AI BoostAja.ID. Saya sudah mempelajari cara kerja website ini, jadi tanyakan saja seputar pemesanan, deposit, refill, referal, atau API. Untuk masalah akun atau pesanan tertentu, pilih tab Hubungi Admin.': 'Hi! I am the BoostAja.ID AI assistant. I have learned how this website works, so just ask about ordering, deposits, refills, referrals, or the API. For issues with a specific account or order, use the Contact Admin tab.',
    'Cara memesan': 'How to order', 'Cara deposit': 'How to deposit', 'Apa itu refill?': 'What is refill?', 'Cara kerja referal': 'How referrals work',
    'Tulis pertanyaan Anda...': 'Type your question...', 'Jawaban AI bisa keliru. Jangan kirim password, OTP, atau API key.': 'AI answers can be wrong. Never send passwords, OTPs, or API keys.',
    'Layanan Human Support': 'Human Support', 'Untuk masalah akun, pesanan tertentu, deposit belum masuk, refill, atau refund. Pilih saluran yang paling nyaman untuk Anda. Siapkan Order ID agar lebih cepat dibantu.': 'For account issues, specific orders, deposits not credited, refills, or refunds. Choose the channel that suits you best. Have your Order ID ready to get help faster.',
    'Chat via WhatsApp': 'Chat via WhatsApp', 'Chat via Instagram': 'Chat via Instagram', 'Chat via Telegram': 'Chat via Telegram', 'Atau buat Tiket Bantuan': 'Or create a Support Ticket',
    'Kontak admin belum diatur. Gunakan Tiket Bantuan.': 'Admin contacts are not set yet. Please use a Support Ticket.',
    'Asisten AI belum aktif sekarang. Silakan hubungi admin.': 'The AI assistant is not active right now. Please contact the admin.', 'Asisten AI tidak dapat menjawab saat ini.': 'The AI assistant cannot answer right now.',
    'Terlalu banyak pertanyaan. Coba lagi beberapa menit lagi atau hubungi admin.': 'Too many questions. Please try again in a few minutes or contact the admin.',
    'Asisten AI sedang sibuk. Coba lagi atau hubungi admin.': 'The AI assistant is busy. Try again or contact the admin.',
    'Halo! Saya asisten otomatis BoostAja.ID. Saya menjawab dari panduan website (pemesanan, deposit, refill, referal, API). Untuk masalah akun atau pesanan tertentu, pilih tab Hubungi Admin.': 'Hi! I am the BoostAja.ID automatic assistant. I answer from the website guide (ordering, deposits, refills, referrals, API). For issues with a specific account or order, use the Contact Admin tab.',
    'Jawaban otomatis dari panduan website. Jangan kirim password, OTP, atau API key.': 'Automatic answers from the website guide. Never send passwords, OTPs, or API keys.',
    'Ada pertanyaan?': 'Have a question?', 'kami siap menjawab, atau hubungi admin.': 'is ready to answer, or contact the admin.',
    /* tiket, voucher, halaman lain */
    'Tiket Bantuan ': 'Support Tickets ', 'Buat Tiket': 'Create Ticket', 'Kirim': 'Send', 'Subjek': 'Subject', 'Pesan Anda': 'Your message', 'Tutup Tiket': 'Close Ticket',
    'Kode voucher': 'Voucher code', 'Tukar': 'Redeem', 'Pertanyaan yang sering diajukan.': 'Frequently asked questions.',
    'Blog dan panduan': 'Blog and guides', 'Dokumentasi API': 'API Documentation'
  };

  /* Pola dinamis dengan angka / nama */
  var P = [
    [/^Halo, (.+)$/, function (m) { return 'Hello, ' + m[1]; }],
    [/^Halaman (\d+) dari (\d+)$/, function (m) { return 'Page ' + m[1] + ' of ' + m[2]; }],
    [/^Halaman (\d+)$/, function (m) { return 'Page ' + m[1]; }],
    [/^(\d+) pesanan berhasil dibuat\.$/, function (m) { return m[1] + ' order(s) created successfully.'; }],
    [/^(\d+) berhasil, (\d+) gagal$/, function (m) { return m[1] + ' succeeded, ' + m[2] + ' failed'; }],
    [/^Kirim (\d+) pesanan\?$/, function (m) { return 'Send ' + m[1] + ' orders?'; }],
    [/^Belum ada layanan untuk (.+)\.$/, function (m) { return 'No services for ' + m[1] + ' yet.'; }],
    [/^Baris (\d+): (.+)$/, function (m) { return 'Line ' + m[1] + ': ' + m[2]; }],
    [/^Komisi dari (.+)$/, function (m) { return 'Commission from ' + m[1]; }],
    [/^pesanan (Rp.+)$/, function (m) { return 'order ' + m[1]; }],
    [/^(\d+) menit$/, function (m) { return m[1] + ' min'; }],
    [/^(\d+) jam$/, function (m) { return m[1] + ' hr'; }],
    [/^Minimal (\d[\d.]*)$/, function (m) { return 'Minimum ' + m[1].replace(/\./g, ','); }],
    [/^(\d+) layanan$/, function (m) { return m[1] + ' services'; }]
  ];

  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var busy = false;

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function lookup(text) {
    var k = norm(text);
    if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(D, k)) return D[k];
    for (var i = 0; i < P.length; i++) { var m = P[i][0].exec(k); if (m) return P[i][1](m); }
    return null;
  }
  function wrapTr(raw, tr) {
    var lead = /^\s*/.exec(raw)[0], trail = /\s*$/.exec(raw)[0];
    return lead + tr + trail;
  }

  function doText(node) {
    var st = node.__ba;
    if (st && node.data !== st.t) { st = node.__ba = null; } // diganti oleh aplikasi: anggap teks baru
    if (lang === 'en') {
      if (st) return;
      var tr = lookup(node.data);
      if (tr == null) return;
      var out = wrapTr(node.data, tr);
      node.__ba = { o: node.data, t: out };
      node.data = out;
    } else if (st) {
      node.data = st.o; node.__ba = null;
    }
  }
  function doAttrs(el) {
    var store = el.__baA || (el.__baA = {});
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var cur = el.getAttribute(a), st = store[a];
      if (st && cur !== st.t) { st = store[a] = null; }
      if (lang === 'en') {
        if (st) continue;
        var tr = lookup(cur);
        if (tr == null) continue;
        store[a] = { o: cur, t: tr };
        el.setAttribute(a, tr);
      } else if (st) {
        el.setAttribute(a, st.o); store[a] = null;
      }
    }
    if (el.hasAttribute && el.hasAttribute('data-en-html')) {
      if (lang === 'en') { if (el.__baH == null) { el.__baH = el.innerHTML; el.innerHTML = el.getAttribute('data-en-html'); } }
      else if (el.__baH != null) { el.innerHTML = el.__baH; el.__baH = null; }
    }
  }
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 1, NOSCRIPT: 1 };
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || SKIP[root.tagName]) return;
    doAttrs(root);
    if (root.__baH != null) return; // innerHTML diganti utuh
    for (var c = root.firstChild; c; c = c.nextSibling) walk(c);
  }

  var TITLE_BASE = ' - BoostAja.ID';
  function doTitle() {
    var t = document.title;
    if (lang === 'en') {
      if (document.__baT && t === document.__baT.t) return;
      var core = t.indexOf(TITLE_BASE) > 0 ? t.slice(0, t.indexOf(TITLE_BASE)) : t, tr = lookup(core);
      if (tr == null) return;
      var out = tr + (t.indexOf(TITLE_BASE) > 0 ? TITLE_BASE : '');
      document.__baT = { o: t, t: out }; document.title = out;
    } else if (document.__baT && t === document.__baT.t) { document.title = document.__baT.o; document.__baT = null; }
  }

  function apply() {
    busy = true;
    try { document.documentElement.setAttribute('lang', lang); walk(document.body); doTitle(); updateButtons(); } finally { busy = false; }
  }
  function updateButtons() {
    var n = document.querySelectorAll('[data-lang-label]');
    for (var i = 0; i < n.length; i++) n[i].textContent = lang === 'en' ? 'ID' : 'EN';
  }

  var pending = [], timer = 0;
  function flush() {
    timer = 0;
    var list = pending; pending = [];
    busy = true;
    try { for (var i = 0; i < list.length; i++) walk(list[i]); doTitle(); } finally { busy = false; }
  }
  function queue(n) {
    pending.push(n);
    if (!timer) timer = setTimeout(flush, 30);
  }
  function start() {
    apply();
    var mo = new MutationObserver(function (muts) {
      if (busy) return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) queue(m.addedNodes[j]); }
        else if (m.type === 'characterData') queue(m.target);
        else if (m.type === 'attributes') queue(m.target);
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    var tEl = document.querySelector('title');
    if (tEl) new MutationObserver(function () { if (!busy) doTitle(); }).observe(tEl, { childList: true, characterData: true, subtree: true });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-lang-toggle]');
      if (b) { e.preventDefault(); set(lang === 'en' ? 'id' : 'en'); }
    });
  }

  function set(v) {
    if (v !== 'id' && v !== 'en') return;
    lang = v; save(v);
    apply();
    try { window.dispatchEvent(new CustomEvent('ba:lang', { detail: v })); } catch (e) { /* abaikan */ }
  }

  window.BoostAjaLang = { get: function () { return lang; }, set: set, t: function (s) { if (lang !== 'en') return s; var r = lookup(s); return r == null ? s : r; } };
  document.documentElement.setAttribute('lang', lang);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
