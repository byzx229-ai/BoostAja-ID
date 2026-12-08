# Menambah adapter payment gateway

File: `supabase/functions/deposit/providers.ts`. Antarmuka `PaymentProvider`:

| Method | Tugas |
|---|---|
| `name` | Nama unik, disimpan di `deposits.provider` dan `payment_events.provider` |
| `isConfigured()` | `true` hanya jika semua secret yang dibutuhkan terisi |
| `createQris({orderId, amount, expiresAt})` | Minta Dynamic QRIS ke provider. `amount` = total bayar (nominal + biaya). Kembalikan `providerRef` dan `qrString` (atau `qrUrl`) |
| `getStatus(providerRef)` | Tanya status langsung ke server provider. Kembalikan `status` (pending/paid/expired/failed) dan `paidAmount` |
| `verifyWebhook(headers, rawBody)` | Verifikasi tanda tangan. Lempar `WebhookAuthError` jika salah. Kembalikan `eventId` UNIK per kejadian, `providerRef`, `status`, `paidAmount` |

Aturan:
- Tulis adapter dari dokumentasi resmi provider. Jangan menebak endpoint, nama field, atau cara tanda tangan.
- Baca kunci API hanya dari `Deno.env.get(...)` (Secrets). Jangan taruh di kode.
- Gunakan `safeEqual`, `hmacSha256Hex`, `sha256Hex`, `sha512Hex` dari providers.ts untuk membandingkan tanda tangan.
- `paidAmount` harus nominal dari provider (bukan dari browser). Database menolak kredit jika berbeda dari tagihan.
- Daftarkan di `registry`, mis. `const registry = { namaprovider: () => namaProvider }`, lalu isi secret `PAYMENT_PROVIDER=namaprovider`.
- Deploy ulang fungsi `deposit` setelah adapter ditambahkan.
