// =====================================================================
// BoostAja.ID - providers.ts  (adapter payment gateway untuk Dynamic QRIS)
//
// Tujuan: index.ts TIDAK tahu provider mana yang dipakai. Untuk mengganti provider
// cukup menambah satu adapter di bawah dan mengisi secret PAYMENT_PROVIDER.
//
// STATUS SAAT INI: belum ada adapter provider yang diaktifkan, karena provider belum dipilih
// dan belum ada akun merchant. Tidak ada API yang dikarang di sini. Selama PAYMENT_PROVIDER
// kosong atau belum terdaftar, pembuatan QRIS ditolak dengan kode PROVIDER_NOT_CONFIGURED
// dan webhook ditolak. Tidak ada tagihan atau pembayaran palsu yang dibuat.
//
// Cara menambah provider: lihat PROVIDER-ADAPTER.md.
// =====================================================================

export type PaymentStatus = "pending" | "paid" | "expired" | "failed";

export interface QrisRequest {
  orderId: string;   // deposits.payment_reference, unik, dikirim sebagai ID pesanan ke provider
  amount: number;    // nominal yang HARUS dibayar di QR (nominal deposit + biaya layanan), rupiah bulat
  expiresAt: Date;   // batas waktu pembayaran dari database
}

export interface QrisResult {
  providerRef: string;  // ID transaksi di sisi provider (dipakai mencocokkan webhook)
  qrString?: string;    // isi QRIS (EMV) untuk dirender menjadi QR di browser
  qrUrl?: string;       // alternatif: URL gambar QR dari provider
  expiresAt?: Date;     // jika provider menentukan batas waktu sendiri
  payableAmount?: number; // total yang benar-benar dibayar pelanggan jika provider menambah biaya (mis. platform fee)
}

export interface StatusResult {
  status: PaymentStatus;
  paidAmount: number | null; // nominal yang tercatat dibayar menurut provider
}

export interface WebhookEvent {
  eventId: string;           // ID unik kejadian dari provider (untuk pencegahan replay)
  providerRef: string;
  status: PaymentStatus;
  paidAmount: number | null;
  payload: unknown;          // isi webhook yang sudah terverifikasi, disimpan di payment_events
}

/** Dilempar adapter jika tanda tangan webhook tidak valid. */
export class WebhookAuthError extends Error {}

export interface PaymentProvider {
  name: string;
  isConfigured(): boolean;
  createQris(req: QrisRequest): Promise<QrisResult>;
  getStatus(providerRef: string): Promise<StatusResult>;
  /** Wajib memverifikasi tanda tangan; lempar WebhookAuthError jika tidak valid. */
  verifyWebhook(headers: Headers, rawBody: string): Promise<WebhookEvent>;
}

/* ---------- Pembantu kriptografi untuk adapter ---------- */

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

export async function sha512Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-512", enc.encode(text)));
}

export async function hmacSha256Hex(key: string, text: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
}

/** Perbandingan waktu-konstan agar tanda tangan tidak bisa ditebak lewat selisih waktu. */
export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/* ---------- Registri provider ----------
   Tambahkan adapter di sini setelah provider dipilih, contoh:
     import { midtrans } from "./midtrans.ts";
     const registry = { midtrans };
   Nama kunci = nilai secret PAYMENT_PROVIDER. Kosong = tidak ada provider aktif. */
import { gopayBridge } from "./gopay-bridge.ts";
import { klikqris } from "./klikqris.ts";
const registry: Record<string, () => PaymentProvider> = { "gopay-bridge": () => gopayBridge, "klikqris": () => klikqris };

export function getProvider(): PaymentProvider | null {
  const name = (Deno.env.get("PAYMENT_PROVIDER") || "").trim().toLowerCase();
  if (!name) return null;
  const make = registry[name];
  return make ? make() : null;
}
