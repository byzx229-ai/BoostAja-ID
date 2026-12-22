// =====================================================================
// BoostAja.ID - adapter "klikqris"  (KlikQRIS Pulse API, QRIS dinamis)
//
// Dokumentasi yang dipakai (halaman resmi "Dokumentasi API" KlikQRIS Pulse):
//   Live    : https://klikqris.com/api/pulse
//   Sandbox : https://klikqris.com/api/pulse/sandbox
//   Header  : x-api-key, id_merchant, Content-Type: application/json
//   Buat    : POST   {base}/create          {order_id(15-64), id_merchant, amount, keterangan, callback_url}
//   Status  : GET    {base}/status/{order_id}
//   Webhook : POST ke callback_url, status PAID/EXPIRED/FAILED, harus dibalas HTTP 200.
//   Tanda tangan webhook = HMAC-SHA256( "id_merchant|order_id|(int)total_amount", api_key ), hex.
//
// Secret (hanya di Supabase > Edge Functions > Secrets, JANGAN di kode / chat):
//   PAYMENT_PROVIDER        = klikqris
//   KLIKQRIS_API_KEY        = kunci API sesuai mode (kunci Sandbox beda dengan kunci Live)
//   KLIKQRIS_MERCHANT_ID    = ID Merchant
//   KLIKQRIS_MODE           = sandbox (bawaan, aman) | live
//
// KEAMANAN UANG:
//  * MODE SANDBOX TIDAK PERNAH MENAMBAH SALDO. Event "PAID" dari sandbox hanya dicatat (payment_events)
//    dan dibalas 200 agar misi integrasi KlikQRIS selesai. Tidak ada saldo palsu.
//  * Mode sandbox hanya bisa dipakai membuat QRIS oleh Owner (dicek di index.ts).
//  * Saldo masuk hanya lewat app_process_payment_event (atomik, idempoten, nominal harus sama persis).
//  * Platform fee KlikQRIS dibebankan ke pelanggan: total_amount dari KlikQRIS menjadi tagihan sebenarnya
//    (deposits.payable_amount diperbarui lewat app_attach_deposit_qr, selisihnya dicatat di gateway_fee).
//    Saldo yang masuk tetap 100% nominal deposit.
// =====================================================================
import {
  hmacSha256Hex, safeEqual, WebhookAuthError,
  type PaymentProvider, type PaymentStatus, type QrisRequest, type QrisResult, type StatusResult, type WebhookEvent,
} from "./providers.ts";

const NAME = "klikqris";

function env(k: string): string { return (Deno.env.get(k) || "").trim(); }
function isSandbox(): boolean { return env("KLIKQRIS_MODE").toLowerCase() !== "live"; }
function base(): string {
  return isSandbox() ? "https://klikqris.com/api/pulse/sandbox" : "https://klikqris.com/api/pulse";
}
function headers(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "x-api-key": env("KLIKQRIS_API_KEY"),
    "id_merchant": env("KLIKQRIS_MERCHANT_ID"),
  };
}

function mapStatus(s: unknown): PaymentStatus {
  const v = String(s ?? "").toUpperCase();
  if (v === "PAID" || v === "SUCCESS") return "paid";
  if (v === "EXPIRED") return "expired";
  if (v === "FAILED") return "failed";
  return "pending";
}

/** "2026-12-22 13:08:35" (waktu WIB menurut contoh dokumentasi) -> Date. Di luar akal sehat = diabaikan. */
function parseExpiry(s: unknown): Date | undefined {
  const m = String(s ?? "").match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
  if (!m) return undefined;
  const d = new Date(m[1] + "T" + m[2] + "+07:00");
  const ms = d.getTime() - Date.now();
  return Number.isFinite(ms) && ms > 60_000 && ms < 130 * 60_000 ? d : undefined;
}

