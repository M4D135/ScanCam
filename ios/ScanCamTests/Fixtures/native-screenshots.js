/* Test-bundle only. Drives the real UI; never replaces ScanCamHost or grants rights.
 * Kept byte-identical to ios/ScanCamTests/Fixtures/native-screenshots.js. */
(() => {
  'use strict';
  const WORKSPACE = 'scancam.workspace.v2';
  const errors = [];
  addEventListener('error', event => errors.push(String(event.message)));
  addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = element => element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  async function until(predicate, description, milliseconds = 15000) {
    const deadline = Date.now() + milliseconds;
    while (Date.now() < deadline) { if (predicate()) return; await pause(75); }
    throw new Error(`Timed out: ${description}`);
  }
  function click(selector) {
    const element = [...document.querySelectorAll(selector)].find(visible);
    if (!element || element.disabled) throw new Error(`Control unavailable: ${selector}`);
    element.click();
  }
  function fill(selector, value) {
    const element = document.querySelector(selector);
    if (!visible(element)) throw new Error(`Field unavailable: ${selector}`);
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function workspace() { return JSON.parse(localStorage.getItem(WORKSPACE) || 'null'); }
  function items() { return workspace()?.store?.lists?.flatMap(list => list.items) || []; }
  async function close() {
    const dialog = document.querySelector('dialog[open]');
    if (dialog) {
      const button = dialog.querySelector('[data-close-dialog]') || [...dialog.querySelectorAll('button')].find(button => /^(Annuler|Cancel|Fermer|Close)$/u.test(button.textContent.trim()));
      if (!button) throw new Error(`No close control in ${dialog.id}`);
      button.click();
    }
    await until(() => !document.querySelector('dialog[open]') && !history.state?.scancamDialog, 'dialog closes');
  }
  async function nav(screen) {
    await close();
    click(`[data-nav="${screen}"]`);
    await until(() => document.documentElement.dataset.screen === screen, `screen ${screen}`);
  }
  async function settings(section) { await nav('settings'); click(`[data-settings-nav="${section}"]`); }
  async function language(code) {
    await settings('appearance');
    fill('#languageSelect', code);
    fill('#motionPreference', 'reduced');
    fill('#uiScale', '100');
    await until(() => document.documentElement.lang === code, `language ${code}`);
    if (document.documentElement.dataset.theme !== 'dark') click('#toggleTheme');
    await close();
  }
  let requestNumber = 0;
  function nativeRequest(action) {
    return new Promise((resolve, reject) => {
      const id = `native-screenshot-${++requestNumber}`;
      const host = window.ScanCamHost;
      const timer = setTimeout(() => { host.removeEventListener?.('message', listener); reject(new Error(`Native ${action} timed out`)); }, 15000);
      const listener = event => {
        let response; try { response = JSON.parse(event.data); } catch { return; }
        if (response.v !== 2 || response.type !== 'response' || response.id !== id) return;
        clearTimeout(timer); host.removeEventListener?.('message', listener);
        if (response.status !== 'ok') reject(new Error(`Native ${action}: ${response.status}`)); else resolve(response);
      };
      host.addEventListener('message', listener);
      host.postMessage(JSON.stringify({ v: 2, type: 'request', id, action }));
    });
  }
  async function importQr(base64) {
    await nav('scanner');
    const count = items().length;
    const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], 'fictional-qr-demo.png', { type: 'image/png' }));
    const input = document.getElementById('imageInput');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await until(() => items().length === count + 1 && document.documentElement.dataset.activity !== 'importing', 'real QR image import', 30000);
    if (!items().some(item => item.captureMethod === 'image')) throw new Error('QR did not use the image import path');
  }
  let nativeProof;
  async function seed(base64) {
    await until(() => window.ScanCamHost?.protocolVersion === 2 && document.getElementById('engineStatus')?.dataset.state === 'success', 'real native app ready', 30000);
    if (!['android', 'ios'].includes(ScanCamHost.platform)) throw new Error('Expected real mobile host');
    if (items().length) throw new Error('Screenshot test requires a fresh disposable installation; existing inventory was preserved');
    const capabilities = await nativeRequest('capabilities');
    const entitlement = await nativeRequest('entitlement');
    if (capabilities.platform !== ScanCamHost.platform || capabilities.ocr !== true) throw new Error('Real native capabilities missing');
    if (entitlement.owned === true && entitlement.source === 'store') throw new Error('Screenshot run requires an installation without a purchased entitlement; clear any local StoreKit test session first');
    nativeProof = { platform: ScanCamHost.platform, protocolVersion: ScanCamHost.protocolVersion, origin: location.origin, capabilities, entitlement };
    await language('fr');
    await settings('sound');
    if (document.getElementById('beepEnabled').checked) click('#beepEnabled');
    await settings('data');
    if (document.getElementById('autoCopy').checked) click('#autoCopy');
    if (!document.getElementById('keepHistory').checked) click('#keepHistory');
    click('#inventoryContext');
    await until(() => document.getElementById('inventoryDefaults')?.open, 'context editor');
    fill('#contextForm-state', 'À vérifier / To review');
    fill('#contextForm-location', 'Réserve fictive / Demo stockroom');
    fill('#contextForm-equipmentType', 'PC portable / Laptop');
    fill('#contextForm-note', 'Données fictives de démonstration. Fictional demonstration data.');
    click('#saveContext'); await close();
    await nav('lists'); click('.list-card-menu');
    click('[data-list-action="rename"]');
    await until(() => document.getElementById('nameDialog')?.open, 'rename list');
    fill('#nameInput', 'DEMO • Fictional inventory'); click('#nameSubmit'); await close();
    for (let index = 1; index <= 7; index += 1) {
      await nav('scanner'); click('#inventoryCapture');
      await until(() => document.getElementById('inventoryText')?.open, 'manual entry');
      fill('#captureForm-text', `DEMO-${String(index).padStart(6, '0')}`);
      fill('#captureForm-serial', String(index).padStart(8, '0'));
      fill('#captureForm-product', `REF-DEMO-${String(index).padStart(2, '0')}`);
      click('#saveCapture'); await close();
      await until(() => items().length === index, 'manual entry persisted');
    }
    await importQr(base64);
    return proof();
  }
  async function view(screen) {
    if (screen === 'scanner') await nav('scanner');
    else {
      await nav('lists');
      if (screen === 'files') { click('#inventoryFiles'); await until(() => document.getElementById('inventoryFileDialog')?.open, 'files dialog'); }
      else {
        if (![...document.querySelectorAll('#historyBody .history-open')].some(visible)) click('.list-card-open');
        await until(() => [...document.querySelectorAll('#historyBody .history-open')].some(visible), 'inventory rows');
        if (screen === 'equipment') {
          const button = [...document.querySelectorAll('#historyBody .history-open')].find(element => visible(element) && element.textContent.includes('DEMO-'));
          if (!button) throw new Error('Fictional equipment missing');
          button.click(); click('#inventoryEdit');
          await until(() => document.getElementById('inventoryEditor')?.open, 'equipment editor');
        }
      }
    }
    document.activeElement?.blur();
    window.scrollTo(0, 0);
    for (const element of document.querySelectorAll('dialog[open] .sheet-inner')) element.scrollTop = 0;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await pause(250);
    if (document.documentElement.scrollWidth > innerWidth + 1) throw new Error('Native page overflows horizontally');
    return proof();
  }
  function proof() {
    return { ...nativeProof, language: document.documentElement.lang, screen: document.documentElement.dataset.screen,
      dialog: document.querySelector('dialog[open]')?.id || null, itemCount: items().length,
      viewport: { width: innerWidth, height: innerHeight, deviceScale: devicePixelRatio }, errors: [...errors],
      fictionalData: true, physicalCameraVerified: false, storePurchaseVerified: false,
      fixtureMethod: 'Seven entries through real forms; repository QR PNG injected into the real image input; native bridge unchanged' };
  }
  const qa = { status: 'idle', result: null, error: null,
    run(action, value) {
      if (qa.status === 'running') throw new Error('Screenshot action already running');
      qa.status = 'running'; qa.result = null; qa.error = null;
      Promise.resolve().then(async () => {
        if (action === 'seed') return seed(value);
        if (action === 'language') { await language(value); return proof(); }
        if (action === 'view') return view(value);
        if (action === 'proof') return proof();
        if (action === 'export') { click('#exportXlsx'); return proof(); }
        throw new Error(`Unknown screenshot action ${action}`);
      }).then(result => { if (errors.length) throw new Error(errors.join('\n')); qa.result = result; qa.status = 'done'; })
        .catch(error => { qa.error = String(error.stack || error); qa.status = 'failed'; });
      return true;
    } };
  window.__scancamNativeScreenshots = qa;
  return true;
})();
