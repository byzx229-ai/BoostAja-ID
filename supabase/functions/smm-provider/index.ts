// =====================================================================
// BoostAja.ID - Edge Function "smm-provider"  (penghubung ke panel penyedia, API v2 gaya SMM)
//   Pelanggan (login): forward {order_id} | sync {order_id?} | refill {order_id}
//   Owner / Staff berizin: balance | list_services | import_services | sync (semua) 
// Kunci API HANYA di Supabase Secrets: SMM_API_KEY (wajib), SMM_API_URL (opsional, bawaan di bawah).
// Kunci tidak pernah dikirim ke browser maupun dicatat di log/audit.
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2.81.1";

const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false, autoRefreshToken: false },
});
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const API_URL = Deno.env.get("SMM_API_URL") || "https://smmindonesia.com/api/v2";
const API_KEY = Deno.env.get("SMM_API_KEY") || "";
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://boostaja.my.id,https://www.boostaja.my.id,https://byzx229-ai.github.io,http://localhost:8765,http://127.0.0.1:8765")
  .split(",").map((s) => s.trim()).filter(Boolean);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FINAL = ["completed", "cancelled", "failed", "partial"];

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("Origin") ?? "";
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
  };
  if (ALLOWED_ORIGINS.includes(o)) h["Access-Control-Allow-Origin"] = o;
  return h;
}
const reply = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (req: Request, status: number, code: string, message: string) => reply(req, status, { error: { code, message } });

class ProviderError extends Error { constructor(public kind: "config" | "network" | "api", msg: string) { super(msg); } }

// Satu panggilan ke penyedia. "api" = penyedia menjawab dengan {error}; "network" = hasil tidak pasti.
async function provider(params: Record<string, string>): Promise<any> {
  if (!API_KEY) throw new ProviderError("config", "Kunci API penyedia belum dipasang.");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const res = await fetch(API_URL, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
      body: new URLSearchParams({ key: API_KEY, ...params }).toString(),
    });
    const text = await res.text();
    let data: any;
    try { data = JSON.parse(text); } catch { throw new ProviderError("network", "Jawaban penyedia bukan JSON (HTTP " + res.status + ")."); }
    if (data && !Array.isArray(data) && typeof data.error === "string") throw new ProviderError("api", data.error);
    return data;
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    throw new ProviderError("network", "Penyedia tidak dapat dihubungi.");
  } finally { clearTimeout(timer); }
}


// ---- Penyedia kedua: mirai-pedia (api_key + secret_key, semua POST, jawaban JSON {status, data|message, errors}) ----
// Aktif otomatis bila rahasia MIRAI_SECRET_KEY terpasang. Kunci hanya di Supabase Secrets.
const MIRAI_URL = (Deno.env.get("MIRAI_API_URL") || "https://api.mirai-pedia.com").replace(/\/+$/, "");
const MIRAI_KEY = Deno.env.get("MIRAI_API_KEY") || "";
const MIRAI_SECRET = Deno.env.get("MIRAI_SECRET_KEY") || "";
const MIRAI_ON = !!MIRAI_SECRET;

async function mirai(path: string, params: Record<string, string>): Promise<any> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const fd = new FormData();
    if (MIRAI_KEY) fd.append("api_key", MIRAI_KEY);
    fd.append("secret_key", MIRAI_SECRET);
    for (const [k, v] of Object.entries(params)) fd.append(k, v);
    const res = await fetch(MIRAI_URL + path, { method: "POST", body: fd, signal: ctl.signal, headers: { "Accept": "application/json" } });
    const text = await res.text();
    let data: any;
    try { data = JSON.parse(text); } catch { throw new ProviderError("network", "Jawaban penyedia bukan JSON (HTTP " + res.status + ")."); }
    if (data && data.status === false) {
      const errs = Array.isArray(data.errors) ? data.errors.map(String).join("; ") : "";
      throw new ProviderError("api", (String(data.message ?? "Ditolak penyedia") + (errs ? ": " + errs : "")).slice(0, 300));
    }
    return data?.data;
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    throw new ProviderError("network", "Penyedia tidak dapat dihubungi.");
  } finally { clearTimeout(timer); }
}


