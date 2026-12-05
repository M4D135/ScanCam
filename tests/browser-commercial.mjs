/**
 * Real shared-app browser regression with SIMULATED native services.
 * Run: npm run build && node tests/browser-commercial.mjs
 * Requires: npx playwright install chromium (installed by CI, never auto-downloaded here).
 * These results do not qualify a physical camera, OCR engine, native file picker,
 * purchase, Store sandbox, or an iOS/Android/Windows runtime.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createStore, addRead, appendJournal, setListContext } from '../src/lists.js';
import { createBackup } from '../src/files.js';
import { parseCsv } from '../src/core.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = join(ROOT, 'artifacts/browser');
const WORKSPACE_KEY = 'scancam.workspace.v2';
const PREFS_KEY = 'scanlibre.preferences.v1';
const FIXED_TIME = '2026-12-04T10:00:00.000Z';
const DISCOVERY = { state: 'discovery', source: 'none', owned: false, price: '2,99 €' };
const PURCHASED = { state: 'purchased', source: 'store', owned: true, price: '2,99 €' };
const preferences = { keepHistory: true, beep: false, autoCopy: false, language: 'fr', theme: 'dark', motion: 'reduced', uiScale: '100' };
await mkdir(OUTPUT, { recursive: true });
const html = await readFile(join(ROOT, 'dist/ScanCam.html'));
let commit = 'unknown';
try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { /* A source archive has no Git metadata. */ }
const summary = {
  format: 'scancam-browser-qualification/v1', startedAt: new Date().toISOString(), commit,
  htmlSha256: createHash('sha256').update(html).digest('hex'), environment: 'Chromium / Playwright; actual bundled shared app',
  simulated: ['native bridge v2', 'entitlements and purchases', 'OCR responses', 'native file save acknowledgements', 'storage failure', 'Chromium synthetic camera and delayed video bitmap', 'fictional QR image fixture'],
  notVerified: ['physical cameras', 'iOS WKWebView', 'Android WebView', 'Windows WebView2', 'real OCR accuracy', 'real Store purchases/restores', 'native save/share dialogs', 'screen readers'],
  cases: [], screenshots: [], files: [], pageErrors: [], externalRequests: [], status: 'running',
};

function fixture(count, prefix = 'DEMO') {
  let store = createStore(FIXED_TIME, { id: 'l_demo', name: 'Parc de démonstration' });
  store = setListContext(store, store.activeId, { state: 'À vérifier', location: 'Réserve fictive', equipmentType: 'Ordinateur', note: 'Données fictives de qualification' }, FIXED_TIME);
  let journal = [];
  for (let i = 0; i < count; i += 1) {
    const text = `${prefix}-${String(i + 1).padStart(6, '0')}`;
    const step = addRead(store, { text, format: 'Text', serial: String(i + 1).padStart(8, '0'), product: 'REF-DEMO' }, FIXED_TIME, { captureMethod: 'manual' });
    store = step.store;
    journal = appendJournal(journal, { ...step.item, item: step.item, list: step.list }, FIXED_TIME, { id: `j_demo_${i}` }).journal;
  }
  return { store, journal, preferences };
}
function envelope(value) { return { format: 'scancam-workspace', version: 2, savedAt: FIXED_TIME, legacyEligible: false, store: value.store, journal: value.journal }; }

