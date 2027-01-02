// Helper tes BoostAja.ID. TIDAK ada rahasia di file ini: semua kredensial dari environment variable.
export const SUPABASE_URL = process.env.SUPABASE_URL || 'https://jsdzluohrqamadoyzszy.supabase.co';
export const PUB_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || ''; // kunci publishable (publik), tetap diisi lewat env
export const SITE = process.env.SITE_URL || 'https://boostaja.my.id';

export const need = (names) => names.filter((n) => !process.env[n]);

async function call(path, { method = 'GET', token, body, headers = {} } = {}) {
  const res = await fetch(SUPABASE_URL + path, {
    method,
    headers: { apikey: PUB_KEY, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { /* bukan JSON */ }
  return { status: res.status, json, text };
}

export async function login(email, password) {
  const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  if (r.status !== 200 || !r.json?.access_token) throw new Error('Login tes gagal (' + r.status + ')');
  return { token: r.json.access_token, uid: r.json.user?.id };
}
export const rpc = (name, args = {}, token) => call('/rest/v1/rpc/' + name, { method: 'POST', token, body: args });
export const select = (table, query, token) => call('/rest/v1/' + table + (query ? '?' + query : ''), { token });
export const patch = (table, query, body, token) => call('/rest/v1/' + table + '?' + query, { method: 'PATCH', token, body, headers: { prefer: 'return=representation' } });

// Error "ditolak" = status >= 400, atau hasil kosong untuk SELECT.
export const denied = (r) => r.status >= 400;
export const empty = (r) => r.status === 200 && Array.isArray(r.json) && r.json.length === 0;