// ---- Medanpedia (api_id + api_key, semua POST form, jawaban JSON {status, msg, data}) ----
// Aktif bila MEDAN_API_ID dan MEDAN_API_KEY terpasang di Supabase Secrets. Prioritas: Medanpedia > mirai-pedia > panel gaya SMM v2.
const MEDAN_URL = (Deno.env.get("MEDAN_API_URL") || "https://api.medanpedia.co.id").replace(/\/+$/, "");
const MEDAN_ID = Deno.env.get("MEDAN_API_ID") || "";
const MEDAN_KEY = Deno.env.get("MEDAN_API_KEY") || "";
const MEDAN = !!(MEDAN_ID && MEDAN_KEY);
const MIRAI = MIRAI_ON && !MEDAN;
const CONFIGURED = MEDAN || MIRAI || !!API_KEY;
const MEDAN_CANCEL_PATH = (Deno.env.get("MEDAN_CANCEL_PATH") || "").trim(); // path endpoint batal Medanpedia (mis. "/cancel"); kosong = belum aktif
const NO_REFILL = MEDAN || MIRAI; // refill otomatis belum didukung untuk penyedia ini

async function medan(path: string, params: Record<string, string>): Promise<any> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const res = await fetch(MEDAN_URL + path, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
      body: new URLSearchParams({ api_id: MEDAN_ID, api_key: MEDAN_KEY, ...params }).toString(),
    });
    const text = await res.text();
    let data: any;
    try { data = JSON.parse(text); } catch { throw new ProviderError("network", "Jawaban penyedia bukan JSON (HTTP " + res.status + ")."); }
    if (data && data.status === false) throw new ProviderError("api", String(data.msg ?? data.message ?? "Ditolak penyedia").slice(0, 300));
    return data;
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    throw new ProviderError("network", "Penyedia tidak dapat dihubungi.");
  } finally { clearTimeout(timer); }
}

// ---- lapisan penghubung: sisa kode tidak peduli penyedia mana yang dipakai ----
async function pBalance(): Promise<{ balance: string; currency: string }> {
  if (MEDAN) { const r = await medan("/profile", {}); return { balance: String(r?.data?.balance ?? ""), currency: "IDR" }; }
  if (MIRAI) { const d = await mirai("/account/profile", {}); return { balance: String(d?.balance ?? ""), currency: "IDR" }; }
  const b = await provider({ action: "balance" });
  return { balance: String(b?.balance ?? ""), currency: String(b?.currency ?? "") };
}
// Hasil seragam: [{service, name, category, rate (harga per 1000), min, max}]
async function pServices(): Promise<any[] | null> {
  if (MEDAN) {
    const r = await medan("/services", {});
    const d = r?.data;
    if (!Array.isArray(d)) return null;
    // Hanya tipe "default" (target + jumlah). Package, komentar kustom, dll butuh parameter lain dan dilewati.
    return d.filter((x: any) => String(x?.type ?? "default").toLowerCase() === "default")
      .map((x: any) => ({ service: x.id, name: x.name, category: x.category, rate: x.price, min: x.min, max: x.max }));
  }
  if (MIRAI) {
    const d = await mirai("/services", {});
    if (!Array.isArray(d)) return null;
    // Hanya tipe "primary" (target + jumlah). Tipe lain (mis. komentar kustom) butuh parameter tambahan dan dilewati.
    return d.filter((x: any) => String(x?.type ?? "primary").toLowerCase() === "primary")
      .map((x: any) => ({ service: x.id, name: x.name, category: x.category, rate: x.price, min: x.min, max: x.max }));
  }
  const l = await provider({ action: "services" });
  return Array.isArray(l) ? l : null;
}
async function pAdd(service: string, link: string, quantity: string): Promise<string | null> {
  if (MEDAN) { const r = await medan("/order", { service, target: link, quantity }); const id = r?.data?.id; return id == null ? null : String(id); }
  if (MIRAI) { const d = await mirai("/order/create", { service_id: service, target: link, quantity }); return d?.ref_id == null ? null : String(d.ref_id); }
  const r = await provider({ action: "add", service, link, quantity });
  return r?.order == null ? null : String(r.order);
}
async function pStatus(ids: string[]): Promise<any> {
  if (MEDAN) {
    // Massal: {orders: {"id": {status, remains, ...}}}; satu pesanan bisa kembali sebagai {data: {...}}.
    const r = await medan("/status", { id: ids.join(",") });
    if (r?.orders && typeof r.orders === "object") return r.orders;
    if (r?.data && ids.length === 1) return { [ids[0]]: r.data };
    return {};
  }
  if (MIRAI) return await mirai("/order/status", { ref_id: ids.join(", ") });
  return await provider({ action: "status", orders: ids.join(",") });
}

