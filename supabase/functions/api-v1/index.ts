// =====================================================================
// BoostAja.ID - Edge Function "api-v1"  (API publik untuk pelanggan/reseller)
//   POST  key=<API key>  action=profile | services | order | status
// Kunci API pelanggan hanya disimpan sebagai hash SHA-256 di database. Pesanan dibuat lewat create_order
// (aturan saldo, anti double order, validasi sama persis dengan di website). Tidak ada kunci penyedia di sini.
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2.81.1";

const URL_ = Deno.env.get("SUPABASE_URL") ?? "";
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(URL_, SR, { auth: { persistSession: false, autoRefreshToken: false } });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FINAL = ["completed", "cancelled", "failed", "partial"];
const HEAD = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS" };

const ok = (data: unknown) => new Response(JSON.stringify({ status: true, data }), { status: 200, headers: { ...HEAD, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const bad = (http: number, code: string, message: string) =>
  new Response(JSON.stringify({ status: false, error: { code, message } }), { status: http, headers: { ...HEAD, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const MSG: Record<string, [number, string]> = {
  INSUFFICIENT_BALANCE: [402, "Saldo tidak cukup."],
  SERVICE_UNAVAILABLE: [400, "Layanan tidak tersedia atau nonaktif."],
  QUANTITY_OUT_OF_RANGE: [400, "Jumlah di luar batas minimum/maksimum layanan."],
  QUANTITY_INVALID: [400, "Jumlah harus angka bulat lebih dari 0."],
  TARGET_INVALID: [400, "Target tidak valid (tanpa spasi, 3-500 karakter)."],
  ACCOUNT_BLOCKED: [403, "Akun tidak aktif."],
  PRICE_INVALID: [400, "Harga layanan tidak valid."],
};

// Pembatas sederhana per kunci (per instance): 60 permintaan / menit
const hits = new Map<string, number[]>();
function limited(id: string): boolean {
  const now = Date.now();
  const arr = (hits.get(id) ?? []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(id, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 60;
}

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function callProvider(body: Record<string, unknown>): Promise<void> {
  try {
    await fetch(URL_ + "/functions/v1/smm-provider", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + SR }, body: JSON.stringify(body),
    });
  } catch (_) { /* pesanan tetap tersimpan; sinkron berikutnya akan mencoba lagi */ }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: HEAD });
  if (req.method !== "POST") return bad(405, "METHOD_NOT_ALLOWED", "Gunakan metode POST.");
  try {
    const text = await req.text();
    if (text.length > 20000) return bad(413, "TOO_LARGE", "Permintaan terlalu besar.");
    const ctype = req.headers.get("Content-Type") ?? "";
    let b: Record<string, any> = {};
    if (ctype.includes("application/json")) { try { b = JSON.parse(text || "{}"); } catch { return bad(400, "BAD_JSON", "Format JSON salah."); } }
    else b = Object.fromEntries(new URLSearchParams(text));

    const key = String(b.key ?? b.api_key ?? "").trim();
    if (!/^ba_[0-9a-f]{64}$/.test(key)) return bad(401, "KEY_INVALID", "API key tidak valid.");
    const hash = await sha256(key);
    if (limited(hash)) return bad(429, "RATE_LIMIT", "Terlalu banyak permintaan. Maksimal 60 per menit.");
    const au = await admin.rpc("api_authenticate", { p_hash: hash });
    const uid = au.data as string | null;
    if (au.error || !uid) return bad(401, "KEY_INVALID", "API key tidak valid atau akun tidak aktif.");
    const action = String(b.action ?? "");

    if (action === "profile") {
      const bal = await admin.rpc("app_user_balance", { p_user: uid });
      const balance = bal.error ? 0 : bal.data;
      const p = await admin.from("profiles").select("username").eq("id", uid).maybeSingle();
      return ok({ username: p.data?.username ?? null, balance: Number(balance ?? 0) });
    }

    if (action === "services") {
      const r = await admin.from("services").select("id, name, platform, description, price_per_1000, min_quantity, max_quantity")
        .eq("is_active", true).order("price_per_1000", { ascending: true }).limit(5000);
      return ok((r.data ?? []).map((s) => ({
        id: s.id, name: s.name, category: s.platform, description: s.description ?? "",
        rate: Number(s.price_per_1000), min: s.min_quantity, max: s.max_quantity,
      })));
    }

    if (action === "order") {
      const service = Number(b.service);
      const quantity = Number(b.quantity);
      const target = String(b.target ?? "").trim();
      if (!Number.isInteger(service) || service <= 0) return bad(400, "SERVICE_INVALID", "Parameter service tidak valid.");
      if (!Number.isInteger(quantity) || quantity <= 0) return bad(400, "QUANTITY_INVALID", MSG.QUANTITY_INVALID[1]);
      const r = await admin.rpc("api_create_order", { p_user: uid, p_service_id: service, p_target: target, p_quantity: quantity });
      if (r.error) {
        const m = MSG[String(r.error.message).trim()];
        return m ? bad(m[0], String(r.error.message).trim(), m[1]) : bad(500, "SERVER_ERROR", "Pesanan tidak dapat dibuat saat ini.");
      }
      const d: any = r.data;
      if (d && d.ok === false && d.code === "ORDER_LOCKED") {
        return bad(409, "ORDER_LOCKED", "Target ini masih punya pesanan yang berjalan atau masa tunggu belum selesai.");
      }
      await callProvider({ action: "forward", order_id: d.order_id });
      return ok({ id: d.order_id, charge: Number(d.total), balance: Number(d.balance), status: d.status });
    }

    if (action === "status") {
      const ids = String(b.id ?? b.ids ?? "").split(",").map((x) => x.trim()).filter(Boolean);
      if (!ids.length || ids.length > 50 || ids.some((x) => !UUID_RE.test(x))) return bad(400, "ID_INVALID", "Parameter id: 1-50 ID pesanan (UUID) dipisah koma.");
      const rows = await admin.from("orders").select("id, status, quantity, remains, created_at, total_price, services(name)").eq("user_id", uid).in("id", ids);
      const out: Record<string, unknown> = {};
      for (const id of ids) out[id] = { error: "NOT_FOUND" };
      const active = (rows.data ?? []).filter((o: any) => !FINAL.includes(o.status));
      for (const o of active.slice(0, 5)) await callProvider({ action: "sync", order_id: o.id });
      const fresh = active.length ? await admin.from("orders").select("id, status, quantity, remains, created_at, total_price, services(name)").eq("user_id", uid).in("id", ids) : rows;
      for (const o of (fresh.data ?? []) as any[]) {
        out[o.id] = { status: o.status, service: o.services?.name ?? null, quantity: o.quantity, remains: o.remains, charge: Number(o.total_price), created_at: o.created_at };
      }
      return ok(out);
    }

    return bad(400, "ACTION_INVALID", "action harus salah satu dari: profile, services, order, status.");
  } catch (_e) {
    return bad(500, "SERVER_ERROR", "Terjadi kesalahan di server.");
  }
});
