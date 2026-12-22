// =====================================================================
// BoostAja.ID - Edge Function "deposit"  (Dynamic QRIS)
//
// Tiga rute dalam satu fungsi (deploy dengan verify_jwt = false; rute pelanggan
// memeriksa JWT sendiri di bawah, rute webhook memeriksa tanda tangan provider):
//   POST /deposit            {"action":"create","amount":10000}      -> buat QRIS   (wajib login)
//   POST /deposit            {"action":"status","deposit_id":"..."}  -> cek status  (wajib login)
//   POST /deposit/webhook    dikirim provider pembayaran             -> kredit saldo
//
// Secret yang dipakai (Supabase > Edge Functions > Secrets):
//   PAYMENT_PROVIDER       nama provider terdaftar di providers.ts (kosong = nonaktif)
//   ALLOWED_ORIGINS        opsional, daftar origin dipisah koma
//   (SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY disediakan otomatis oleh Supabase)
// Secret khusus provider (server key, dsb.) dibaca oleh adapter masing-masing.
//
// Uang hanya berubah lewat fungsi database app_process_payment_event (atomik, idempoten).
// Fungsi ini TIDAK PERNAH menambah saldo berdasarkan data dari browser.
// =====================================================================

import { createClient } from "npm:@supabase/supabase-js@2.81.1";
import { getProvider, WebhookAuthError } from "./providers.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://boostaja.my.id,https://www.boostaja.my.id,https://byzx229-ai.github.io,http://localhost:8765,http://127.0.0.1:8765")
  .split(",").map((s) => s.trim()).filter(Boolean);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 100_000;

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (ALLOWED_ORIGINS.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function fail(req: Request, status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return json(req, status, { error: { code, message, ...extra } });
}

// Hanya kolom yang aman dikirim ke browser pelanggan
const PUBLIC_COLS =
  "id, amount, fee_percent, fee_amount, payable_amount, status, payment_method, payment_reference, " +
  "qr_string, qr_url, expires_at, created_at, paid_at, gateway_fee";

async function getUser(req: Request): Promise<string | null> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user.id;
}

// Mode sandbox (uji coba) tidak boleh dipakai pelanggan: hanya Owner aktif.
async function isOwner(userId: string): Promise<boolean> {
  const r = await admin.from("profiles").select("role,status").eq("id", userId).maybeSingle();
  return r.data?.role === "owner" && r.data?.status === "active";
}

function dbCode(err: { message?: string } | null): string {
  const m = (err?.message ?? "").trim();
  return /^[A-Z_]+$/.test(m) ? m : "DB_ERROR";
}