/** Test-only injected object. It mimics the native message contract, not SDKs. */
function installSimulatedHost({ platform, seed, initialEntitlement, initialPreferences }) {
  if (!/^https?:$/u.test(location.protocol)) return;
  const originalSet = Storage.prototype.setItem;
  if (!localStorage.getItem('__scancam_browser_qa_seeded')) {
    originalSet.call(localStorage, 'scanlibre.preferences.v1', JSON.stringify(initialPreferences));
    if (seed) originalSet.call(localStorage, 'scancam.workspace.v2', JSON.stringify(seed));
    originalSet.call(localStorage, '__scancam_browser_qa_seeded', 'true');
  }
  let rights;
  try { rights = JSON.parse(sessionStorage.getItem('__scancam_qa_rights') || 'null') || initialEntitlement; } catch { rights = initialEntitlement; }
  const callbacks = new Set(), savedFiles = [], messages = [], pendingOcr = [];
  let failWrites = false, deferOcr = false, nextPurchase = null, nextRestore = null;
  // Hold a real browser-created bitmap across a viewport change. Observing its
  // disposal and transfer proves the stale frame never reached the decoder.
  const heldBitmaps = new WeakSet(), bitmapStats = { held: 0, closed: 0, transferred: 0 };
  let deferVideoBitmap = false, pendingVideoBitmap = null;
  if (typeof window.createImageBitmap === 'function') {
    const createBitmap = window.createImageBitmap.bind(window);
    window.createImageBitmap = async (...args) => {
      const hold = deferVideoBitmap && args[0] instanceof HTMLVideoElement;
      if (hold) deferVideoBitmap = false;
      const bitmap = await createBitmap(...args);
      if (!hold) return bitmap;
      heldBitmaps.add(bitmap); bitmapStats.held += 1;
      return new Promise((resolve) => { pendingVideoBitmap = { bitmap, resolve }; });
    };
    const closeBitmap = ImageBitmap.prototype.close;
    ImageBitmap.prototype.close = function () { if (heldBitmaps.has(this)) bitmapStats.closed += 1; return closeBitmap.call(this); };
    const postWorker = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, options) {
      const transfer = Array.isArray(options) ? options : options?.transfer || [];
      bitmapStats.transferred += transfer.filter((value) => heldBitmaps.has(value)).length;
      return postWorker.call(this, message, options);
    };
  }
  Storage.prototype.setItem = function (key, value) {
    if (failWrites && this === localStorage && key === 'scancam.workspace.v2') throw new DOMException('Simulated disk quota failure', 'QuotaExceededError');
    return originalSet.call(this, key, value);
  };
  function emit(message) { for (const listener of callbacks) listener({ data: JSON.stringify(message) }); }
  function saveRights(value) { rights = { ...value }; originalSet.call(sessionStorage, '__scancam_qa_rights', JSON.stringify(rights)); }
  function reply(request, data) { setTimeout(() => emit({ v: 2, type: 'response', id: request.id, status: 'ok', ...data }), 0); }
  const host = {
    platform, protocolVersion: 2,
    addEventListener(type, callback) { if (type === 'message') callbacks.add(callback); },
    postMessage(raw) {
      const message = JSON.parse(raw);
      messages.push({ type: message.type, v: message.v, action: message.action, id: message.id, kind: message.kind });
      if (message.v !== 2 || message.type !== 'request') return;
      if (message.action === 'capabilities') reply(message, { platform, edition: 'store', ocr: true, purchases: true, limits: { maxFileBytes: 16 * 1024 * 1024 } });
      else if (message.action === 'entitlement') reply(message, rights);
      else if (message.action === 'save-file' || message.action === 'share-file') {
        savedFiles.push({ name: message.name, mime: message.mime, base64: message.base64, action: message.action });
        reply(message, {});
      } else if (message.action === 'purchase' || message.action === 'restore') {
        const response = message.action === 'purchase' ? nextPurchase || { ...rights } : nextRestore || { ...rights };
        if (message.action === 'purchase') nextPurchase = null; else nextRestore = null;
        if (!response.status || response.status === 'ok') saveRights(response);
        reply(message, response);
      } else if (message.action === 'ocr') {
        if (deferOcr) pendingOcr.push(message);
        else reply(message, { text: 'S/N QA0002\nP/N REF-02', lines: [{ text: 'QA0002' }, { text: 'REF-02' }] });
      } else reply(message, { status: 'unavailable' });
    },
  };
  Object.defineProperty(window, 'ScanCamHost', { value: host, configurable: false, writable: false });
  window.__scancamQA = {
    savedFiles, messages, pendingOcr,
    setEntitlement(value) { saveRights(value); emit({ ...rights, v: 2, type: 'entitlement' }); },
    setNextPurchase(value) { nextPurchase = value; }, setNextRestore(value) { nextRestore = value; },
    lifecycle(state) { emit({ v: 1, type: 'lifecycle', state }); },
    armVideoBitmap() { deferVideoBitmap = true; },
    videoBitmapState() { return { ...bitmapStats, pending: Boolean(pendingVideoBitmap) }; },
    releaseVideoBitmap() { const pending = pendingVideoBitmap; pendingVideoBitmap = null; pending?.resolve(pending.bitmap); },
    setWriteFailure(value) { failWrites = value; }, setOcrDeferred(value) { deferOcr = value; },
    releaseOcr() { for (const request of pendingOcr.splice(0)) reply(request, { text: 'STALE-SERIAL-DO-NOT-SAVE', lines: [{ text: 'STALE-SERIAL-DO-NOT-SAVE' }] }); },
  };
}

