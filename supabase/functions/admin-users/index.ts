// =====================================================================
// BoostAja.ID - Edge Function "admin-users"  (khusus OWNER)
//   POST {action:"reset_password", user_id, password}
//   POST {action:"set_account_status", user_id, status:"active"|"suspended"}
// Service Role Key hanya ada di sisi server (disediakan otomatis oleh Supabase).
// Pemanggil diperiksa dari JWT, lalu role-nya dibaca dari database. Password tidak pernah
// disimpan atau dicatat; audit log hanya mencatat bahwa reset terjadi.
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2.81.1";

const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false, autoRefreshToken: false },
});
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://boostaja.my.id,https://www.boostaja.my.id,https://byzx229-ai.github.io,http://localhost:8765,http://127.0.0.1:8765")
  .split(",").map((s) => s.trim()).filter(Boolean);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
const fail = (req: Request, status: number, code: string, message: string) =>
  reply(req, status, { error: { code, message } });

function passwordProblem(pw: string, email: string): string | null {
  if (pw.length < 8) return "Password minimal 8 karakter.";
  if (pw.length > 72) return "Password maksimal 72 karakter.";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) return "Password harus berisi huruf besar, huruf kecil, dan angka.";
  if (email && pw.toLowerCase() === email.toLowerCase()) return "Password tidak boleh sama dengan email.";
  return null;
}

async function audit(actor: string, action: string, target: string, details: Record<string, unknown>) {
  await admin.rpc("app_audit", { p_actor: actor, p_action: action, p_target: target, p_details: details });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, 405, "METHOD_NOT_ALLOWED", "Metode tidak diizinkan.");
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const who = token ? await admin.auth.getUser(token) : null;
    const callerId = who?.data?.user?.id;
    if (!callerId) return fail(req, 401, "UNAUTHORIZED", "Silakan login terlebih dahulu.");

    // Hanya Owner aktif. Dibaca dari database, bukan dari data yang dikirim browser.
    const me = await admin.from("profiles").select("role, status").eq("id", callerId).maybeSingle();
    if (me.error || me.data?.role !== "owner" || me.data?.status !== "active") {
      return fail(req, 403, "FORBIDDEN", "Hanya Owner yang boleh melakukan tindakan ini.");
    }

    const text = await req.text();
    if (text.length > 2000) return fail(req, 413, "TOO_LARGE", "Permintaan terlalu besar.");
    let body: Record<string, unknown>;
    try { body = JSON.parse(text || "{}"); } catch { return fail(req, 400, "BAD_JSON", "Format permintaan salah."); }

    const targetId = String(body.user_id ?? "");
    if (!UUID_RE.test(targetId)) return fail(req, 400, "ID_INVALID", "ID pelanggan tidak valid.");
    if (targetId === callerId) return fail(req, 400, "SELF_NOT_ALLOWED", "Gunakan menu profil untuk akun Anda sendiri.");

    const t = await admin.from("profiles").select("role, username").eq("id", targetId).maybeSingle();
    if (!t.data) return fail(req, 404, "NOT_FOUND", "Akun tidak ditemukan.");
    if (t.data.role === "owner") return fail(req, 403, "OWNER_PROTECTED", "Akun Owner tidak dapat diubah dari sini.");

    if (body.action === "reset_password") {
      const pw = typeof body.password === "string" ? body.password : "";
      const u = await admin.auth.admin.getUserById(targetId);
      const problem = passwordProblem(pw, u.data?.user?.email ?? "");
      if (problem) return fail(req, 400, "PASSWORD_WEAK", problem);

      // Batas 10 reset per jam per Owner
      const since = new Date(Date.now() - 3600_000).toISOString();
      const cnt = await admin.from("admin_audit_log").select("id", { count: "exact", head: true })
        .eq("admin_id", callerId).eq("action", "password_reset").gte("created_at", since);
      if ((cnt.count ?? 0) >= 10) return fail(req, 429, "RATE_LIMIT", "Terlalu banyak reset password. Coba lagi nanti.");

      const r = await admin.auth.admin.updateUserById(targetId, { password: pw });
      if (r.error) {
        console.error("[admin-users] reset gagal:", r.error.message);
        return fail(req, 400, "RESET_FAILED", "Password tidak dapat diubah. Coba password lain.");
      }
      await audit(callerId, "password_reset", targetId, { username: t.data.username });
      return reply(req, 200, { ok: true });
    }

    if (body.action === "set_account_status") {
      const status = body.status;
      if (status !== "active" && status !== "suspended") return fail(req, 400, "STATUS_INVALID", "Status tidak valid.");
      const r = await admin.auth.admin.updateUserById(targetId, { ban_duration: status === "suspended" ? "876000h" : "none" });
      if (r.error) {
        console.error("[admin-users] status gagal:", r.error.message);
        return fail(req, 500, "STATUS_FAILED", "Status akun tidak dapat diubah.");
      }
      const up = await admin.from("profiles").update({ status }).eq("id", targetId);
      if (up.error) return fail(req, 500, "DB_ERROR", "Status akun tidak tersimpan.");
      await audit(callerId, status === "suspended" ? "account_suspend" : "account_activate", targetId, { username: t.data.username });
      return reply(req, 200, { ok: true });
    }
    return fail(req, 400, "UNKNOWN_ACTION", "Aksi tidak dikenal.");
  } catch (e) {
    console.error("[admin-users] kesalahan:", (e as Error).message);
    return fail(req, 500, "INTERNAL", "Terjadi kesalahan. Coba lagi.");
  }
});
