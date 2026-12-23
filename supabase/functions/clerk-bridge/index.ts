// =====================================================================
// BoostAja.ID - Edge Function "clerk-bridge"
//
// Menukar sesi login Clerk (Google / Facebook) dengan sesi Supabase, supaya seluruh aturan RLS
// yang memakai auth.uid() tetap berlaku. Clerk hanya dipakai sebagai pintu masuk login sosial.
//
//   POST /clerk-bridge   {"token":"<JWT sesi Clerk>"}   ->   {"token_hash":"..."}
//
// Alur: (1) verifikasi tanda tangan JWT Clerk lewat JWKS publik,
//       (2) cocokkan atau buat akun Supabase berdasarkan email,
//       (3) buat token sekali pakai; browser menukarnya jadi sesi lewat supabase.auth.verifyOtp.
//
// Tidak ada secret baru. Opsional (bukan rahasia): CLERK_ISSUER (daftar dipisah koma), ALLOWED_ORIGINS.
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY disediakan otomatis oleh Supabase.
// Fungsi ini hanya menerbitkan token untuk email yang sudah diverifikasi Clerk, tidak pernah menaruh
// kunci apa pun di browser, dan menolak akun yang dinonaktifkan.
// =====================================================================

import { createClient } from "npm:@supabase/supabase-js@2.81.1";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Produksi (clerk.boostaja.my.id) + development. Setelah login produksi terbukti jalan, hapus penerbit development.
const ISSUERS = (Deno.env.get("CLERK_ISSUER") ?? "https://clerk.boostaja.my.id,https://probable-pigeon-7450.clerk.accounts.dev")
  .split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://boostaja.my.id,https://www.boostaja.my.id,https://byzx229-ai.github.io,http://localhost:8765,http://127.0.0.1:8765")
  .split(",").map((s) => s.trim()).filter(Boolean);