/* ------------------------- Buat QRIS ------------------------- */
async function handleCreate(req: Request, userId: string, body: Record<string, unknown>) {
  const provider = getProvider();
  if (!provider || !provider.isConfigured()) {
    return fail(req, 503, "PROVIDER_NOT_CONFIGURED",
      "Deposit otomatis belum diaktifkan. Hubungi admin untuk isi saldo.");
  }

  if ((provider as { sandbox?: boolean }).sandbox && !(await isOwner(userId))) {
    return fail(req, 503, "PROVIDER_NOT_CONFIGURED",
      "Deposit otomatis belum diaktifkan. Hubungi admin untuk isi saldo.");
  }

  const amount = typeof body.amount === "number" ? body.amount : Number(String(body.amount ?? "").trim());
  if (!Number.isFinite(amount)) return fail(req, 400, "AMOUNT_INVALID", "Nominal tidak valid.");

  const created = await admin.rpc("app_create_deposit", { p_user: userId, p_amount: amount });
  if (created.error || !created.data) {
    const code = dbCode(created.error);
    if (code === "AMOUNT_TOO_LOW") {
      const s = await admin.from("deposit_settings").select("min_amount").eq("id", true).maybeSingle();
      const min = Number(s.data?.min_amount ?? 1000);
      return fail(req, 400, code, "Minimal deposit Rp" + min.toLocaleString("id-ID") + ".", { min_amount: min });
    }
    if (code === "AMOUNT_INVALID" || code === "AMOUNT_TOO_HIGH") return fail(req, 400, code, "Nominal tidak valid.");
    if (code === "TOO_MANY_PENDING") {
      return fail(req, 429, code, "Masih ada 3 deposit yang menunggu pembayaran. Selesaikan atau tunggu kedaluwarsa.");
    }
    console.error("[deposit] app_create_deposit gagal:", created.error?.message);
    return fail(req, 500, "DB_ERROR", "Deposit tidak dapat dibuat saat ini. Coba lagi.");
  }
  let dep = created.data as Record<string, unknown>;
  const depositId = String(dep.id);

  // Provider berbasis notifikasi HP mencocokkan pembayaran lewat nominal, jadi nominal harus unik per deposit menunggu.
  if ((provider as { uniqueAmount?: boolean }).uniqueAmount) {
    const u = await admin.rpc("app_make_payable_unique", { p_deposit: depositId });
    if (u.error || !u.data) {
      await admin.rpc("app_fail_deposit", { p_deposit: depositId, p_reason: "Nominal unik tidak tersedia" });
      return fail(req, 429, "BUSY", "Sedang ramai, coba lagi beberapa menit.");
    }
    dep = u.data as Record<string, unknown>;
  }

  try {
    const qr = await provider.createQris({
      orderId: String(dep.payment_reference),
      amount: Number(dep.payable_amount),
      expiresAt: new Date(String(dep.expires_at)),
    });
    if (!qr || !qr.providerRef || (!qr.qrString && !qr.qrUrl)) throw new Error("respons provider tidak lengkap");

    const attached = await admin.rpc("app_attach_deposit_qr", {
      p_deposit: depositId,
      p_provider: provider.name,
      p_provider_ref: qr.providerRef,
      p_qr_string: qr.qrString ?? null,
      p_qr_url: qr.qrUrl ?? null,
      p_expires_at: qr.expiresAt ? qr.expiresAt.toISOString() : null,
      p_payable: qr.payableAmount ?? null,
    });
    if (attached.error) throw new Error("simpan QR gagal: " + attached.error.message);

    const row = await admin.from("deposits").select(PUBLIC_COLS).eq("id", depositId).single();
    return json(req, 200, { deposit: row.data, server_time: new Date().toISOString() });
  } catch (e) {
    console.error("[deposit] provider gagal:", (e as Error).message);
    await admin.rpc("app_fail_deposit", { p_deposit: depositId, p_reason: "Provider gagal membuat QRIS" });
    return fail(req, 502, "PROVIDER_ERROR", "QRIS tidak dapat dibuat saat ini. Coba lagi beberapa saat.");
  }
}

/* ------------------------- Cek status ------------------------- */
async function handleStatus(req: Request, userId: string, body: Record<string, unknown>) {
  const id = String(body.deposit_id ?? "");
  if (!UUID_RE.test(id)) return fail(req, 400, "ID_INVALID", "ID deposit tidak valid.");

  await admin.rpc("app_expire_deposits", { p_user: userId });

  const found = await admin.from("deposits")
    .select(PUBLIC_COLS + ", provider, provider_ref")
    .eq("id", id).eq("user_id", userId).maybeSingle();
  if (found.error) return fail(req, 500, "DB_ERROR", "Status tidak dapat dibaca saat ini.");
  if (!found.data) return fail(req, 404, "NOT_FOUND", "Deposit tidak ditemukan.");

  const row = found.data as Record<string, unknown>;
  if (row.status === "pending" && row.provider && row.provider_ref) {
    const provider = getProvider();
    if (provider && provider.isConfigured() && provider.name === row.provider) {
      try {
        // Status diambil langsung dari server provider, bukan dari browser.
        const st = await provider.getStatus(String(row.provider_ref));
        if (st.status !== "pending") {
          const r = await admin.rpc("app_process_payment_event", {
            p_provider: provider.name,
            p_event_id: "status:" + row.provider_ref + ":" + st.status,
            p_provider_ref: String(row.provider_ref),
            p_status: st.status,
            p_paid_amount: st.paidAmount,
            p_payload: { source: "status_check" },
            p_signature_valid: true,
          });
          if (r.error) console.error("[deposit] proses status gagal:", r.error.message);
        }
      } catch (e) {
        console.error("[deposit] cek status provider gagal:", (e as Error).message);
      }
    }
  }

  const fresh = await admin.from("deposits").select(PUBLIC_COLS).eq("id", id).eq("user_id", userId).single();
  return json(req, 200, { deposit: fresh.data, server_time: new Date().toISOString() });
}

