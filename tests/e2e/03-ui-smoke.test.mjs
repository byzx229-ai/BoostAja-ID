// BAGIAN 1.3 + 1.4 — tampilan di berbagai ukuran layar dan jaringan lambat (3G).
// Perangkat NYATA (Android low-end, iPhone) tetap wajib dites manual; ini hanya emulasi ukuran layar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { SITE } from './helpers.mjs';

const SCREENS = [
  ['android-lowend', { width: 360, height: 640 }, 2],
  ['iphone', { width: 390, height: 844 }, 3],
  ['tablet', { width: 768, height: 1024 }, 2],
  ['desktop', { width: 1366, height: 768 }, 1],
];
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); });

for (const [name, viewport, dpr] of SCREENS) {
  test(`layar ${name}: halaman terbuka, tidak ada scroll samping, menu admin tersembunyi untuk pengunjung`, async () => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(SITE, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('body', { timeout: 15000 });
    await page.waitForTimeout(1500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `ada scroll horizontal ${overflow}px`);
    const visibleAdmin = await page.evaluate(() => [...document.querySelectorAll('[data-admin-only]')].filter((e) => e.offsetParent !== null).length);
    assert.equal(visibleAdmin, 0, 'elemen admin tidak boleh terlihat oleh pengunjung');
    assert.equal(errors.length, 0, 'error JS: ' + errors.join(' | '));
    await ctx.close();
  });
}

test('jaringan 3G lambat: halaman tetap menampilkan isi, bukan layar kosong', async () => {
  const ctx = await browser.newContext({ viewport: SCREENS[0][1] });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (500 * 1024) / 8, uploadThroughput: (256 * 1024) / 8 });
  const t0 = Date.now();
  await page.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const text = await page.evaluate(() => document.body.innerText.trim().length);
  assert.ok(text > 50, 'halaman kosong saat jaringan lambat');
  console.log(`  3G: DOM siap ${(Date.now() - t0) / 1000}s`);
  await ctx.close();
});

test('alamat tidak dikenal menampilkan halaman tidak ditemukan (bukan layar kosong)', async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.goto(SITE + '/halaman-yang-tidak-ada-xyz', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  assert.ok((await page.evaluate(() => document.body.innerText.trim().length)) > 20);
  await ctx.close();
});