function cors(req: Request): Record<string, string> {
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
    headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
function fail(req: Request, status: number, code: string, message: string) {
  return json(req, status, { error: { code, message } });
}

/* ---------- Verifikasi JWT Clerk (RS256 + JWKS) ---------- */
const jwksCache = new Map<string, { keys: JsonWebKey[]; at: number }>();

function b64urlToBytes(s: string): Uint8Array {
  const b = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
  const bin = atob(b);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function parseJson(bytes: Uint8Array): Record<string, unknown> {
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function getJwks(issuer: string, force = false): Promise<JsonWebKey[]> {
  const hit = jwksCache.get(issuer);
  if (!force && hit && Date.now() - hit.at < 10 * 60_000) return hit.keys;
  const r = await fetch(`${issuer}/.well-known/jwks.json`, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`JWKS HTTP ${r.status}`);
  const j = await r.json();
  const keys = (j.keys ?? []) as JsonWebKey[];
  jwksCache.set(issuer, { keys, at: Date.now() });
  return keys;
}

type Claims = Record<string, unknown>;

async function verifyClerkJwt(token: string): Promise<Claims> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("format token");
  const header = parseJson(b64urlToBytes(parts[0]));
  const claims = parseJson(b64urlToBytes(parts[1])) as Claims;
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("algoritma");

  const iss = String(claims.iss ?? "").replace(/\/+$/, "");
  if (!ISSUERS.includes(iss)) throw new Error("issuer tidak dikenal");

  let keys = await getJwks(iss);
  let jwk = keys.find((k) => (k as { kid?: string }).kid === header.kid);
  if (!jwk) { keys = await getJwks(iss, true); jwk = keys.find((k) => (k as { kid?: string }).kid === header.kid); }
  if (!jwk) throw new Error("kunci tidak ditemukan");

  const key = await crypto.subtle.importKey(
    "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!ok) throw new Error("tanda tangan");

  const now = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp + 10 < now) throw new Error("kedaluwarsa");
  if (typeof claims.nbf === "number" && claims.nbf - 10 > now) throw new Error("belum berlaku");
  // azp = origin halaman yang meminta token; tolak bila bukan situs kita
  if (typeof claims.azp === "string" && claims.azp && !ALLOWED_ORIGINS.includes(claims.azp)) throw new Error("azp");
  if (typeof claims.sub !== "string" || !claims.sub) throw new Error("sub");
  return claims;
}

/* ---------- Penukaran sesi ---------- */
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, 405, "METHOD", "Metode tidak didukung.");
  if (!SUPABASE_URL || !SERVICE_KEY) return fail(req, 500, "CONFIG", "Layanan belum dikonfigurasi.");

  try {
    const text = await req.text();
    if (text.length > 8000) return fail(req, 413, "TOO_LARGE", "Permintaan terlalu besar.");
    let body: { token?: unknown } = {};
    try { body = JSON.parse(text || "{}"); } catch { return fail(req, 400, "BAD_JSON", "Format permintaan salah."); }
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!token) return fail(req, 400, "NO_TOKEN", "Token tidak ada.");

    let claims: Claims;
    try {
      claims = await verifyClerkJwt(token);
    } catch (e) {
      console.error("[clerk-bridge] token ditolak:", (e as Error).message);
      return fail(req, 401, "BAD_TOKEN", "Sesi login tidak valid. Coba masuk lagi.");
    }

    const email = String(claims.email ?? "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      console.error("[clerk-bridge] klaim email tidak ada (cek pengaturan token sesi Clerk)");
      return fail(req, 422, "NO_EMAIL", "Akun sosial ini tidak membagikan email. Gunakan Google atau daftar dengan email.");
    }
    // Clerk hanya membuat sesi bila email utama sudah terverifikasi; tolak bila klaim eksplisit "false"
    const ev = claims.email_verified;
    if (ev === false || String(ev).toLowerCase() === "false") {
      return fail(req, 422, "EMAIL_UNVERIFIED", "Email belum terverifikasi.");
    }
    const name = String(claims.name ?? "").trim().slice(0, 80);

    // Cari akun; bila belum ada, buat (email dianggap terkonfirmasi karena sudah diverifikasi penyedia login)
    let userId: string | null = null;
    {
      const r = await admin.rpc("clerk_find_user", { p_email: email });
      if (r.error) { console.error("[clerk-bridge] cari akun:", r.error.message); return fail(req, 500, "LOOKUP", "Gagal memeriksa akun."); }
      userId = (r.data as string | null) ?? null;
    }
    if (!userId) {
      const c = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: name || undefined, provider: "clerk" },
      });
      if (c.error || !c.data.user) {
        // balapan: akun baru saja dibuat oleh permintaan lain
        const again = await admin.rpc("clerk_find_user", { p_email: email });
        userId = (again.data as string | null) ?? null;
        if (!userId) { console.error("[clerk-bridge] buat akun:", c.error?.message); return fail(req, 500, "CREATE", "Gagal membuat akun."); }
      } else {
        userId = c.data.user.id;
      }
    }

    // Akun yang dinonaktifkan tidak boleh masuk
    const p = await admin.from("profiles").select("status").eq("id", userId).maybeSingle();
    if (p.data && p.data.status && p.data.status !== "active") {
      return fail(req, 403, "SUSPENDED", "Akun ini sedang dinonaktifkan. Hubungi admin.");
    }

    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const hashed = link.data?.properties?.hashed_token;
    if (link.error || !hashed) {
      console.error("[clerk-bridge] generateLink:", link.error?.message);
      return fail(req, 500, "LINK", "Gagal menyiapkan sesi.");
    }
    return json(req, 200, { token_hash: hashed });
  } catch (e) {
    console.error("[clerk-bridge] kesalahan tak terduga:", (e as Error).message);
    return fail(req, 500, "UNEXPECTED", "Terjadi kesalahan. Coba lagi.");
  }
});
