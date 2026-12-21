// BoostAja.ID - Edge Function "smm-meta" (Owner): tarik info tambahan layanan dari Medanpedia
// (deskripsi, dukungan refill/batal) dan simpan ke tabel service_meta. Kunci API hanya di Supabase Secrets.
import { createClient } from "npm:@supabase/supabase-js@2.81.1";
const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false, autoRefreshToken: false } });
const URL_ = (Deno.env.get("MEDAN_API_URL") || "https://api.medanpedia.co.id").replace(/\/+$/, "");
const ID = Deno.env.get("MEDAN_API_ID") || "", KEY = Deno.env.get("MEDAN_API_KEY") || "";
const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://boostaja.my.id,https://www.boostaja.my.id,https://byzx229-ai.github.io,http://localhost:8765,http://127.0.0.1:8765").split(",").map((s) => s.trim()).filter(Boolean);
function cors(req: Request) {
  const o = req.headers.get("Origin") ?? ""; const h: Record<string, string> = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  if (ORIGINS.includes(o)) h["Access-Control-Allow-Origin"] = o; return h;
}
const reply = (req: Request, s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (req: Request, s: number, code: string, message: string) => reply(req, s, { error: { code, message } });
const SKIP = new Set(["id", "name", "price", "min", "max", "category", "type"]);
const clean = (t: string) => t.replace(/medan\s*pedia/gi, "").replace(/mirai[-\s]*pedia/gi, "").replace(/\s+\n/g, "\n").trim().slice(0, 1500);
const truthy = (v: unknown) => v === true || v === 1 || (typeof v === "string" && ["1", "true", "yes", "ya", "ada", "available", "on"].includes(v.trim().toLowerCase())) || (typeof v === "number" && v > 0);
const pick = (o: any, names: string[]) => { for (const n of names) if (o && o[n] !== undefined && o[n] !== null && String(o[n]).trim() !== "") return o[n]; return undefined; };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, 405, "METHOD_NOT_ALLOWED", "Metode tidak diizinkan.");
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const who = token ? await admin.auth.getUser(token) : null; const uid = who?.data?.user?.id;
    if (!uid) return fail(req, 401, "UNAUTHORIZED", "Silakan login terlebih dahulu.");
    const me = await admin.from("profiles").select("role, status").eq("id", uid).maybeSingle();
    if (!me.data || me.data.status !== "active" || me.data.role !== "owner") return fail(req, 403, "FORBIDDEN", "Hanya Owner yang boleh melakukan tindakan ini.");
    if (!ID || !KEY) return fail(req, 503, "NOT_CONFIGURED", "Kunci penyedia belum dipasang.");
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 25000);
    let d: any[] = [];
    try {
      const res = await fetch(URL_ + "/services", { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" }, body: new URLSearchParams({ api_id: ID, api_key: KEY }).toString() });
      const j = JSON.parse(await res.text()); d = Array.isArray(j?.data) ? j.data : [];
    } catch { return fail(req, 502, "PROVIDER_ERROR", "Penyedia tidak dapat dihubungi."); } finally { clearTimeout(timer); }
    if (!d.length) return fail(req, 502, "PROVIDER_BAD", "Daftar layanan penyedia kosong atau tidak dikenali.");
    const have = await admin.from("services").select("provider_service_id").not("provider_service_id", "is", null);
    const mine = new Set((have.data ?? []).map((r: any) => Number(r.provider_service_id)));
    const keys = new Set<string>(); const rows: any[] = []; let withNote = 0, withRefill = 0, withCancel = 0, withEst = 0, withOrders = 0;
    for (const x of d) {
      Object.keys(x ?? {}).forEach((k) => keys.add(k));
      const id = Number(x?.id); if (!mine.has(id)) continue;
      const note = pick(x, ["description", "note", "desc", "keterangan", "information", "info", "deskripsi"]);
      const rf = pick(x, ["refill", "refill_available", "can_refill", "garansi", "guarantee", "is_refill"]);
      const cc = pick(x, ["cancel", "can_cancel", "cancelable", "cancel_available", "is_cancel"]);
      const et = pick(x, ["average_time", "avg_time", "estimated_time", "estimate_time", "estimasi", "waktu", "time", "process_time", "speed"]);
      const oc = pick(x, ["orders", "total_orders", "order_count", "orders_count", "total_order", "sold", "terjual"]);
      const extra: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(x)) if (!SKIP.has(k) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean") && String(v).length <= 200) extra[k] = v;
      const row = { provider_service_id: id, note: note == null ? null : clean(String(note)) || null, refill: rf === undefined ? null : truthy(rf), cancel: cc === undefined ? null : truthy(cc), est_text: et == null ? null : String(et).trim().slice(0, 80) || null, orders_total: oc != null && Number.isFinite(Number(oc)) && Number(oc) >= 0 ? Math.floor(Number(oc)) : null, extra, synced_at: new Date().toISOString() };
      if (row.note) withNote++; if (row.refill) withRefill++; if (row.cancel) withCancel++; if (row.est_text) withEst++; if (row.orders_total != null) withOrders++;
      rows.push(row);
    }
    for (let i = 0; i < rows.length; i += 400) { const r = await admin.from("service_meta").upsert(rows.slice(i, i + 400), { onConflict: "provider_service_id" }); if (r.error) return fail(req, 500, "SAVE_FAILED", "Gagal menyimpan info layanan."); }
    await admin.rpc("app_audit", { p_actor: uid, p_action: "provider_meta_sync", p_target: null, p_details: { saved: rows.length } });
    return reply(req, 200, { saved: rows.length, with_note: withNote, with_refill: withRefill, with_cancel: withCancel, with_est: withEst, with_orders: withOrders, keys: [...keys] });
  } catch { return fail(req, 500, "SERVER_ERROR", "Kesalahan server."); }
});