const mapStatus = (s: unknown): string | null => {
  const v = String(s ?? "").toLowerCase().replace(/[\s_-]+/g, "");
  if (v === "pending") return "pending";
  if (v === "processing") return "processing";
  if (v === "inprogress") return "in_progress";
  if (v === "completed" || v === "complete" || v === "success") return "completed";
  if (v === "partial") return "partial";
  if (v === "canceled" || v === "cancelled" || v === "refunded" || v === "refund") return "cancelled";
  if (v === "failed" || v === "fail" || v === "error") return "failed";
  return null;
};
const guessPlatform = (cat: string): string => {
  const c = cat.toLowerCase();
  for (const p of ["instagram", "tiktok", "youtube", "facebook", "telegram", "twitter", "spotify", "shopee", "threads", "soundcloud", "whatsapp", "google"]) if (c.includes(p)) return p;
  if (/\bx\b/.test(c)) return "twitter";
  if (/website|web traffic|traffic|seo/.test(c)) return "website";
  return "lainnya";
};
const retryable = (m: string) => /balance|fund|saldo|insufficient|not enough|whitelist|ip anda|secret_key|api_key|unauthor|invalid key|kunci|kredensial|credential/i.test(m);

// ---- meneruskan satu pesanan ke penyedia (aman terhadap ganda) ----
async function forwardOrder(id: string): Promise<Record<string, unknown>> {
  if (!CONFIGURED) return { skipped: "PROVIDER_NOT_CONFIGURED" };
  // Klaim atomik: hanya satu pemanggil yang boleh mengirim.
  const claim = await admin.from("orders").update({ provider_claimed_at: new Date().toISOString() })
    .eq("id", id).eq("status", "pending").is("provider_order_id", null).is("provider_claimed_at", null)
    .select("id, target_url, quantity, service_id").maybeSingle();
  if (!claim.data) return { skipped: "ALREADY_HANDLED" };
  const o = claim.data;
  const svc = await admin.from("services").select("provider_service_id").eq("id", o.service_id).maybeSingle();
  const psid = svc.data?.provider_service_id;
  if (!psid) {
    await admin.from("orders").update({ provider_claimed_at: null }).eq("id", id);
    return { skipped: "NO_PROVIDER_SERVICE" };
  }
  try {
    const pid = await pAdd(String(psid), String(o.target_url), String(o.quantity));
    if (pid == null) throw new ProviderError("network", "Penyedia tidak mengembalikan nomor pesanan.");
    await admin.from("orders").update({ provider_order_id: String(pid), provider_status: "Pending", provider_error: null,
      provider_synced_at: new Date().toISOString() }).eq("id", id);
    return { forwarded: true };
  } catch (e) {
    const err = e instanceof ProviderError ? e : new ProviderError("network", "Kesalahan tidak dikenal.");
    if (err.kind === "api" && retryable(err.message)) {
      // Masalah di sisi saldo penyedia: pelanggan tidak dirugikan, coba lagi nanti.
      await admin.from("orders").update({ provider_claimed_at: null, provider_error: err.message.slice(0, 300) }).eq("id", id);
      return { pending: true, retry: true };
    }
    if (err.kind === "api") {
      // Ditolak jelas oleh penyedia (mis. link tidak valid): pesanan gagal dan dana dikembalikan penuh, sekali.
      await admin.from("orders").update({ provider_error: err.message.slice(0, 300) }).eq("id", id);
      try { await admin.rpc("app_apply_order_status", { p_id: id, p_status: "failed", p_remains: null, p_actor: null }); } catch (_) { /* sudah final */ }
      return { failed: true, reason: err.message.slice(0, 200) };
    }
    // Jaringan/jawaban tidak jelas: pesanan MUNGKIN sudah masuk di penyedia. Jangan kirim ulang otomatis.
    await admin.from("orders").update({ provider_error: ("TIDAK PASTI - cek manual di panel penyedia: " + err.message).slice(0, 300) }).eq("id", id);
    return { uncertain: true };
  }
}