async function call(method: "GET" | "POST", path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(base() + path, {
    method,
    headers: headers(),
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  let j: Record<string, unknown> = {};
  try { j = JSON.parse(text); } catch { /* bukan JSON */ }
  if (!res.ok || j.status === false) {
    // Catat hanya kode & pesan singkat dari KlikQRIS, tidak mencatat kunci.
    throw new Error("KlikQRIS HTTP " + res.status + ": " + String(j.message ?? text).slice(0, 160));
  }
  return j;
}

export const klikqris: PaymentProvider & { sandbox: boolean } = {
  name: NAME,
  get sandbox() { return isSandbox(); },

  isConfigured(): boolean {
    return env("KLIKQRIS_API_KEY").length > 8 && /^\d{6,64}$/.test(env("KLIKQRIS_MERCHANT_ID"));
  },

  async createQris(req: QrisRequest): Promise<QrisResult> {
    const callback = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "") + "/functions/v1/deposit/webhook";
    const amount = Math.round(req.amount);
    const j = await call("POST", "/create", {
      order_id: req.orderId,
      id_merchant: env("KLIKQRIS_MERCHANT_ID"),
      amount,
      keterangan: "Deposit BoostAja.ID",
      callback_url: callback,
    });
    const d = (j.data ?? {}) as Record<string, unknown>;
    // Platform fee KlikQRIS dibebankan ke pelanggan: total_amount = tagihan kita + platform fee.
    // Dibatasi wajar (maks. Rp1.000 atau 1% nominal) agar angka aneh dari provider tidak lolos.
    const total = Number(d.total_amount);
    const extra = total - amount;
    if (!Number.isInteger(total) || extra < 0 || extra > Math.max(1000, Math.round(amount * 0.01))) {
      throw new Error("total_amount (" + String(d.total_amount) + ") tidak wajar terhadap tagihan (" + amount + ").");
    }
    const qrString = typeof d.qr_content === "string" && d.qr_content.startsWith("000201") ? d.qr_content : undefined;
    const qrUrl = typeof d.qris_url === "string" && d.qris_url.startsWith("https://") ? d.qris_url : undefined;
    if (!qrString && !qrUrl) throw new Error("respons KlikQRIS tidak berisi QR");
    return { providerRef: req.orderId, qrString, qrUrl, expiresAt: parseExpiry(d.expired_at), payableAmount: total };
  },

  async getStatus(providerRef: string): Promise<StatusResult> {
    const j = await call("GET", "/status/" + encodeURIComponent(providerRef));
    const d = (j.data ?? {}) as Record<string, unknown>;
    let st = mapStatus(d.status);
    // Sandbox tidak boleh mengkreditkan saldo sungguhan.
    if (isSandbox() && st === "paid") st = "pending";
    const total = Number(d.total_amount);
    return { status: st, paidAmount: st === "paid" && Number.isFinite(total) ? total : null };
  },

  async verifyWebhook(_h: Headers, raw: string): Promise<WebhookEvent> {
    let p: Record<string, unknown>;
    try { p = JSON.parse(raw); } catch { throw new Error("JSON webhook tidak valid"); }
    // Sebagian format membungkus isi di "data".
    const d = (p.data && typeof p.data === "object" ? p.data : p) as Record<string, unknown>;
    const orderId = String(d.order_id ?? "");
    const total = Number(d.total_amount ?? d.amount);
    const sig = String(d.signature ?? p.signature ?? "").toLowerCase();
    if (!orderId || !Number.isFinite(total) || !sig) throw new WebhookAuthError("webhook tidak lengkap");

    const expected = await hmacSha256Hex(env("KLIKQRIS_API_KEY"), env("KLIKQRIS_MERCHANT_ID") + "|" + orderId + "|" + Math.trunc(total));
    if (!safeEqual(expected, sig)) throw new WebhookAuthError("tanda tangan tidak cocok");

    let status = mapStatus(d.status);
    const sandbox = isSandbox();
    if (sandbox && status === "paid") status = "pending"; // dicatat saja, TIDAK mengkredit saldo
    return {
      eventId: NAME + (sandbox ? ":sbx:" : ":") + orderId + ":" + String(d.status ?? "").toUpperCase(),
      providerRef: orderId,
      status,
      paidAmount: status === "paid" ? Math.trunc(total) : null,
      payload: { order_id: orderId, status: d.status, total_amount: total, sandbox, reference_no: d.reference_no ?? null },
    };
  },
};
