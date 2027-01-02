// BAGIAN 1.5 — dua permintaan bersamaan ke target yang sama: tepat satu berhasil.
// PERHATIAN: ini membuat PESANAN SUNGGUHAN dan memotong saldo akun tes. Wajib TEST_ALLOW_SPEND=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { login, rpc, need } from './helpers.mjs';

test('2 order paralel target sama -> hanya 1 sukses, yang lain ORDER_LOCKED', async (t) => {
  if (process.env.TEST_ALLOW_SPEND !== '1') return t.skip('set TEST_ALLOW_SPEND=1 (tes ini memotong saldo akun tes)');
  if (need(['TEST_CUSTOMER_EMAIL', 'TEST_CUSTOMER_PASSWORD', 'TEST_SERVICE_ID', 'TEST_TARGET_URL', 'TEST_QTY']).length) return t.skip('isi TEST_SERVICE_ID, TEST_TARGET_URL (milik sendiri), TEST_QTY');
  const { token } = await login(process.env.TEST_CUSTOMER_EMAIL, process.env.TEST_CUSTOMER_PASSWORD);
  const args = { p_service_id: Number(process.env.TEST_SERVICE_ID), p_target: process.env.TEST_TARGET_URL, p_quantity: Number(process.env.TEST_QTY) };
  const [a, b] = await Promise.all([rpc('create_order', args, token), rpc('create_order', args, token)]);
  const ok = [a, b].filter((r) => r.status === 200 && r.json?.ok === true);
  const locked = [a, b].filter((r) => r.status === 200 && r.json?.code === 'ORDER_LOCKED');
  assert.equal(ok.length, 1, 'tepat satu pesanan boleh berhasil');
  assert.equal(locked.length, 1, 'yang lain harus ORDER_LOCKED');
});