// ---- sinkron status dari penyedia ----
async function syncOrders(rows: any[]): Promise<number> {
  let changed = 0;
  for (let i = 0; i < rows.length; i += 20) {
    const chunk = rows.slice(i, i + 20);
    let res: any;
    try { res = await pStatus(chunk.map((r) => String(r.provider_order_id))); } catch { continue; }
    for (const row of chunk) {
      const d = res?.[row.provider_order_id];
      if (!d || d.error) continue;
      const st = mapStatus(d.status);
      await admin.from("orders").update({ provider_status: String(d.status ?? "").slice(0, 40), provider_synced_at: new Date().toISOString() }).eq("id", row.id);
      if (!st || st === row.status) continue;
      const remains = st === "partial" ? Math.max(1, Math.min(row.quantity, Number(d.remains) || 0)) : null;
      if (st === "partial" && !(Number(d.remains) > 0)) continue;
      const r = await admin.rpc("app_apply_order_status", { p_id: row.id, p_status: st, p_remains: remains, p_actor: null });
      if (!r.error) changed++;
    }
  }
  return changed;
}
async function syncRefills(rows: any[]): Promise<void> {
  for (const row of rows) {
    try {
      const r = await provider({ action: "refill_status", refill: String(row.provider_refill_id) });
      const s = String(r?.status ?? "").toLowerCase();
      if (s === "completed") await admin.from("orders").update({ refill_status: "completed" }).eq("id", row.id);
    } catch { /* coba lagi pada sinkron berikutnya */ }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, 405, "METHOD_NOT_ALLOWED", "Metode tidak diizinkan.");
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    // Panggilan internal dari Edge Function api-v1 (memakai service role, tidak pernah keluar dari server)
    if (token && SERVICE_KEY && token === SERVICE_KEY) {
      let ib: Record<string, any> = {};
      try { ib = JSON.parse((await req.text()) || "{}"); } catch { return fail(req, 400, "BAD_JSON", "Format permintaan salah."); }
      const oid = String(ib.order_id ?? "");
      if (!UUID_RE.test(oid)) return fail(req, 400, "ID_INVALID", "ID pesanan tidak valid.");
      if (ib.action === "forward") return reply(req, 200, await forwardOrder(oid));
      if (ib.action === "sync") {
        const o = await admin.from("orders").select("id, status, quantity, provider_order_id, provider_synced_at").eq("id", oid).maybeSingle();
        const recent = o.data?.provider_synced_at && Date.now() - new Date(o.data.provider_synced_at).getTime() < 30000;
        if (o.data && !recent && o.data.provider_order_id && !FINAL.includes(o.data.status)) await syncOrders([o.data]);
        return reply(req, 200, { ok: true });
      }
      return fail(req, 400, "ACTION_INVALID", "Tindakan tidak dikenal.");
    }
    const who = token ? await admin.auth.getUser(token) : null;
    const uid = who?.data?.user?.id;
    if (!uid) return fail(req, 401, "UNAUTHORIZED", "Silakan login terlebih dahulu.");
    const me = await admin.from("profiles").select("role, status, staff_active").eq("id", uid).maybeSingle();
    if (me.error || !me.data || me.data.status !== "active") return fail(req, 403, "FORBIDDEN", "Akun tidak aktif.");
    const isOwner = me.data.role === "owner";
    let canStatus = isOwner;
    if (!isOwner && me.data.role === "staff" && me.data.staff_active) {
      const p = await admin.from("staff_permissions").select("permission").eq("user_id", uid).eq("permission", "orders.status").maybeSingle();
      canStatus = !!p.data;
    }

    const text = await req.text();
    if (text.length > 20000) return fail(req, 413, "TOO_LARGE", "Permintaan terlalu besar.");
    let body: Record<string, any>;
    try { body = JSON.parse(text || "{}"); } catch { return fail(req, 400, "BAD_JSON", "Format permintaan salah."); }
    const action = String(body.action ?? "");
    const orderId = body.order_id == null ? "" : String(body.order_id);
    if (orderId && !UUID_RE.test(orderId)) return fail(req, 400, "ID_INVALID", "ID pesanan tidak valid.");

    // ===== Owner =====
    if (action === "balance" || action === "list_services" || action === "import_services") {
      if (!isOwner) return fail(req, 403, "FORBIDDEN", "Hanya Owner yang boleh melakukan tindakan ini.");
      try {
        if (action === "balance") {
          return reply(req, 200, await pBalance());
        }
        const list = await pServices();
        if (!Array.isArray(list)) return fail(req, 502, "PROVIDER_BAD", "Daftar layanan penyedia tidak dikenali.");
        const have = await admin.from("services").select("provider_service_id").not("provider_service_id", "is", null);
        const haveSet = new Set((have.data ?? []).map((r: any) => Number(r.provider_service_id)));
        if (action === "list_services") {
          return reply(req, 200, { services: list.slice(0, 3000).map((s: any) => ({
            service: Number(s.service), name: String(s.name ?? "").slice(0, 200), rate: Number(s.rate), min: Number(s.min), max: Number(s.max),
            category: String(s.category ?? "").slice(0, 100), imported: haveSet.has(Number(s.service)) })) });
        }
        const all = body.all === true;
        const activate = all && body.activate === true;
        const ids: number[] = all ? list.map((s: any) => Number(s.service)).filter((n: number) => Number.isInteger(n) && n > 0)
          : Array.isArray(body.ids) ? body.ids.map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 200) : [];
        const markup = Number(body.markup_percent);
        if (!ids.length) return fail(req, 400, "IDS_REQUIRED", "Pilih layanan yang akan diimpor.");
        if (!(markup >= 0 && markup <= 500)) return fail(req, 400, "MARKUP_INVALID", "Markup harus 0-500 persen.");
        const byId = new Map(list.map((s: any) => [Number(s.service), s]));
        const rows: any[] = [];
        for (const id of ids) {
          const s: any = byId.get(id);
          if (!s || haveSet.has(id)) continue;
          const rate = Number(s.rate), min = Number(s.min), max = Number(s.max);
          if (!(rate >= 0) || !(min > 0) || !(max >= min)) continue;
          if (activate && !(rate > 0)) continue;
          rows.push({ name: String(s.name ?? "Layanan " + id).slice(0, 200), platform: guessPlatform(String(s.category ?? "")),
            description: String(s.category ?? "").slice(0, 300), price_per_1000: Math.ceil(rate * (1 + markup / 100)),
            min_quantity: Math.floor(min), max_quantity: Math.floor(max), is_active: activate, provider_service_id: id, provider_rate: rate });
        }
        if (rows.length) {
          for (let i = 0; i < rows.length; i += 500) {
            const ins = await admin.from("services").insert(rows.slice(i, i + 500));
            if (ins.error) return fail(req, 500, "IMPORT_FAILED", "Gagal menyimpan layanan.");
          }
          await admin.rpc("app_audit", { p_actor: uid, p_action: "provider_import", p_target: null, p_details: { count: rows.length, markup_percent: markup, all, activated: activate } });
        }
        return reply(req, 200, { imported: rows.length, skipped: ids.length - rows.length });
      } catch (e) {
        const m = e instanceof ProviderError ? e.message : "Kesalahan tidak dikenal.";
        return fail(req, e instanceof ProviderError && e.kind === "config" ? 503 : 502, "PROVIDER_ERROR", m);
      }
    }

    // ===== Pesanan: pemilik pesanan atau panel =====
    if (action === "forward" || action === "refill" || action === "cancel" || (action === "sync" && orderId)) {
      if (!orderId) return fail(req, 400, "ID_INVALID", "ID pesanan wajib.");
      const o = await admin.from("orders").select("id, user_id, status, quantity, provider_order_id, provider_refill_id, provider_synced_at, refill_status").eq("id", orderId).maybeSingle();
      if (!o.data) return fail(req, 404, "NOT_FOUND", "Pesanan tidak ditemukan.");
      if (o.data.user_id !== uid && !canStatus) return fail(req, 403, "FORBIDDEN", "Bukan pesanan Anda.");

      if (action === "forward") return reply(req, 200, await forwardOrder(orderId));

      // Pembatalan oleh pelanggan (pemilik pesanan saja). Refund 99% dihitung di database (app_apply_order_status).
      if (action === "cancel") {
        if (o.data.user_id !== uid) return fail(req, 403, "FORBIDDEN", "Bukan pesanan Anda.");
        if (!["pending", "processing", "in_progress"].includes(o.data.status)) return fail(req, 400, "CANCEL_NOT_ALLOWED", "Pesanan ini sudah berstatus akhir dan tidak dapat dibatalkan.");
        if (!o.data.provider_order_id) {
          if (o.data.status !== "pending") return fail(req, 400, "CANCEL_NOT_ALLOWED", "Pesanan ini sedang diproses manual. Hubungi Customer Support untuk membatalkan.");
          // Klaim atomik agar tidak bersamaan dengan pengiriman ke penyedia.
          const c = await admin.from("orders").update({ provider_claimed_at: new Date().toISOString() })
            .eq("id", orderId).eq("status", "pending").is("provider_order_id", null).is("provider_claimed_at", null).select("id").maybeSingle();
          if (!c.data) return fail(req, 409, "CANCEL_BUSY", "Pesanan sedang dikirim ke penyedia. Coba lagi beberapa detik lagi.");
          const r = await admin.rpc("app_apply_order_status", { p_id: orderId, p_status: "cancelled", p_remains: null, p_actor: uid });
          if (r.error) return fail(req, 400, "CANCEL_FAILED", "Pembatalan gagal diproses.");
          return reply(req, 200, { status: "cancelled", ...(r.data ?? {}) });
        }
        // Sudah di penyedia: harus dibatalkan di sana dulu.
        if (!MEDAN || !MEDAN_CANCEL_PATH) return fail(req, 400, "CANCEL_UNAVAILABLE", "Pembatalan pesanan yang sudah diproses belum tersedia. Hubungi Customer Support.");
        try { await medan(MEDAN_CANCEL_PATH.startsWith("/") ? MEDAN_CANCEL_PATH : "/" + MEDAN_CANCEL_PATH, { id: String(o.data.provider_order_id) }); }
        catch (e) { return fail(req, 400, "CANCEL_REJECTED", e instanceof ProviderError ? e.message : "Penyedia menolak pembatalan."); }
        // Ambil status terbaru dari penyedia (canceled / partial) dan terapkan refund.
        await syncOrders([{ ...o.data, id: orderId }]);
        const n = await admin.from("orders").select("status").eq("id", orderId).maybeSingle();
        return reply(req, 200, { status: n.data?.status ?? o.data.status, requested: true });
      }

      if (action === "sync") {
        const recent = o.data.provider_synced_at && Date.now() - new Date(o.data.provider_synced_at).getTime() < 30000;
        if (!recent && o.data.provider_order_id && !FINAL.includes(o.data.status)) await syncOrders([{ ...o.data, id: orderId }]);
        const n = await admin.from("orders").select("status").eq("id", orderId).maybeSingle();
        return reply(req, 200, { status: n.data?.status ?? o.data.status });
      }

      // refill: hanya pesanan Completed milik sendiri, satu kali
      if (o.data.status !== "completed") return fail(req, 400, "REFILL_NOT_ALLOWED", "Refill hanya untuk pesanan berstatus Completed.");
      if (!o.data.provider_order_id) return fail(req, 400, "REFILL_NOT_ALLOWED", "Pesanan ini tidak dapat diajukan refill otomatis. Hubungi Customer Support.");
      if (o.data.provider_refill_id || o.data.refill_status) return fail(req, 400, "REFILL_ALREADY", "Refill sudah pernah diajukan untuk pesanan ini.");
      if (NO_REFILL) return fail(req, 400, "REFILL_NOT_ALLOWED", "Refill otomatis belum tersedia untuk penyedia ini. Hubungi Customer Support.");
      try {
        const r = await provider({ action: "refill", order: String(o.data.provider_order_id) });
        const rid = r?.refill;
        if (rid == null) return fail(req, 502, "PROVIDER_BAD", "Penyedia tidak mengembalikan nomor refill.");
        await admin.from("orders").update({ provider_refill_id: String(rid), refill_status: "processing", refill_started_at: new Date().toISOString() }).eq("id", orderId);
        await admin.rpc("app_audit", { p_actor: uid, p_action: "order_refill", p_target: orderId, p_details: { from: null, to: "processing", by: "customer_api" } });
        return reply(req, 200, { refill: "processing" });
      } catch (e) {
        const m = e instanceof ProviderError ? e.message : "Kesalahan tidak dikenal.";
        return fail(req, e instanceof ProviderError && e.kind === "config" ? 503 : 400, "REFILL_REJECTED", m);
      }
    }

    // ===== Sinkron massal (Owner/Staff berizin): coba kirim yang tertahan + perbarui status =====
    if (action === "sync") {
      if (!canStatus) {
        // Pelanggan biasa: hanya menyegarkan pesanan aktif miliknya sendiri (dibatasi tiap 30 detik per pesanan).
        if (!CONFIGURED) return reply(req, 200, { checked: 0 });
        const cut = new Date(Date.now() - 30000).toISOString();
        const mine = await admin.from("orders").select("id, status, quantity, provider_order_id, provider_synced_at")
          .eq("user_id", uid).not("provider_order_id", "is", null).in("status", ["pending", "processing", "in_progress"])
          .or("provider_synced_at.is.null,provider_synced_at.lt." + cut).limit(50);
        const changed = await syncOrders(mine.data ?? []);
        return reply(req, 200, { checked: (mine.data ?? []).length, changed });
      }
      if (!CONFIGURED) return fail(req, 503, "PROVIDER_ERROR", "Kunci API penyedia belum dipasang.");
      const pend = await admin.from("orders").select("id").eq("status", "pending").is("provider_order_id", null).is("provider_claimed_at", null)
        .order("created_at", { ascending: true }).limit(20);
      let forwarded = 0;
      for (const r of pend.data ?? []) { const f: any = await forwardOrder(r.id); if (f.forwarded) forwarded++; }
      const act = await admin.from("orders").select("id, status, quantity, provider_order_id")
        .not("provider_order_id", "is", null).in("status", ["pending", "processing", "in_progress"]).limit(200);
      const changed = await syncOrders(act.data ?? []);
      const rf = await admin.from("orders").select("id, provider_refill_id").eq("refill_status", "processing").not("provider_refill_id", "is", null).limit(50);
      if (!NO_REFILL) await syncRefills(rf.data ?? []);
      return reply(req, 200, { forwarded, checked: (act.data ?? []).length, changed });
    }

    return fail(req, 400, "ACTION_INVALID", "Tindakan tidak dikenal.");
  } catch (_e) {
    return fail(req, 500, "SERVER_ERROR", "Terjadi kesalahan di server.");
  }
});
