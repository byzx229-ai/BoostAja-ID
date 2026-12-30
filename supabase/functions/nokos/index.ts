// BoostAja.ID - Edge Function "nokos" (Beli Nomor / OTP). Pelanggan login. Kunci penyedia hanya di Secrets (NOKOS_API_KEY).
// Semua aksi katalog/order menerima "server" (s2|s5|s6|s7|s8|s10|s11; bawaan s2). Aksi: countries | apps {search} | operators | products {country_id, platform_id, operator_id?} | order | check | cancel | finish | resend
import { createClient } from "npm:@supabase/supabase-js@2.81.1";
const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false, autoRefreshToken: false } });
// Server BuyNokos yang diizinkan (S2 = bawaan). URL dasar diambil dari NOKOS_API_URL, bagian /sN diganti sesuai server.
// Sesuai dokumentasi BuyNokos (S3/S4/S9 tidak ada). Alur per server:
//  sms = s2: negara → aplikasi → produk (product_id) | wa = s5,s6: OTP via WhatsApp, cukup pilih layanan (service_id)
//  f3  = s7,s8,s10,s11: layanan → negara → pilihan harga (operator_id); s11 punya operator kartu opsional (carrier)
const FLOW: Record<string, "sms" | "wa" | "f3"> = { s2: "sms", s5: "wa", s6: "wa", s7: "f3", s8: "f3", s10: "f3", s11: "f3" };
const SERVERS = Object.keys(FLOW);
const isF3 = (sv: string) => FLOW[sv] === "f3";
const isWA = (sv: string) => FLOW[sv] === "wa";
const CODE = /^[a-z0-9_-]{1,24}$/i;
const BASE_ENV = (Deno.env.get("NOKOS_API_URL") || "https://buynokos.com/api/v1/s2").replace(/\/+$/, "");
const baseOf = (sv: string) => (/\/s\d+$/.test(BASE_ENV) ? BASE_ENV.replace(/\/s\d+$/, "/" + sv) : BASE_ENV + "/" + sv);
const srvOf = (v: unknown) => { const x = String(v ?? "").toLowerCase(); return SERVERS.includes(x) ? x : "s2"; };
const KEY = Deno.env.get("NOKOS_API_KEY") || "";
const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://boostaja.my.id,https://www.boostaja.my.id,https://byzx229-ai.github.io,http://localhost:8765,http://127.0.0.1:8765").split(",").map((s) => s.trim()).filter(Boolean);
function cors(req: Request) {
  const o = req.headers.get("Origin") ?? ""; const h: Record<string, string> = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  if (ORIGINS.includes(o)) h["Access-Control-Allow-Origin"] = o; return h;
}
const reply = (req: Request, s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (req: Request, s: number, code: string, message: string, extra: Record<string, unknown> = {}) => reply(req, s, { error: { code, message, ...extra } });

async function prov(method: "GET" | "POST", path: string, params?: Record<string, unknown>, sv = "s2"): Promise<any> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try {
    let url = baseOf(sv) + path; const init: RequestInit = { method, signal: ctl.signal, headers: { "X-API-Key": KEY, "User-Agent": "Mozilla/5.0", "Accept": "application/json" } };
    if (method === "GET") { const q = new URLSearchParams(); for (const [k, v] of Object.entries(params ?? {})) if (v != null && v !== "") q.set(k, String(v)); const qs = q.toString(); if (qs) url += "?" + qs; }
    else { (init.headers as Record<string, string>)["Content-Type"] = "application/json"; init.body = JSON.stringify(params ?? {}); }
    const res = await fetch(url, init); const txt = await res.text();
    let j: any; try { j = JSON.parse(txt); } catch { return { success: false, _http: res.status, _p: path, _m: txt.replace(/\s+/g, " ").slice(0, 60) }; }
    if (j && typeof j === "object" && !Array.isArray(j)) { j._p = path; j._http = res.status; } return j;
  } catch { return { success: false, _net: true, _p: path }; } finally { clearTimeout(t); }
}
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
async function markup(): Promise<number> { const r = await admin.from("nokos_config").select("markup_percent").eq("id", true).maybeSingle(); return Number(r.data?.markup_percent ?? 30); }
const sell = (cost: number, m: number) => Math.ceil(cost * (1 + m / 100));
const SAFE = "Layanan nomor sedang tidak tersedia. Coba lagi beberapa saat lagi.";
function why(r: any): string {
  if (!r) return "kosong";
  const p = r._p ? " di " + r._p : "";
  if (r._net) return "jaringan/timeout" + p;
  const msg = String(r.message ?? r.error ?? r._m ?? "").replace(/[A-Za-z0-9_\-]{24,}/g, "***").replace(/\s+/g, " ").slice(0, 80);
  const m = msg ? ' "' + msg + '"' : "";
  if (r.success === false) return "ditolak_penyedia http_" + (r._http ?? "?") + p + m;
  if (r._http && r._http >= 400) return "http_" + r._http + p + m;
  return "format_tidak_dikenal" + p + m;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, 405, "METHOD_NOT_ALLOWED", "Metode tidak diizinkan.");
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const who = token ? await admin.auth.getUser(token) : null; const uid = who?.data?.user?.id;
    if (!uid) return fail(req, 401, "UNAUTHORIZED", "Silakan login terlebih dahulu.");
    let body: any = {}; try { body = await req.json(); } catch { /* kosong */ }
    const action = String(body?.action ?? ""); const sv = srvOf(body?.server);
    const isOwner = (await admin.from("profiles").select("role").eq("id", uid).maybeSingle()).data?.role === "owner";
    // stok habis dari penyedia bukan galat: kirim daftar kosong supaya aplikasi menampilkan "Stok kosong, coba pilihan lain"
    const up = (r: any) => (r && r.success === false && /stok|habis|kosong|out of stock/i.test(String(r.message ?? r.error ?? ""))) ? reply(req, 200, { data: [], note: "STOK_KOSONG" }) : fail(req, 502, "UPSTREAM", isOwner ? SAFE + " [diagnosa Owner: " + why(r) + "]" : SAFE);
    const cfg = await admin.from("nokos_config").select("enabled").eq("id", true).maybeSingle();
    if (!cfg.data?.enabled) return fail(req, 503, "NOKOS_DISABLED", "Fitur Beli Nomor belum diaktifkan.");
    if (!KEY) return fail(req, 503, "NOT_CONFIGURED", isOwner ? SAFE + " [diagnosa Owner: NOKOS_API_KEY belum dipasang di Secrets]" : SAFE);

    if ((action === "countries" || action === "operators") && isWA(sv)) return reply(req, 200, { data: [] }); // server WhatsApp: tanpa negara/operator
    if (action === "countries") {
      if (isF3(sv)) {
        const svc = String(body.service ?? ""); if (!CODE.test(svc)) return fail(req, 400, "BAD_REQUEST", "Pilih aplikasi dulu.");
        const r3 = await prov("GET", "/countries", { service: svc }, sv); if (!r3?.success || !Array.isArray(r3.data)) return up(r3);
        return reply(req, 200, { data: r3.data.map((c: any) => ({ id: c.id, name: String(c.name ?? ""), flag: "" })) });
      }
      const r = await prov("GET", "/countries", undefined, sv); if (!r?.success || !Array.isArray(r.data)) return up(r);
      return reply(req, 200, { data: r.data.map((c: any) => ({ id: c.id, name: String(c.name ?? ""), flag: String(c.flag ?? "") })) });
    }
    if (action === "apps") {
      const r = await prov("GET", "/services", { search: String(body.search ?? "").slice(0, 40) }, sv); if (!r?.success || !Array.isArray(r.data)) return up(r);
      if (isWA(sv)) {
        const mw = await markup();
        return reply(req, 200, { data: r.data.filter((a: any) => num(a.price) > 0 && num(a.stock) > 0).slice(0, 300).map((a: any) => ({ id: a.id, name: String(a.name ?? ""), price: sell(num(a.price), mw), stock: num(a.stock) })) });
      }
      return reply(req, 200, { data: r.data.slice(0, 300).map((a: any) => ({ id: isF3(sv) ? String(a.code ?? "") : (a.platform_id ?? a.id), name: String(a.name ?? "") })).filter((a: any) => a.id !== "") });
    }
    if (action === "operators") {
      if (isF3(sv)) { // di server ini "operators" = pilihan harga (lewat aksi products); hanya s11 punya operator kartu opsional (/carriers)
        if (sv !== "s11") return reply(req, 200, { data: [] });
        const cc = num(body.country_id); if (!(cc > 0)) return reply(req, 200, { data: [] });
        const rc = await prov("GET", "/carriers", { country_id: cc }, sv);
        return reply(req, 200, { data: Array.isArray(rc?.data) ? rc.data.map((x: any) => ({ id: String(x.id ?? ""), name: String(x.name ?? x.id ?? "") })).filter((x: any) => /^[a-z0-9_-]{1,30}$/i.test(x.id)) : [] });
      }
      const cid = num(body.country_id), pid = num(body.platform_id); if (!(cid > 0) || !(pid > 0)) return fail(req, 400, "BAD_REQUEST", "Pilih negara dan aplikasi.");
      const r = await prov("GET", "/operators", { country_id: cid, platform_id: pid }, sv); if (!r?.success || !Array.isArray(r.data)) return up(r);
      return reply(req, 200, { data: r.data.map((x: any) => ({ id: x.id, name: String(x.name ?? "") })) });
    }
    if (action === "products" && isWA(sv)) {
      const sid = num(body.platform_id); if (!(sid > 0)) return fail(req, 400, "BAD_REQUEST", "Pilih aplikasi dulu.");
      const r = await prov("GET", "/services", undefined, sv); if (!r?.success || !Array.isArray(r.data)) return up(r);
      const a = r.data.find((x: any) => num(x.id) === sid); const mw = await markup();
      const out = a && num(a.price) > 0 && num(a.stock) > 0 ? [{ id: a.id, name: String(a.name ?? ""), price: sell(num(a.price), mw), stock: num(a.stock), operator: "OTP dikirim lewat WhatsApp" }] : [];
      return reply(req, 200, { data: out });
    }
    if (action === "products" && isF3(sv)) {
      const svc = String(body.platform_id ?? ""), cid = num(body.country_id); if (!CODE.test(svc) || !(cid > 0)) return fail(req, 400, "BAD_REQUEST", "Pilih aplikasi dan negara.");
      const r = await prov("GET", "/operators", { service: svc, country_id: cid }, sv); if (!r?.success || !Array.isArray(r.data)) return up(r);
      const m = await markup();
      const out = r.data.filter((p: any) => p.operator_id != null && num(p.price) > 0 && num(p.stock) > 0).map((p: any) => ({ id: String(p.operator_id), name: "", price: sell(num(p.price), m), stock: num(p.stock), operator: /^any$/i.test(String(p.name ?? "")) ? "Semua operator" : String(p.name ?? "") })).sort((a: any, b: any) => a.price - b.price).slice(0, 60);
      return reply(req, 200, { data: out });
    }
    if (action === "products") {
      const cid = num(body.country_id), pid = num(body.platform_id); if (!(cid > 0) || !(pid > 0)) return fail(req, 400, "BAD_REQUEST", "Pilih negara dan aplikasi.");
      const r = await prov("GET", "/services", { country_id: cid, platform_id: pid, operator_id: num(body.operator_id) > 0 ? num(body.operator_id) : undefined }, sv); if (!r?.success || !Array.isArray(r.data)) return up(r);
      const m = await markup();
      const out = r.data.filter((p: any) => num(p.price) > 0 && num(p.stock) > 0).map((p: any) => ({ id: p.id, name: String(p.name ?? ""), price: sell(num(p.price), m), stock: num(p.stock), operator: String(p.operator_name ?? "") })).sort((a: any, b: any) => a.price - b.price).slice(0, 60);
      return reply(req, 200, { data: out });
    }
    if (action === "order") {
      const f3 = isF3(sv), wa = isWA(sv);
      const cid = wa ? 1 : num(body.country_id), pid = f3 ? NaN : num(body.platform_id), prod = f3 ? NaN : num(body.product_id);
      const svcCode = f3 ? String(body.platform_id ?? "") : "", opId = f3 ? String(body.product_id ?? "") : "";
      const carrier = sv === "s11" && /^[a-z0-9_-]{1,30}$/i.test(String(body.carrier ?? "")) ? String(body.carrier) : "";
      if (wa ? !(prod > 0) : f3 ? (!(cid > 0) || !CODE.test(svcCode) || !/^[A-Za-z0-9_:.-]{1,80}$/.test(opId)) : (!(cid > 0) || !(pid > 0) || !(prod > 0))) return fail(req, 400, "BAD_REQUEST", "Pilih negara, aplikasi, dan produk.");
      const list = wa ? await prov("GET", "/services", undefined, sv) : f3 ? await prov("GET", "/operators", { service: svcCode, country_id: cid }, sv) : await prov("GET", "/services", { country_id: cid, platform_id: pid }, sv);
      const item = Array.isArray(list?.data) ? list.data.find((p: any) => f3 ? String(p.operator_id) === opId : num(p.id) === prod) : null;
      if (!item || !(num(item.price) > 0) || !(num(item.stock) > 0)) return fail(req, 409, "OUT_OF_STOCK", "Stok produk ini sedang habis. Pilih produk lain.");
      const m = await markup(); const price = sell(num(item.price), m);
      const svc = String(body.service_name ?? item.name ?? "").slice(0, 120), country = String(body.country_name ?? "").slice(0, 80);
      const b = await admin.rpc("nokos_begin", { p_user: uid, p_price: price, p_service: svc, p_country: country });
      const bd: any = b.data; if (b.error || !bd?.ok) {
        const code = bd?.code ?? "FAILED";
        const msg: Record<string, string> = { INSUFFICIENT_BALANCE: "Saldo tidak cukup. Silakan deposit dulu.", TOO_MANY_ACTIVE: "Terlalu banyak pesanan aktif. Selesaikan atau batalkan dulu.", ACCOUNT_BLOCKED: "Akun tidak dapat melakukan pesanan.", NOKOS_DISABLED: "Fitur Beli Nomor belum diaktifkan." };
        return fail(req, code === "INSUFFICIENT_BALANCE" ? 402 : 409, code, msg[code] ?? SAFE);
      }
      const oid = bd.id as string;
      // catat server pada pesanan SEBELUM memesan ke penyedia, supaya cek/batal/selesai selalu ke server yang sama
      const sv2 = await admin.from("nokos_orders").update({ server: sv }).eq("id", oid);
      if (sv2.error) { await admin.rpc("nokos_apply", { p_id: oid, p_status: "failed" }); return fail(req, 409, "ORDER_FAILED", "Layanan sibuk. Saldo tidak terpotong. Coba lagi.", { balance_restored: true }); }
      const o = await prov("POST", "/order", wa ? { service_id: prod, service_name: svc } : f3 ? { service: svcCode, country_id: cid, operator_id: opId, ...(carrier ? { carrier } : {}), service_name: svc, country_name: country } : { country_id: cid, platform_id: pid, product_id: prod, service_name: svc, country_name: country }, sv);
      if (!o?.success || !o.order_id || !o.phone) { await admin.rpc("nokos_apply", { p_id: oid, p_status: "failed" }); return fail(req, 409, "ORDER_FAILED", "Stok sedang habis atau layanan sibuk. Saldo tidak terpotong. Coba produk lain.", { balance_restored: true }); }
      const cost = num(o.price); await admin.rpc("nokos_attach", { p_id: oid, p_provider_order: String(o.order_id), p_phone: String(o.phone), p_cost: Number.isFinite(cost) ? cost : num(item.price) });
      return reply(req, 200, { ok: true, id: oid, phone: String(o.phone), price, balance: bd.balance });
    }
    if (["check", "cancel", "finish", "resend"].includes(action)) {
      const oid = String(body.order_id ?? ""); if (!/^[0-9a-f-]{36}$/i.test(oid)) return fail(req, 400, "BAD_REQUEST", "Pesanan tidak valid.");
      const q = await admin.from("nokos_orders").select("id,user_id,provider_order_id,status,phone,otp,sms_text,created_at,server").eq("id", oid).maybeSingle();
      const o = q.data; if (!o || o.user_id !== uid) return fail(req, 404, "NOT_FOUND", "Pesanan tidak ditemukan.");
      const osv = srvOf(o.server);
      const done = ["finished", "cancelled", "expired", "failed"].includes(o.status);
      if (action === "check") {
        if (done || !o.provider_order_id) return reply(req, 200, { status: o.status, phone: o.phone, otp: o.otp, sms: o.sms_text });
        const r = await prov("GET", "/check", { order_id: o.provider_order_id }, osv);
        let st = o.status as string, otp: string | null = null, sms: string | null = null;
        if (r?.success) {
          if (r.status === "received") { st = "received"; otp = String(r.otp ?? r.code ?? "") || null; sms = r.sms_text ? String(r.sms_text).slice(0, 500) : null; }
          else if (r.status === "cancelled") st = "cancelled"; else if (r.status === "expired") st = "expired";
        }
        if (st === "pending" && Date.now() - new Date(o.created_at).getTime() > 25 * 60000) st = "expired";
        const a: any = (await admin.rpc("nokos_apply", { p_id: oid, p_status: st, p_otp: otp, p_sms: sms })).data;
        const fin = await admin.from("nokos_orders").select("status,phone,otp,sms_text").eq("id", oid).maybeSingle();
        return reply(req, 200, { status: fin.data?.status ?? a?.status ?? o.status, phone: fin.data?.phone ?? o.phone, otp: fin.data?.otp ?? null, sms: fin.data?.sms_text ?? null });
      }
      if (done) return fail(req, 409, "ORDER_CLOSED", "Pesanan ini sudah selesai atau dibatalkan.");
      if (action === "cancel") {
        if (o.otp) return fail(req, 409, "HAS_OTP", "Kode sudah masuk, pesanan tidak bisa dibatalkan.");
        const r = await prov("POST", "/cancel", { order_id: o.provider_order_id }, osv);
        if (r?.success) { await admin.rpc("nokos_apply", { p_id: oid, p_status: "cancelled" }); return reply(req, 200, { ok: true, status: "cancelled" }); }
        if (r?.has_otp) return fail(req, 409, "HAS_OTP", "Kode sudah masuk, pesanan tidak bisa dibatalkan.");
        if (r?.rate_limited) return fail(req, 409, "RATE_LIMITED", "Nomor ini terkena batas dari penyedia. Saldo kembali otomatis dalam 20 menit.");
        if (r?.cooldown) return fail(req, 429, "COOLDOWN", "Tunggu sebentar sebelum membatalkan.", { wait_seconds: Number(r.wait_seconds) || 30 });
        return fail(req, 409, "CANCEL_FAILED", "Belum bisa dibatalkan. Coba lagi beberapa detik lagi. Jika tidak dapat kode, saldo kembali otomatis setelah 20 menit.");
      }
      if (action === "finish") {
        if (o.status !== "received") return fail(req, 409, "NOT_RECEIVED", "Tandai selesai setelah kode masuk.");
        await prov("POST", "/finish", { order_id: o.provider_order_id }, osv); await admin.rpc("nokos_apply", { p_id: oid, p_status: "finished" }); return reply(req, 200, { ok: true, status: "finished" });
      }
      if (action === "resend") {
        if (o.status !== "received") return fail(req, 409, "NOT_RECEIVED", "Kirim ulang tersedia setelah kode pertama masuk.");
        const r = await prov("POST", "/resend", { order_id: o.provider_order_id }, osv);
        if (r?.success) return reply(req, 200, { ok: true });
        if (r?.cooldown) return fail(req, 429, "COOLDOWN", "Tunggu sebentar sebelum kirim ulang.", { wait_seconds: Number(r.wait_seconds) || 10 });
        return fail(req, 409, "RESEND_FAILED", "Belum bisa kirim ulang. Coba lagi beberapa detik lagi.");
      }
    }
    return fail(req, 400, "BAD_ACTION", "Aksi tidak dikenal.");
  } catch { return fail(req, 500, "SERVER_ERROR", "Kesalahan server."); }
});