/* ------------------------- Webhook ------------------------- */
async function handleWebhook(req: Request) {
  const provider = getProvider();
  if (!provider || !provider.isConfigured()) {
    // Diagnosis aman: hanya nama provider, panjang, dan status ada/tidak. Nilai rahasia TIDAK dicatat.
    const pp = Deno.env.get("PAYMENT_PROVIDER");
    const qs = (Deno.env.get("QRIS_STATIC") || "").trim();
    const bs = (Deno.env.get("BRIDGE_SECRET") || "").trim();
    console.warn("[deposit] provider belum aktif:", JSON.stringify({
      PAYMENT_PROVIDER: pp == null ? "(tidak ada)" : pp, provider_dikenal: !!provider,
      QRIS_STATIC_ada: qs.length > 0, QRIS_STATIC_awalan_benar: qs.startsWith("000201"), QRIS_STATIC_panjang: qs.length,
      BRIDGE_SECRET_ada: bs.length > 0, BRIDGE_SECRET_panjang: bs.length,
    }));
    return fail(req, 503, "PROVIDER_NOT_CONFIGURED", "Provider belum dikonfigurasi.");
  }
  const raw = await req.text();
  if (raw.length > MAX_BODY) return fail(req, 413, "TOO_LARGE", "Terlalu besar.");

  let ev;
  try {
    ev = await provider.verifyWebhook(req.headers, raw);
  } catch (e) {
    if (e instanceof WebhookAuthError) {
      console.warn("[deposit] webhook ditolak: tanda tangan tidak valid");
      return fail(req, 401, "INVALID_SIGNATURE", "Tanda tangan tidak valid.");
    }
    console.error("[deposit] webhook tidak dapat dibaca:", (e as Error).message);
    return fail(req, 400, "BAD_REQUEST", "Webhook tidak dapat dibaca.");
  }

  // Notifikasi HP yang bukan pembayaran (status pending) tidak perlu dicatat.
  if (ev.status === "pending" && ev.providerRef.startsWith("unmatched:")) return json(req, 200, { ok: true, result: "ignored" });

  const r = await admin.rpc("app_process_payment_event", {
    p_provider: provider.name,
    p_event_id: ev.eventId,
    p_provider_ref: ev.providerRef,
    p_status: ev.status,
    p_paid_amount: ev.paidAmount,
    p_payload: ev.payload ?? null,
    p_signature_valid: true,
  });
  if (r.error) {
    console.error("[deposit] proses webhook gagal:", r.error.message);
    return fail(req, 500, "DB_ERROR", "Gagal memproses, provider akan mencoba lagi."); // 5xx = provider mengirim ulang
  }
  const result = (r.data as { result?: string } | null)?.result ?? "unknown";
  if (result === "amount_mismatch" || result.startsWith("paid_after_") || result === "deposit_not_found") {
    console.warn("[deposit] webhook perlu diperiksa admin:", result, ev.providerRef);
  }
  return json(req, 200, { ok: true, result });
}

/* ------------------------- Router ------------------------- */
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return fail(req, 405, "METHOD_NOT_ALLOWED", "Metode tidak diizinkan.");

  try {
    const path = new URL(req.url).pathname.replace(/\/+$/, "");
    if (path.endsWith("/webhook")) return await handleWebhook(req);

    const userId = await getUser(req);
    if (!userId) return fail(req, 401, "UNAUTHORIZED", "Silakan login terlebih dahulu.");

    const text = await req.text();
    if (text.length > 2000) return fail(req, 413, "TOO_LARGE", "Permintaan terlalu besar.");
    let body: Record<string, unknown> = {};
    try { body = JSON.parse(text || "{}"); } catch { return fail(req, 400, "BAD_JSON", "Format permintaan salah."); }

    if (body.action === "config") {
      const p = getProvider();
      let on = !!(p && p.isConfigured());
      if (on && (p as { sandbox?: boolean }).sandbox) on = await isOwner(userId);
      return json(req, 200, { enabled: on });
    }
    if (body.action === "create") return await handleCreate(req, userId, body);
    if (body.action === "status") return await handleStatus(req, userId, body);
    return fail(req, 400, "UNKNOWN_ACTION", "Aksi tidak dikenal.");
  } catch (e) {
    console.error("[deposit] kesalahan tak terduga:", (e as Error).message);
    return fail(req, 500, "INTERNAL", "Terjadi kesalahan. Coba lagi.");
  }
});