const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname;
  if (path === '/' || path === '/ScanCam.html') { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(html); }
  else if (path === '/favicon.ico') { response.writeHead(204); response.end(); }
  else { response.writeHead(404); response.end('Not found'); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
let currentCheck = '';

async function check(name, run) {
  currentCheck = name;
  const started = Date.now();
  try { await run(); summary.cases.push({ name, status: 'passed', durationMs: Date.now() - started }); console.log(`PASS ${name}`); }
  catch (error) { summary.cases.push({ name, status: 'failed', durationMs: Date.now() - started, error: error.stack || String(error) }); throw error; }
}
async function snapshot(page) { return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), WORKSPACE_KEY); }
async function rawSnapshot(page) { return page.evaluate((key) => localStorage.getItem(key), WORKSPACE_KEY); }
async function waitDialogClosed(page) {
  await page.waitForFunction(() => !document.querySelector('dialog[open]') && !history.state?.scancamDialog);
}
async function closeDialog(page) {
  if (await page.locator('dialog[open]').count()) { await page.keyboard.press('Escape'); await waitDialogClosed(page); }
}
async function nav(page, screen) {
  await closeDialog(page);
  await page.locator(`[data-nav="${screen}"]:visible`).first().click();
  await page.waitForFunction((wanted) => document.documentElement.dataset.screen === wanted, screen);
}
async function settings(page, section) { await nav(page, 'settings'); await page.locator(`[data-settings-nav="${section}"]:visible`).first().click(); }
async function openFiles(page) { await nav(page, 'lists'); await page.locator('#inventoryFiles').click(); await page.locator('#inventoryFileDialog[open]').waitFor(); }
async function openText(page, { text = '', serial = '', product = '' } = {}) {
  await nav(page, 'scanner'); await page.locator('#inventoryCapture').click();
  await page.locator('#inventoryText[open]').waitFor();
  await page.locator('#captureForm-text').fill(text); await page.locator('#captureForm-serial').fill(serial); await page.locator('#captureForm-product').fill(product);
}
async function capture(page, values) { await openText(page, values); await page.locator('#saveCapture').click(); await waitDialogClosed(page); }
async function openCommerce(page) { await settings(page, 'data'); await page.locator('#inventoryCommerce').click(); await page.locator('#inventoryPurchase[open]').waitFor(); }
async function saveFromUi(page, id, suffix) {
  const before = await page.evaluate(() => __scancamQA.savedFiles.length);
  await page.locator(id).click();
  await page.waitForFunction((count) => __scancamQA.savedFiles.length > count, before);
  const file = await page.evaluate(() => __scancamQA.savedFiles.at(-1));
  const bytes = Buffer.from(file.base64, 'base64');
  const path = join(OUTPUT, `simulated-native-${suffix}`);
  await writeFile(path, bytes);
  summary.files.push({ path: `artifacts/browser/simulated-native-${suffix}`, mime: file.mime, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), source: 'actual app export, simulated native handoff' });
  return { ...file, bytes };
}
async function prepareRestore(page, value) {
  const text = typeof value === 'string' ? value : createBackup(value, FIXED_TIME);
  await page.locator('#inventoryFileDialog input[type="file"]').setInputFiles({ name: 'fictional-inventory.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.waitForFunction(() => !document.getElementById('confirmRestore').disabled && Boolean(document.getElementById('restorePreview').textContent));
}
async function screenshot(page, name, note) {
  await page.screenshot({ path: join(OUTPUT, name), fullPage: false, animations: 'disabled' });
  const viewport = page.viewportSize(); const scale = await page.evaluate(() => devicePixelRatio);
  summary.screenshots.push({ path: `artifacts/browser/${name}`, viewport, deviceScaleFactor: scale, width: viewport.width * scale, height: viewport.height * scale, note, simulated: true });
}
async function noOverflow(page, label) {
  const bounds = await page.evaluate(() => {
    const modal = document.querySelector('dialog[open]'); const box = modal?.getBoundingClientRect();
    const inner = modal?.querySelector('.sheet-inner');
    return { viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth,
      modal: box ? { left: box.left, right: box.right } : null,
      inner: inner ? { width: inner.clientWidth, contentWidth: inner.scrollWidth } : null };
  });
  assert.ok(bounds.document <= bounds.viewport + 1 && bounds.body <= bounds.viewport + 1, `${label}: page overflows horizontally ${JSON.stringify(bounds)}`);
  if (bounds.modal) assert.ok(bounds.modal.left >= -1 && bounds.modal.right <= bounds.viewport + 1, `${label}: modal exceeds viewport ${JSON.stringify(bounds)}`);
  if (bounds.inner) assert.ok(bounds.inner.contentWidth <= bounds.inner.width + 1, `${label}: modal content overflows horizontally ${JSON.stringify(bounds)}`);
}
async function scenario(name, options, run) {
  currentCheck = `${name}: setup`;
  const pageErrorsStart = summary.pageErrors.length;
  const context = await browser.newContext({ viewport: options.viewport || { width: 390, height: 844 }, deviceScaleFactor: options.scale || 1, isMobile: options.mobile ?? true, hasTouch: options.mobile ?? true, locale: 'fr-FR', reducedMotion: 'reduce', permissions: ['camera'] });
  await context.addInitScript(installSimulatedHost, { platform: options.platform || 'android', seed: options.seed ? envelope(options.seed) : null, initialEntitlement: options.entitlement || DISCOVERY, initialPreferences: options.preferences || preferences });
  const page = await context.newPage(); page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => summary.pageErrors.push({ scenario: name, message: error.message, stack: error.stack }));
  page.on('request', (request) => { if (/^https?:/u.test(request.url()) && !request.url().startsWith(`${origin}/`)) summary.externalRequests.push({ scenario: name, url: request.url() }); });
  try {
    await page.goto(`${origin}/ScanCam.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.getElementById('engineStatus')?.dataset.state === 'success', undefined, { timeout: 30000 });
    await page.waitForFunction(() => Boolean(window.__scancamQA));
    await run(page);
    await check(`${name}: no uncaught page error`, async () => assert.equal(summary.pageErrors.length, pageErrorsStart, JSON.stringify(summary.pageErrors.slice(pageErrorsStart))));
  } catch (error) {
    if (!summary.cases.some((entry) => entry.name === currentCheck && entry.status === 'failed')) summary.cases.push({ name: `${name}: setup or navigation`, status: 'failed', error: error.stack || String(error) });
    console.error(`FAIL ${name}: ${error.message}`);
    try { await screenshot(page, `failure-${name.replace(/[^a-z0-9-]/giu, '-')}.png`, 'Failure evidence from simulated browser run'); } catch { /* Browser may have exited. */ }
  } finally { await context.close(); }
}

try {
  browser = await chromium.launch({ headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  summary.browserVersion = browser.version();

  await scenario('inventory-lifecycle', {}, async (page) => {
    await check('manual collection, context and corrected serial survive reread and reload', async () => {
      await settings(page, 'data'); await page.locator('#inventoryContext').click();
      await page.locator('#contextForm-location').fill('Réserve fictive B12'); await page.locator('#contextForm-equipmentType').fill('PC portable'); await page.locator('#saveContext').click(); await waitDialogClosed(page);
      await capture(page, { text: 'SN=00000123;PN=O0I1', serial: '00000123', product: 'O0I1' });
      let stored = await snapshot(page); assert.equal(stored.store.lists[0].items[0].location, 'Réserve fictive B12');
      await page.locator('#scanResultOpen').click(); await page.locator('#inventoryEdit').click();
      await page.locator('#equipmentForm-serial').fill('00000999'); await page.locator('#equipmentForm-note').fill('Étiquette vérifiée — matériel fictif'); await page.locator('#saveEquipment').click(); await waitDialogClosed(page);
      await capture(page, { text: 'SN=00000123;PN=O0I1', serial: '00000123', product: 'O0I1' });
      stored = await snapshot(page); const item = stored.store.lists[0].items[0];
      assert.equal(item.count, 2); assert.equal(item.serial, '00000999'); assert.equal(item.extracted.serial, '00000123'); assert.equal(item.corrections.serial, '00000999'); assert.equal(item.location, 'Réserve fictive B12');
      const before = stored.store; await page.reload(); await page.waitForFunction(() => document.getElementById('engineStatus')?.dataset.state === 'success');
      assert.deepEqual((await snapshot(page)).store, before);
    });
    await check('UI exports real XLSX, protected CSV and complete JSON through binary bridge', async () => {
      await openFiles(page);
      const backup = await saveFromUi(page, '#backupInventory', 'inventory-backup.json'); const parsed = JSON.parse(backup.bytes.toString('utf8'));
      assert.deepEqual(parsed.store, (await snapshot(page)).store); assert.equal(parsed.journal.length, 2);
      const xlsx = await saveFromUi(page, '#exportXlsx', 'inventory.xlsx'); assert.equal(xlsx.bytes.subarray(0, 4).toString('hex'), '504b0304'); assert.equal(xlsx.mime, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      const csv = await saveFromUi(page, '#exportInventoryCsv', 'inventory.csv'); const table = parseCsv(csv.bytes.toString('utf8'));
      assert.equal(table[1][table[0].indexOf('Numéro de série')], '00000999'); assert.equal(table[1].at(-1), 'scancam-csv-v2');
      await nav(page, 'lists'); await page.locator('#openJournal').click();
      const journalCsv = await saveFromUi(page, '#exportJournal', 'journal-toolbar.csv');
      const [columns, ...reads] = parseCsv(journalCsv.bytes.toString('utf8'));
      assert.deepEqual(reads.map((row) => row[columns.indexOf('Numéro de série')]).sort(), ['00000123', '00000999']);
      assert.ok(reads.every((row) => row[columns.indexOf('Emplacement')] === 'Réserve fictive B12'));
      await openFiles(page);
    });
    await check('restore preview and cancel leave data unchanged; confirmed over-quota backup remains exportable', async () => {
      const before = await rawSnapshot(page), incoming = fixture(45, 'RESTORE');
      await prepareRestore(page, incoming); assert.equal(await rawSnapshot(page), before);
      assert.match(await page.locator('#restorePreview').textContent(), /45/); await closeDialog(page); assert.equal(await rawSnapshot(page), before);
      await openFiles(page); await prepareRestore(page, incoming); await page.locator('#confirmRestore').click();
      await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).store.lists[0].items.length === 45, WORKSPACE_KEY);
      assert.equal((await snapshot(page)).store.lists[0].items.length, 45);
      const exported = await saveFromUi(page, '#backupInventory', 'restored-over-quota.json'); assert.equal(JSON.parse(exported.bytes.toString('utf8')).store.lists[0].items.length, 45);
      await openText(page, { text: 'NEW-OVER-QUOTA', serial: '00999999' }); const old = await rawSnapshot(page); await page.locator('#saveCapture').click();
      await page.waitForFunction(() => document.getElementById('appMessage').textContent.includes('30'));
      assert.equal(await rawSnapshot(page), old); await closeDialog(page);
      await capture(page, { text: 'RESTORE-000001', serial: '00000001', product: 'REF-DEMO' });
      assert.equal((await snapshot(page)).store.lists[0].items.find((item) => item.text === 'RESTORE-000001').count, 2);
    });
  });

  await scenario('restore-file-race', { seed: fixture(1) }, async (page) => {
    await check('latest restore file wins over a delayed predecessor and a closed dialog ignores its late read error', async () => {
      await page.evaluate(() => {
        const read = File.prototype.text, pending = new Map();
        window.__restoreFileGate = {
          pending,
          release(name) { const wait = pending.get(name); pending.delete(name); wait.resolve(); },
          reject(name) { const wait = pending.get(name); pending.delete(name); wait.reject(new Error('Simulated late file read failure')); },
        };
        File.prototype.text = async function () {
          const value = await read.call(this);
          if (this.name.startsWith('delayed-restore-')) await new Promise((resolve, reject) => pending.set(this.name, { resolve, reject }));
          return value;
        };
      });
      const file = (name, value) => ({ name, mimeType: 'application/json', buffer: Buffer.from(createBackup(value, FIXED_TIME)) });
      const first = fixture(3, 'RESTORE-A'), latest = fixture(2, 'RESTORE-B');
      await openFiles(page); const before = await rawSnapshot(page);
      const input = page.locator('#inventoryFileDialog input[type="file"]');
      await input.setInputFiles(file('delayed-restore-A.json', first));
      await page.waitForFunction(() => __restoreFileGate.pending.has('delayed-restore-A.json'));
      await input.setInputFiles(file('restore-B.json', latest));
      await page.waitForFunction(() => !document.getElementById('confirmRestore').disabled && document.getElementById('restorePreview').textContent.includes('restore-B.json'));
      const preview = await page.locator('#restorePreview').textContent();
      await page.evaluate(() => __restoreFileGate.release('delayed-restore-A.json'));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.locator('#restorePreview').textContent(), preview); assert.equal(await rawSnapshot(page), before);
      await page.locator('#confirmRestore').click();
      assert.deepEqual((await snapshot(page)).store, latest.store);
      const restored = await rawSnapshot(page);
      await input.setInputFiles(file('delayed-restore-closed.json', first));
      await page.waitForFunction(() => __restoreFileGate.pending.has('delayed-restore-closed.json'));
      await closeDialog(page); await openFiles(page);
      await page.evaluate(() => __restoreFileGate.reject('delayed-restore-closed.json'));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.locator('#restorePreview').textContent(), '');
      assert.equal(await page.locator('#confirmRestore').isDisabled(), true); assert.equal(await rawSnapshot(page), restored);
    });
  });

  await scenario('discovery-csv-quota', {}, async (page) => {
    await check('31-row CSV changes nothing; 30-row CSV imports only after confirmation and activates its list', async () => {
      await nav(page, 'lists'); const before = await rawSnapshot(page);
      const csv = (count) => `Contenu;Format\r\n${Array.from({ length: count }, (_, i) => `CSV-${String(i + 1).padStart(4, '0')};Text`).join('\r\n')}\r\n`;
      await page.locator('#csvInput').setInputFiles({ name: 'thirty-one.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(31)) });
      await page.waitForFunction(() => document.getElementById('appMessage').textContent.includes('30')); assert.equal(await rawSnapshot(page), before);
      await page.locator('#csvInput').setInputFiles({ name: 'thirty.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(30)) });
      await page.locator('#confirmDialog[open]').waitFor(); assert.equal(await rawSnapshot(page), before);
      await page.locator('#confirmAccept').click(); await waitDialogClosed(page);
      const after = await snapshot(page); assert.equal(after.store.lists.length, 1); assert.equal(after.store.lists[0].items.length, 30); assert.equal(after.store.activeId, after.store.lists[0].id);
      const full = await rawSnapshot(page); await openText(page, { text: 'THIRTY-FIRST' }); await page.locator('#saveCapture').click();
      await page.waitForFunction(() => document.getElementById('appMessage').textContent.includes('30')); assert.equal(await rawSnapshot(page), full);
    });
  });

  await scenario('purchase-state-machine', { seed: fixture(1) }, async (page) => {
    await check('pending purchase grants no rights; purchased then revoked preserve stored data and exports', async () => {
      const before = await rawSnapshot(page); await openCommerce(page);
      assert.equal(await page.locator('#purchaseUnlock').isEnabled(), true);
      await page.evaluate(() => __scancamQA.setNextPurchase({ state: 'pending', source: 'none', owned: false, price: '2,99 €' }));
      await page.locator('#purchaseUnlock').click(); await page.waitForFunction(() => document.getElementById('commerceStatus').textContent.includes('attente'));
      assert.equal(await page.locator('#purchaseUnlock').isDisabled(), true); assert.equal(await rawSnapshot(page), before);
      await page.evaluate((rights) => __scancamQA.setEntitlement(rights), PURCHASED);
      await page.waitForFunction(() => document.getElementById('commerceStatus').textContent.includes('débloquée'));
      await nav(page, 'lists'); await page.locator('#newList').click(); await page.locator('#nameInput').fill('Deuxième contexte fictif'); await page.locator('#nameSubmit').click(); await waitDialogClosed(page);
      assert.equal((await snapshot(page)).store.lists.length, 2); const purchasedState = await rawSnapshot(page);
      await page.evaluate(() => __scancamQA.setEntitlement({ state: 'revoked', source: 'none', owned: false, price: '2,99 €' }));
      await openCommerce(page); assert.match(await page.locator('#commerceStatus').textContent(), /révoqué/); assert.equal(await rawSnapshot(page), purchasedState);
      await openFiles(page); const exported = await saveFromUi(page, '#backupInventory', 'revoked-data-backup.json'); assert.equal(JSON.parse(exported.bytes.toString('utf8')).store.lists.length, 2);
      await openCommerce(page); await page.evaluate((rights) => __scancamQA.setNextRestore(rights), PURCHASED); await page.locator('#restorePurchase').click();
      await page.waitForFunction(() => document.getElementById('commerceStatus').textContent.includes('débloquée'));
      await page.evaluate(() => __scancamQA.setNextRestore({ status: 'failed', error: 'network-unavailable' })); await page.locator('#restorePurchase').click();
      await page.waitForFunction(() => !document.getElementById('restorePurchase').disabled); assert.match(await page.locator('#commerceStatus').textContent(), /débloquée/); assert.equal(await rawSnapshot(page), purchasedState);
    });
  });

  await scenario('storage-failure', { seed: fixture(1) }, async (page) => {
    await check('setItem failure rolls back collection and journal without success signal; retry succeeds', async () => {
      const before = await rawSnapshot(page);
      const signalCount = await page.evaluate(() => __scancamQA.messages.filter((entry) => entry.type === 'haptic').length);
      await page.evaluate(() => __scancamQA.setWriteFailure(true)); await openText(page, { text: 'UNSAVED-DEMO', serial: '00007777' }); await page.locator('#saveCapture').click();
      await page.waitForFunction(() => document.getElementById('appMessage').textContent.includes('non enregistrée'));
      assert.equal(await rawSnapshot(page), before); assert.equal(await page.locator('#inventoryText').evaluate((el) => el.open), true);
      assert.equal(await page.evaluate(() => __scancamQA.messages.filter((entry) => entry.type === 'haptic').length), signalCount);
      await page.evaluate(() => __scancamQA.setWriteFailure(false)); await page.locator('#saveCapture').click(); await waitDialogClosed(page);
      const after = await snapshot(page); assert.equal(after.store.lists[0].items.length, 2); assert.equal(after.journal.length, 2);
    });
  });

  await scenario('text-camera-lifecycle', { seed: fixture(1) }, async (page) => {
    await check('explicit text input remains valid after the synthetic camera is released on background', async () => {
      await nav(page, 'scanner'); await page.locator('#cameraToggle').click();
      await page.waitForFunction(() => document.documentElement.dataset.activity === 'running');
      await openText(page, { text: 'MANUAL-AFTER-CAMERA-RELEASE', serial: '00008888' });
      await page.evaluate(() => { __scancamQA.lifecycle('hidden'); __scancamQA.lifecycle('visible'); });
      await page.waitForFunction(() => document.getElementById('cameraToggle').dataset.camera === 'off');
      await page.locator('#saveCapture').click(); await waitDialogClosed(page);
      assert.ok((await snapshot(page)).store.lists[0].items.some((item) => item.text === 'MANUAL-AFTER-CAMERA-RELEASE'));
    });
  });

  await scenario('camera-rotation', { seed: fixture(1) }, async (page) => {
    await check('rotation during bitmap capture disposes the stale frame before decoder transfer', async () => {
      await nav(page, 'scanner'); await page.locator('#cameraToggle').click();
      await page.waitForFunction(() => document.documentElement.dataset.activity === 'running' && !document.getElementById('manualScan').disabled);
      const before = await rawSnapshot(page);
      await page.evaluate(() => __scancamQA.armVideoBitmap()); await page.locator('#manualScan').click();
      await page.waitForFunction(() => __scancamQA.videoBitmapState().pending);
      await page.setViewportSize({ width: 844, height: 390 });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.evaluate(() => __scancamQA.releaseVideoBitmap());
      await page.waitForFunction(() => __scancamQA.videoBitmapState().closed > 0);
      assert.equal(await page.evaluate(() => __scancamQA.videoBitmapState().transferred), 0, 'A stale video bitmap must be closed before it reaches the worker');
      await page.waitForFunction(() => document.getElementById('manualScan').getAttribute('aria-busy') === 'false');
      assert.equal(await rawSnapshot(page), before);
      assert.equal(await page.locator('html').getAttribute('data-activity'), 'running');
      await noOverflow(page, 'synthetic camera after portrait-to-landscape rotation');
    });
  });

  await scenario('ocr-cancellation', { seed: fixture(1) }, async (page) => {
    await check('late OCR reply after cancellation cannot populate a new capture or save data', async () => {
      const before = await rawSnapshot(page); await openText(page); await page.evaluate(() => __scancamQA.setOcrDeferred(true));
      await page.locator('#inventoryText input[type="file"]').setInputFiles(join(ROOT, 'examples/qr-demo.png'));
      await page.waitForFunction(() => __scancamQA.pendingOcr.length === 1);
      await closeDialog(page); await openText(page); await page.evaluate(() => __scancamQA.releaseOcr());
      await page.waitForFunction(() => __scancamQA.pendingOcr.length === 0);
      // A render turn lets the posted stale reply reach the bridge's missing ID.
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.locator('#captureForm-text').inputValue(), ''); assert.equal(await page.locator('#ocrOriginal').inputValue(), ''); assert.equal(await rawSnapshot(page), before);
      assert.ok(await page.evaluate(() => __scancamQA.messages.some((entry) => entry.v === 2 && entry.type === 'cancel')));
    });
  });

  await scenario('responsive-keyboard', { seed: fixture(4), entitlement: PURCHASED, mobile: false }, async (page) => {
    await check('320/390 portrait and 844 landscape retain reachable modal controls and horizontal bounds', async () => {
      for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
        await page.setViewportSize(viewport); await openText(page, { text: 'CLAVIER-FICTIF' }); await noOverflow(page, `${viewport.width}x${viewport.height}`);
        const visited = new Set(), trace = [];
        for (const key of ['Tab', 'Shift+Tab']) {
          for (let i = 0; i < 12; i += 1) {
            await page.keyboard.press(key);
            const focus = await page.evaluate(() => ({
              id: document.activeElement?.id, tag: document.activeElement?.tagName,
              documentHasFocus: document.hasFocus(), dialog: document.querySelector('dialog[open]')?.id,
              inDialog: Boolean(document.querySelector('dialog[open]')?.contains(document.activeElement)),
            }));
            trace.push({ key, ...focus }); visited.add(focus.id);
            assert.equal(focus.inDialog, true, `Keyboard focus must remain in the modal at ${viewport.width}x${viewport.height}: ${JSON.stringify(trace)}`);
          }
        }
        for (const id of ['captureForm-text', 'captureForm-serial', 'captureForm-product', 'saveCapture']) assert.ok(visited.has(id), `Keyboard navigation must reach ${id}: ${JSON.stringify(trace)}`);
        await closeDialog(page);
      }
    });
    await check('200 percent app text size remains usable with keyboard and without horizontal page overflow', async () => {
      await page.setViewportSize({ width: 390, height: 844 }); await settings(page, 'appearance'); await page.locator('#uiScale').selectOption('200');
      await openText(page); await noOverflow(page, '390x844 at 200%'); await page.locator('#captureForm-text').fill('ACCESSIBILITE-DEMO'); await page.locator('#saveCapture').focus(); await page.keyboard.press('Enter'); await waitDialogClosed(page);
      assert.ok((await snapshot(page)).store.lists[0].items.some((item) => item.text === 'ACCESSIBILITE-DEMO'));
    });
  });

  await scenario('english-light-journey', { seed: fixture(1), entitlement: PURCHASED }, async (page) => {
    await check('English collection, correction and export preserve user values in light theme after reload', async () => {
      await settings(page, 'appearance'); await page.locator('#languageSelect').selectOption('en');
      await page.waitForFunction(() => document.documentElement.lang === 'en');
      await page.locator('#toggleTheme').click();
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
      // These match French UI dictionary keys intentionally: equipment data
      // must remain literal, even when the interface language changes.
      await openText(page, { text: 'Fichiers', serial: '00000042', product: 'Inventaire' });
      assert.equal(await page.locator('#inventoryText-title').textContent(), 'Enter a code or text');
      assert.equal(await page.locator('#saveCapture').textContent(), 'Add to list');
      await page.locator('#saveCapture').click(); await waitDialogClosed(page);
      await page.locator('#scanResultOpen').click(); await page.locator('#inventoryEdit').click();
      assert.equal(await page.locator('#inventoryEditor-title').textContent(), 'Equipment details');
      assert.equal(await page.locator('#equipmentForm-product').inputValue(), 'Inventaire');
      await page.locator('#equipmentForm-serial').fill('00000043');
      assert.equal(await page.locator('#saveEquipment').textContent(), 'Save');
      await page.locator('#saveEquipment').click(); await waitDialogClosed(page);
      await page.reload(); await page.waitForFunction(() => document.getElementById('engineStatus')?.dataset.state === 'success');
      assert.equal(await page.locator('html').getAttribute('lang'), 'en'); assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
      const item = (await snapshot(page)).store.lists[0].items.find((entry) => entry.text === 'Fichiers');
      assert.equal(item.serial, '00000043'); assert.equal(item.product, 'Inventaire');
      await openFiles(page); assert.equal(await page.locator('#inventoryFileDialog-title').textContent(), 'Files');
      assert.equal(await page.locator('#exportXlsx').textContent(), 'Export Excel');
      const exported = await saveFromUi(page, '#backupInventory', 'english-light-backup.json');
      assert.equal(JSON.parse(exported.bytes.toString('utf8')).preferences.language, 'en');
      await noOverflow(page, 'English files dialog in light theme');
      await screenshot(page, 'simulated-english-light-files.png', 'Actual English export interface in light theme; fictional inventory and simulated native services');
    });
    await check('Collapsed navigation keeps translated accessible names and code count at 100 and 200 percent text size', async () => {
      await closeDialog(page);
      const before = await rawSnapshot(page);
      await page.setViewportSize({ width: 1032, height: 900 });
      for (const scale of ['100', '200']) {
        await settings(page, 'appearance'); await page.locator('#uiScale').selectOption(scale);
        assert.equal(await page.locator('#navListsLabel').isVisible(), false, 'The regression must exercise an icon-only navigation rail.');
        const navigation = page.getByRole('navigation', { name: 'ScanCam screens', exact: true });
        await navigation.getByRole('button', { name: 'Lists 2', exact: true }).click();
        assert.equal(await page.locator('html').getAttribute('data-screen'), 'lists');
        await navigation.getByRole('button', { name: 'Scan', exact: true }).click();
        assert.equal(await page.locator('html').getAttribute('data-screen'), 'scanner');
        await navigation.getByRole('button', { name: 'Settings', exact: true }).click();
        assert.equal(await page.locator('html').getAttribute('data-screen'), 'settings');
      }
      await settings(page, 'appearance'); await page.locator('#uiScale').selectOption('100');
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(await rawSnapshot(page), before);
    });
    await check('English reload can switch inventory labels and accessibility names back to French without changing data', async () => {
      const before = await rawSnapshot(page);
      await settings(page, 'appearance'); await page.locator('#languageSelect').selectOption('fr');
      await page.waitForFunction(() => document.documentElement.lang === 'fr');
      assert.equal(await page.locator('#inventoryCapture').getAttribute('aria-label'), 'Saisir / lire du texte');
      assert.equal(await page.locator('#inventoryEditor-title').textContent(), 'Fiche matériel');
      assert.equal(await page.locator('#saveEquipment').textContent(), 'Enregistrer');
      await openFiles(page);
      assert.equal(await page.locator('#inventoryFileDialog-title').textContent(), 'Fichiers');
      assert.equal(await page.locator('#exportXlsx').textContent(), 'Exporter Excel');
      assert.equal(await page.locator('#exportScope option[value="all"]').textContent(), 'Toutes les listes');
      assert.equal(await rawSnapshot(page), before);
      assert.equal(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).language, PREFS_KEY), 'fr');
      await closeDialog(page); await page.setViewportSize({ width: 1032, height: 900 });
      await page.getByRole('navigation', { name: 'Écrans de ScanCam', exact: true })
        .getByRole('button', { name: 'Listes 2', exact: true }).click();
      assert.equal(await page.locator('html').getAttribute('data-screen'), 'lists');
      assert.equal(await rawSnapshot(page), before);
    });
  });

  for (const device of [
    { name: 'iphone', platform: 'ios', viewport: { width: 440, height: 956 }, scale: 3, mobile: true },
    { name: 'android', platform: 'android', viewport: { width: 360, height: 640 }, scale: 3, mobile: true },
    { name: 'windows', platform: 'windows', viewport: { width: 1366, height: 768 }, scale: 1, mobile: false },
  ]) {
    await scenario(`screenshots-${device.name}`, { ...device, seed: fixture(7), entitlement: PURCHASED }, async (page) => {
      await check(`${device.name}: actual shared-app screenshots with fictional inventory`, async () => {
        await nav(page, 'lists'); await page.locator('.list-card-open').first().click(); await page.locator('#historyBody .history-open').first().waitFor();
        await screenshot(page, `simulated-${device.name}-inventory.png`, 'Actual bundled interface; fictional inventory; native services simulated in Chromium');
        await page.locator('#historyBody .history-open').first().click(); await page.locator('#inventoryEdit').click();
        await screenshot(page, `simulated-${device.name}-equipment.png`, 'Actual equipment editor; fictional data; not a physical-device capture');
        await closeDialog(page); await openFiles(page);
        await screenshot(page, `simulated-${device.name}-files.png`, 'Actual export and backup interface; native save acknowledgement simulated');
        await nav(page, 'scanner');
        const before = (await snapshot(page)).store.lists[0].items.length;
        await page.locator('#imageInput').setInputFiles(join(ROOT, 'examples/qr-demo.png'));
        await page.waitForFunction(({ key, count }) => {
          const value = JSON.parse(localStorage.getItem(key));
          return value.store.lists[0].items.length > count && document.documentElement.dataset.activity !== 'importing';
        }, { key: WORKSPACE_KEY, count: before });
        const imageItem = (await snapshot(page)).store.lists[0].items.find((item) => item.captureMethod === 'image');
        assert.ok(imageItem?.text, 'The actual bundled decoder must read the fictional QR fixture');
        await screenshot(page, `simulated-${device.name}-scanner.png`, 'Actual scanner after decoding the repository QR image fixture; simulated device viewport and native services; no physical camera');
      });
    });
  }

  await check('no business data request leaves the loopback test origin', async () => assert.deepEqual(summary.externalRequests, []));
} catch (error) {
  summary.launchOrHarnessError = error.stack || String(error);
  summary.cases.push({ name: 'browser-launch-or-harness', status: 'failed', error: summary.launchOrHarnessError });
  console.error(error.message);
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
  summary.finishedAt = new Date().toISOString();
  summary.passed = summary.cases.filter((entry) => entry.status === 'passed').length;
  summary.failed = summary.cases.filter((entry) => entry.status === 'failed').length;
  summary.status = summary.failed ? 'failed' : 'passed';
  await writeFile(join(OUTPUT, 'qa.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`Browser QA: ${summary.passed} passed, ${summary.failed} failed; artifacts/browser/qa.json`);
  if (summary.failed) process.exitCode = 1;
}
