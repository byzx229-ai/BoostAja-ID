// =====================================================================
// BoostAja.ID - adapter "gopay-bridge"
// QRIS dinamis dari QRIS statis GoPay Merchant milik sendiri + konfirmasi pembayaran dari HP merchant.
//
// Alur:
//  1. createQris: QRIS statis (secret QRIS_STATIC) diubah menjadi QRIS dinamis berisi nominal tagihan (tag 54)
//     dan CRC baru. Nominal dibuat UNIK per deposit yang sedang menunggu (lihat app_make_payable_unique).
//  2. Pelanggan scan dan bayar di aplikasi apa pun.
//  3. HP merchant (aplikasi pembaca notifikasi) mengirim isi notifikasi "pembayaran diterima" ke /deposit/webhook.
//  4. verifyWebhook: periksa rahasia, ambil nominal dari teks notifikasi, cari deposit menunggu dengan nominal yang
//     sama persis. Kredit saldo tetap lewat app_process_payment_event (atomik, idempoten, nominal harus cocok).
//
// Rahasia (hanya di Supabase Secrets): QRIS_STATIC, BRIDGE_SECRET. Opsional: BRIDGE_KEYWORDS.
// TIDAK ada API GoPay yang dipakai atau ditebak di sini.
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2.81.1";
import {
  hmacSha256Hex, safeEqual, sha256Hex, WebhookAuthError,
  type PaymentProvider, type QrisRequest, type QrisResult, type StatusResult, type WebhookEvent,
} from "./providers.ts";

const NAME = "gopay-bridge";

function crc16(s: string): string {
  let c = 0xFFFF;
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}

function parseTlv(s: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  let i = 0;
  while (i < s.length) {
    const tag = s.slice(i, i + 2);
    const len = parseInt(s.slice(i + 2, i + 4), 10);
    if (!/^\d{2}$/.test(tag) || !Number.isInteger(len) || i + 4 + len > s.length) throw new Error("QRIS statis tidak valid");
    out.push([tag, s.slice(i + 4, i + 4 + len)]);
    i += 4 + len;
  }
  return out;
}
const tlv = (tag: string, v: string) => tag + String(v.length).padStart(2, "0") + v;

/** QRIS statis -> QRIS dinamis bernominal (EMV QR: tag 01 = 12, tag 54 = nominal, CRC tag 63 dihitung ulang). */
export function toDynamicQris(staticQris: string, amount: number): string {
  const src = staticQris.trim();
  if (!src.startsWith("000201")) throw new Error("QRIS statis tidak valid");
  if (!Number.isInteger(amount) || amount < 1) throw new Error("nominal tidak valid");
  const tags = parseTlv(src).filter(([t]) => t !== "63" && t !== "54");
  let body = "";
  let inserted = false;
  for (const [t, v] of tags) {
    if (!inserted && Number(t) > 54) { body += tlv("54", String(amount)); inserted = true; }
    body += tlv(t, t === "01" ? "12" : v);
  }
  if (!inserted) body += tlv("54", String(amount));
  body += "6304";
  return body + crc16(body);
}

/** Ambil nominal rupiah dari teks notifikasi, mis. "Rp10.073" atau "Rp 10.073,00". */
export function parseAmount(text: string): number | null {
  const m = text.match(/Rp\.?\s*([0-9][0-9.,]*)/i);
  if (!m) return null;
  let n = m[1];
  n = n.replace(/,\d{1,2}$/, "");          // buang sen
  n = n.replace(/[.,]/g, "");               // buang pemisah ribuan
  const v = Number(n);
  return Number.isInteger(v) && v > 0 ? v : null;
}

const env = (k: string) => (Deno.env.get(k) || "").trim();

export const gopayBridge: PaymentProvider & { uniqueAmount: boolean } = {
  name: NAME,
  uniqueAmount: true,
  isConfigured: () => !!env("QRIS_STATIC") && !!env("BRIDGE_SECRET"),

  createQris(req: QrisRequest): Promise<QrisResult> {
    const qr = toDynamicQris(env("QRIS_STATIC"), Math.round(req.amount));
    return Promise.resolve({ providerRef: req.orderId, qrString: qr, expiresAt: req.expiresAt });
  },

  // Tidak ada server provider untuk ditanya; konfirmasi datang dari HP merchant lewat webhook.
  getStatus(_ref: string): Promise<StatusResult> {
    return Promise.resolve({ status: "pending", paidAmount: null });
  },

  async verifyWebhook(headers: Headers, raw: string): Promise<WebhookEvent> {
    const secret = env("BRIDGE_SECRET");
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw); } catch { throw new Error("JSON salah"); }

    // Autentikasi: tanda tangan HMAC (x-bridge-ts + x-bridge-sig) ATAU token statis (x-bridge-token) lewat HTTPS.
    const sig = headers.get("x-bridge-sig") || "";
    const tsH = headers.get("x-bridge-ts") || "";
    if (sig) {
      const ts = Number(tsH);
      if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60_000) throw new WebhookAuthError("waktu kedaluwarsa");
      const expect = await hmacSha256Hex(secret, tsH + "." + raw);
      if (!safeEqual(expect, sig.toLowerCase())) throw new WebhookAuthError("tanda tangan salah");
    } else {
      const tok = headers.get("x-bridge-token") || "";
      if (!tok || !safeEqual(secret, tok)) throw new WebhookAuthError("token salah");
    }

    const text = String(body.text ?? body.message ?? "").slice(0, 1000);
    const title = String(body.title ?? "").slice(0, 200);
    const full = (title + " " + text).trim();
    const kw = new RegExp(env("BRIDGE_KEYWORDS") || "pembayaran|diterima|masuk|received|payment", "i");
    const amount = body.amount != null && Number.isInteger(Number(body.amount)) ? Number(body.amount) : parseAmount(full);
    const isPayment = kw.test(full) && amount != null;

    // Tanpa id/waktu dari HP, pakai jendela 2 menit supaya dua pembayaran terpisah dengan teks sama tidak dianggap satu kejadian.
    const stamp = String(body.ts ?? body.time ?? tsH ?? "") || String(Math.floor(Date.now() / 120000));
    const eventId = String(body.id ?? "") ? "n:" + String(body.id).slice(0, 80) : "h:" + await sha256Hex(stamp + "|" + full);

    let providerRef = "unmatched:" + (amount ?? "none");
    if (isPayment) {
      const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
      const { data } = await admin.from("deposits").select("provider_ref")
        .eq("provider", NAME).eq("status", "pending").eq("payable_amount", amount)
        .gt("expires_at", new Date(Date.now() - 5 * 60_000).toISOString()).limit(2);
      if (data && data.length === 1 && data[0].provider_ref) providerRef = String(data[0].provider_ref);
    }
    return {
      eventId, providerRef,
      status: isPayment ? "paid" : "pending",
      paidAmount: isPayment ? amount : null,
      payload: { source: "phone", title, text, amount, matched: !providerRef.startsWith("unmatched:") },
    };
  },
};
