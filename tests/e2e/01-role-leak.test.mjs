// BAGIAN 1.2 — tidak ada kebocoran akses antar peran (anon, customer, staff, owner).
// Jalankan: SUPABASE_PUBLISHABLE_KEY=... TEST_CUSTOMER_EMAIL=... node --test tests/e2e
import test from 'node:test';
import assert from 'node:assert/strict';
import { login, rpc, select, patch, denied, empty, need, PUB_KEY } from './helpers.mjs';

const ZERO = '00000000-0000-0000-0000-000000000000';
test('prasyarat: SUPABASE_PUBLISHABLE_KEY terisi', () => assert.ok(PUB_KEY, 'isi SUPABASE_PUBLISHABLE_KEY'));

test('anon: data privat tidak terbaca, katalog dan blog terbaca', async () => {
  for (const t of ['profiles', 'orders', 'deposits', 'wallet_transactions', 'staff_permissions', 'nokos_orders', 'api_keys']) {
    const r = await select(t, 'select=*&limit=1');
    assert.ok(denied(r) || empty(r), `anon tidak boleh membaca ${t} (status ${r.status})`);
  }
  const svc = await select('services', 'select=id&limit=1'); assert.equal(svc.status, 200); assert.ok(svc.json.length >= 1, 'katalog harus terbaca anon');
  const blog = await select('blog_posts', 'select=slug&limit=1'); assert.equal(blog.status, 200, 'blog harus terbaca anon');
  for (const f of ['admin_overview_stats', 'admin_list_staff', 'admin_nokos_get']) {
    assert.ok(denied(await rpc(f)), `anon tidak boleh memanggil ${f}`);
  }
});

test('customer: hanya data sendiri, semua fungsi admin ditolak, tidak bisa naik peran', async (t) => {
  if (need(['TEST_CUSTOMER_EMAIL', 'TEST_CUSTOMER_PASSWORD']).length) return t.skip('kredensial customer tes belum diisi');
  const { token, uid } = await login(process.env.TEST_CUSTOMER_EMAIL, process.env.TEST_CUSTOMER_PASSWORD);
  const prof = await select('profiles', 'select=id,role', token);
  assert.equal(prof.status, 200); assert.ok(prof.json.length <= 1 && prof.json.every((p) => p.id === uid), 'hanya profil sendiri');
  for (const tb of ['orders', 'deposits', 'wallet_transactions']) {
    const r = await select(tb, 'select=user_id&limit=200', token);
    assert.ok(r.json.every((x) => x.user_id === uid), `${tb}: hanya milik sendiri`);
  }
  assert.ok(empty(await select('staff_permissions', 'select=*', token)), 'staff_permissions kosong untuk customer');
  for (const [f, a] of [['admin_overview_stats', {}], ['admin_list_staff', {}], ['admin_confirm_qris_deposit', { p_id: ZERO }],
    ['admin_list_customers', { p_search: '', p_role: '', p_status: '', p_sort: '', p_limit: 5, p_offset: 0 }]]) {
    assert.ok(denied(await rpc(f, a, token)), `customer tidak boleh memanggil ${f}`);
  }
  // naik peran / ubah saldo lewat PATCH langsung harus gagal atau tidak mengubah apa pun
  const up = await patch('profiles', 'id=eq.' + uid, { role: 'owner' }, token);
  assert.ok(denied(up) || (Array.isArray(up.json) && up.json.length === 0), 'customer tidak boleh mengubah role');
  const after = await select('profiles', 'select=role', token); assert.equal(after.json[0].role, 'customer', 'role tetap customer');
});

test('staff: tidak bisa memakai fungsi khusus Owner', async (t) => {
  if (need(['TEST_STAFF_EMAIL', 'TEST_STAFF_PASSWORD']).length) return t.skip('kredensial staff tes belum diisi');
  const { token } = await login(process.env.TEST_STAFF_EMAIL, process.env.TEST_STAFF_PASSWORD);
  for (const [f, a] of [['admin_list_staff', {}], ['admin_confirm_qris_deposit', { p_id: ZERO }], ['admin_nokos_get', {}]]) {
    assert.ok(denied(await rpc(f, a, token)), `staff tidak boleh memanggil ${f} (khusus Owner)`);
  }
});

test('owner: fungsi admin berjalan', async (t) => {
  if (need(['TEST_OWNER_EMAIL', 'TEST_OWNER_PASSWORD']).length) return t.skip('kredensial owner tes belum diisi');
  const { token } = await login(process.env.TEST_OWNER_EMAIL, process.env.TEST_OWNER_PASSWORD);
  const r = await rpc('admin_overview_stats', {}, token); assert.equal(r.status, 200, 'owner harus bisa membuka ringkasan admin');
});
