/**
 * Real Release WPF/WebView2 smoke test. Run on Windows after both build.ps1 editions.
 * No browser is launched by Playwright, no native service is replaced, and no test
 * code is compiled into ScanCam. Only the child process receives WebView2 overrides.
 */
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { spawn, execFile, execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DRIVER = join(ROOT, 'windows/integration/native-ui.ps1');
const ORIGIN = 'https://app.scancam.invalid';
const APP_URL = `${ORIGIN}/ScanCam.html`;
const WORKSPACE_KEY = 'scancam.workspace.v2';
const execFileAsync = promisify(execFile);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
function isAppUrl(value) {
  try { const url = new URL(value); url.hash = ''; return url.href === APP_URL; } catch { return false; }
}
const packageJson = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
const OUTPUT = join(ROOT, 'windows/output/integration');
const editions = process.argv.slice(2);
if (editions.some((edition) => !['free', 'store'].includes(edition))) throw new Error('Usage: node windows/integration/smoke.mjs [free] [store]');
if (!editions.length) editions.push('free', 'store');
if (new Set(editions).size !== editions.length) throw new Error('Each edition may be tested only once per invocation.');
await mkdir(OUTPUT, { recursive: true });
let commit = 'unknown';
try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { /* Source archives lack Git metadata. */ }

async function native(mode, values = {}, timeout = 45000) {
  const args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', DRIVER, '-Mode', mode];
  for (const [name, value] of Object.entries(values)) args.push(`-${name}`, String(value));
  const result = await execFileAsync('powershell.exe', args, { windowsHide: true, timeout, maxBuffer: 1024 * 1024, encoding: 'utf8' });
  return JSON.parse(result.stdout.replace(/^\uFEFF/u, '').trim());
}
async function unusedPort() {
  const socket = createServer();
  await new Promise((done, reject) => { socket.once('error', reject); socket.listen(0, '127.0.0.1', done); });
  const port = socket.address().port;
  await new Promise((done) => socket.close(done));
  return port;
}
async function waitUntil(check, description, timeout = 30000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { const result = await check(); if (result) return result; } catch (error) { last = error; }
    await delay(100);
  }
  throw new Error(`${description} (${timeout} ms)${last ? `: ${last.message}` : ''}`);
}
async function request(page, action) {
  const id = `smoke-${randomUUID()}`;
  const result = await page.evaluate(({ id, action }) => new Promise((resolve, reject) => {
    const host = window.ScanCamHost;
    const timer = setTimeout(() => { host.removeEventListener('message', receive); reject(new Error(`Native ${action} timed out`)); }, 20000);
    function receive(event) {
      let value; try { value = JSON.parse(event.data); } catch { return; }
      if (value?.type !== 'response' || value.id !== id) return;
      clearTimeout(timer); host.removeEventListener('message', receive); resolve(value);
    }
    host.addEventListener('message', receive);
    host.postMessage(JSON.stringify({ v: 2, type: 'request', id, action }));
  }), { id, action });
  assert.equal(result.v, 2); assert.equal(result.type, 'response'); assert.equal(result.id, id); assert.equal(result.status, 'ok');
  return result;
}
async function workspace(page) {
  // Read only: all inventory and preference changes in this test go through UI.
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), WORKSPACE_KEY);
}
async function closeDialog(page) {
  if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]') && !history.state?.scancamDialog);
}
async function nav(page, screen) {
  await closeDialog(page);
  await page.locator(`[data-nav="${screen}"]:visible`).first().click();
  await page.waitForFunction((wanted) => document.documentElement.dataset.screen === wanted, screen);
}
async function collect(page, record) {
  await nav(page, 'scanner');
  await page.locator('#inventoryCapture').click();
  await page.locator('#inventoryText[open]').waitFor();
  for (const field of ['text', 'serial', 'product']) await page.locator(`#captureForm-${field}`).fill(record[field]);
  await page.locator('#saveCapture').click();
  await page.waitForFunction(() => !document.querySelector('dialog[open]') && !history.state?.scancamDialog);
}
function verifyRecord(saved, record, count) {
  assert.equal(saved.format, 'scancam-workspace'); assert.equal(saved.version, 2);
  assert.equal(saved.store.lists.length, 1); assert.equal(saved.store.lists[0].items.length, 1);
  const item = saved.store.lists[0].items[0];
  assert.equal(item.text, record.text); assert.equal(item.serial, record.serial); assert.equal(item.product, record.product);
  assert.equal(item.count, count); assert.equal(saved.journal.length, count);
}

const results = [];
for (const edition of editions) {
  const runId = randomUUID();
  const output = join(OUTPUT, edition);
  await mkdir(output, { recursive: true });
  const publish = join(ROOT, `windows/output/${packageJson.version}/win-x64/${edition}/publish`);
  const executable = join(publish, 'ScanCam.exe');
  const summary = {
    format: 'scancam-windows-native-smoke/v1', startedAt: new Date().toISOString(), commit, edition,
    appVersion: packageJson.version, runId, status: 'running', cases: [], launches: [], screenshots: [], nativeDialogs: [], files: [], pageErrors: [],
    plannedScope: 'Actual Release WPF executable and installed WebView2; real native bridge and file picker; fictional inventory entered through DOM controls. Successful checks are listed individually in cases.',
    simulatedServices: [],
    notVerified: ['physical camera', 'Windows OCR (portable package has no identity)', 'Store purchase or restore', 'MSIX installation or update', 'physical Windows PC', 'ARM64'],
  };
  let testRoot, child, browser, page, isolated = false, observerKey;
  let appLogs = '';
  const connections = [];
  const helperArgs = () => ({ TargetProcessId: child.pid, ExpectedExecutable: executable, TestRoot: testRoot });
  async function check(name, run) {
    const started = Date.now();
    try { await run(); summary.cases.push({ name, status: 'passed', durationMs: Date.now() - started }); console.log(`PASS Windows ${edition}: ${name}`); }
    catch (error) { summary.cases.push({ name, status: 'failed', durationMs: Date.now() - started, error: error.stack || String(error) }); throw error; }
  }
  async function screenshot(name) {
    assert.ok(isolated, 'Never capture a page until its isolated runtime profile is verified.');
    const path = join(output, `${runId}-${name}.png`);
    await page.screenshot({ path, fullPage: false, animations: 'disabled', timeout: 15000 });
    const dimensions = await page.evaluate(() => ({ viewportWidth: innerWidth, viewportHeight: innerHeight, deviceScaleFactor: devicePixelRatio }));
    summary.screenshots.push({ path: relative(ROOT, path).replaceAll('\\', '/'), source: 'actual WebView2 surface in the WPF app', fictionalData: true, ...dimensions });
    const windowPath = join(output, `${runId}-${name}-window.png`);
    const capture = await native('capture', { ...helperArgs(), Screenshot: windowPath });
    summary.screenshots.push({ ...capture, path: capture.path ? relative(ROOT, capture.path).replaceAll('\\', '/') : undefined, fictionalData: true });
  }
  async function launch() {
    assert.ok(!child || child.exitCode !== null, 'Close the previous test process before relaunching.');
    isolated = false; page = undefined;
    const port = await unusedPort();
    const env = { ...process.env };
    for (const name of Object.keys(env)) if (/^WEBVIEW2_/iu.test(name)) delete env[name];
    env.WEBVIEW2_USER_DATA_FOLDER = join(testRoot, 'profile');
    env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = `--remote-debugging-port=${port} --remote-debugging-address=127.0.0.1`;
    child = spawn(executable, [], { cwd: publish, env, windowsHide: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let launchError;
    child.on('error', (error) => { launchError = error; });
    for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (data) => { if (appLogs.length < 65536) appLogs += data.toString('utf8'); });
    const endpoint = `http://127.0.0.1:${port}`;
    try {
      await waitUntil(async () => {
        if (launchError) throw launchError;
        if (child.exitCode !== null) throw new Error(`ScanCam exited with code ${child.exitCode}`);
        const response = await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(1000) });
        return response.ok;
      }, 'The real WebView2 debugging endpoint did not become ready', 60000);
    } catch (error) {
      if (child.pid && child.exitCode === null) {
        try { summary.startupDiagnostics = await native('diagnose', { ...helperArgs(), DebugPort: port }); }
        catch (diagnosticError) { summary.startupDiagnosticError = diagnosticError.message; }
      }
      throw error;
    }
    const observation = await native('inspect', { ...helperArgs(), DebugPort: port });
    assert.equal(observation.profileIsolated, true);
    assert.ok(observation.listenerAddresses.every((address) => ['127.0.0.1', '::1'].includes(address)));
    assert.match(observation.appFileVersion, new RegExp(`^${packageJson.version.replaceAll('.', '\\.')}([.+]|$)`));
    isolated = true;
    browser = await chromium.connectOverCDP(endpoint, { timeout: 15000 });
    connections.push(browser);
    observation.webViewBrowserVersion = browser.version();
    summary.launches.push(observation);
    observation.windowPlacement = await native('fit', helperArgs());
    page = await waitUntil(() => browser.contexts().flatMap((context) => context.pages()).find((value) => isAppUrl(value.url())), 'The trusted local application document was not loaded', 30000);
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => summary.pageErrors.push(error.message));
    await page.waitForFunction(() => document.getElementById('engineStatus')?.dataset.state === 'success', undefined, { timeout: 30000 });
  }
  async function stopGracefully() {
    await native('close', helperArgs(), 30000);
    await waitUntil(() => child.exitCode !== null, 'The launched application process did not exit', 5000);
    // The WPF close disposes its real WebView2. Do not send Browser.close to its runtime.
    if (browser?.isConnected()) await browser.close();
    isolated = false; page = undefined;
  }
  async function installResponseObserver() {
    // Passive subscription in this disposable CDP session only: no APIs, state,
    // entitlements or native replies are replaced. Nothing persists in the app.
    observerKey = `__scancam_native_smoke_${runId.replaceAll('-', '')}`;
    await page.evaluate((key) => {
      const messages = [];
      window.ScanCamHost.addEventListener('message', (event) => {
        try { const value = JSON.parse(event.data); if (value.type === 'response') { if (messages.length === 100) messages.shift(); messages.push(value); } } catch { /* Ignore non-JSON notifications. */ }
      });
      Object.defineProperty(window, key, { value: messages, configurable: true });
    }, observerKey);
  }
  async function nativeExport(mode) {
    await page.evaluate((key) => { window[key].length = 0; }, observerKey);
    const name = `native-backup-${runId}.json`;
    const destination = join(output, name);
    const screenshotPath = join(output, `${runId}-${mode}-dialog.png`);
    await page.locator('#backupInventory').click();
    let operation;
    try {
      operation = await native(mode, { ...helperArgs(), OutputDirectory: output, Destination: destination, Screenshot: screenshotPath }, 60000);
    } finally {
      const diagnosticPath = screenshotPath.replace(/\.png$/u, '.json');
      try {
        const diagnostic = JSON.parse((await readFile(diagnosticPath, 'utf8')).replace(/^\uFEFF/u, ''));
        summary.nativeDialogs.push({ path: relative(ROOT, diagnosticPath).replaceAll('\\', '/'), ...diagnostic });
        if (diagnostic.screenshot) summary.screenshots.push({ ...diagnostic.screenshot, path: diagnostic.screenshot.path ? relative(ROOT, diagnostic.screenshot.path).replaceAll('\\', '/') : undefined, fictionalData: true });
      } catch (error) { summary.nativeDialogs.push({ action: mode, diagnosticUnavailable: error.message }); }
    }
    assert.equal(operation.nativeDialog, true);
    await page.waitForFunction((key) => window[key].length > 0, observerKey, { timeout: 15000 });
    const replies = await page.evaluate((key) => window[key].splice(0), observerKey);
    assert.equal(replies.length, 1, 'Exactly one correlated native file response is expected.');
    const response = replies[0];
    assert.equal(response.v, 2); assert.equal(response.type, 'response'); assert.match(response.id, /^[A-Za-z0-9._:-]{1,64}$/u);
    assert.equal(response.status, mode === 'save' ? 'ok' : 'cancelled');
    if (mode === 'cancel') return;
    assert.equal(response.name, name);
    const bytes = await readFile(destination);
    const backup = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/u, ''));
    assert.equal(backup.format, 'scancam-backup'); assert.equal(backup.version, 1); assert.equal(backup.schemaVersion, 2);
    const saved = await workspace(page);
    assert.deepEqual(backup.store, saved.store); assert.deepEqual(backup.journal, saved.journal);
    summary.files.push({ path: relative(ROOT, destination).replaceAll('\\', '/'), bytes: bytes.length, sha256: sha256(bytes), nativeResponse: response, source: 'Actual JSON generated by UI, chosen through Windows SaveFileDialog, written by the native host, then reopened independently' });
  }
  try {
    await check('Windows environment and unchanged portable distribution', async () => {
      assert.equal(process.platform, 'win32', 'This integration test requires Windows; it cannot be qualified by a Linux cross-build.');
      summary.environment = await native('preflight', { ExpectedExecutable: executable });
      assert.equal(summary.environment.alreadyRunning, 0, 'Close an existing ScanCam yourself before this test. It will never terminate another user instance.');
      assert.equal(summary.environment.processSecurity.standardUser, true, 'Run windows/integration/run-standard-user.ps1 first. Elevated WebView2 hosts ignore environment overrides, so this test refuses to launch ScanCam with that token.');
      assert.equal(summary.environment.webViewRuntime.available, true, `The real WebView2 Runtime is unavailable (${summary.environment.webViewRuntime.hresult}); Microsoft Edge Stable is not a substitute. Provision the documented runtime prerequisite on this test runner.`);
      const configuration = JSON.parse((await readFile(join(publish, 'store-config.json'), 'utf8')).replace(/^\uFEFF/u, ''));
      assert.equal(configuration.edition, edition);
      for (const name of ['packageIdentityName', 'packagePublisher', 'productStoreId']) assert.ok(!configuration[name], 'This smoke test accepts only unassociated portable editions.');
      const html = await readFile(join(publish, 'Web/ScanCam.html'));
      assert.equal(sha256(html), sha256(await readFile(join(ROOT, 'dist/ScanCam.html'))));
      summary.htmlSha256 = sha256(html); summary.executableSha256 = sha256(await readFile(executable));
      summary.nativeConfiguration = configuration;
      testRoot = await mkdtemp(join(tmpdir(), 'scancam-wpf-smoke-'));
      await writeFile(join(testRoot, '.scancam-native-smoke'), runId);
      await mkdir(join(testRoot, 'profile'));
      const reportProbe = join(output, `${runId}-write-permission.txt`);
      await writeFile(reportProbe, runId, { flag: 'wx' });
      assert.equal(await readFile(reportProbe, 'utf8'), runId);
      await rm(reportProbe);
      summary.writeAccess = { temporaryProfile: true, reports: true, permissionChanges: false };
    });
    await check('Actual WPF launch, isolated runtime profile and loopback-only debugger', launch);
    await check('Secure local origin, app version and genuine immutable native bridge', async () => {
      const facts = await page.evaluate(() => {
        return { url: location.href, secure: isSecureContext, topFrame: window.top === window,
          platform: window.ScanCamHost?.platform, protocolVersion: window.ScanCamHost?.protocolVersion,
          frozen: Object.isFrozen(window.ScanCamHost), version: document.querySelector('.version-tag')?.textContent,
          chromeWebView: typeof window.chrome?.webview?.postMessage, memoryEnabled: document.getElementById('keepHistory')?.checked };
      });
      summary.document = facts;
      assert.equal(isAppUrl(facts.url), true, 'Only the trusted document and its in-app fragment routes are accepted.');
      assert.equal(facts.secure, true); assert.equal(facts.topFrame, true);
      assert.equal(facts.platform, 'windows'); assert.equal(facts.protocolVersion, 2); assert.equal(facts.frozen, true);
      assert.equal(facts.chromeWebView, 'function'); assert.equal(facts.version?.trim(), `VERSION ${packageJson.version}`);
      assert.equal(facts.memoryEnabled, true);
      // The shipped CSP deliberately has connect-src 'none'. Inspect the loaded
      // document resource through CDP, without fetching or serializing the DOM,
      // disabling CSP, intercepting requests, or changing the published document.
      const resourceSession = await page.context().newCDPSession(page);
      try {
        await resourceSession.send('Page.enable');
        const { frameTree } = await resourceSession.send('Page.getResourceTree');
        assert.ok(frameTree?.frame?.id);
        assert.equal(frameTree.frame.parentId, undefined, 'Only the main frame resource may be read.');
        assert.equal(isAppUrl(frameTree.frame.url), true);
        assert.equal(frameTree.childFrames?.length || 0, 0);
        const resource = await resourceSession.send('Page.getResourceContent', { frameId: frameTree.frame.id, url: APP_URL });
        assert.equal(typeof resource.content, 'string'); assert.equal(typeof resource.base64Encoded, 'boolean');
        const bytes = Buffer.from(resource.content, resource.base64Encoded ? 'base64' : 'utf8');
        facts.servedHtmlSha256 = sha256(bytes); facts.servedHtmlBytes = bytes.length;
        facts.htmlEvidence = { method: 'Page.getResourceContent', frameId: frameTree.frame.id, url: APP_URL, base64Encoded: resource.base64Encoded };
        assert.equal(facts.servedHtmlSha256, summary.htmlSha256);
      } finally { await resourceSession.detach(); }
      const caps = await request(page, 'capabilities');
      assert.equal(caps.platform, 'windows'); assert.equal(caps.edition, edition); assert.equal(caps.purchases, false); assert.equal(caps.ocr, false);
      assert.deepEqual(caps.files, ['text/csv', 'application/json', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
      assert.deepEqual(caps.limits, { maxFileBytes: 16 * 1024 * 1024, maxImageBytes: 4 * 1024 * 1024, maxImagePixels: 4000000 });
      summary.capabilities = caps;
      const entitlement = await request(page, 'entitlement');
      assert.equal(entitlement.owned, false); assert.equal(entitlement.source, 'none');
      assert.equal(entitlement.state, edition === 'store' ? 'unavailable' : 'discovery'); assert.ok(!entitlement.price);
      summary.entitlement = entitlement;
      const initial = await workspace(page);
      assert.equal(initial?.store.lists.reduce((count, list) => count + list.items.length, 0) || 0, 0);
      await installResponseObserver();
    });
    const record = { text: `SCANCAM-WINDOWS-FICTIONAL-${edition.toUpperCase()}`, serial: '000012345678901234567890', product: 'O0I1-DEMO' };
    await check('UI collection and reread preserve text identifiers without duplicating a record', async () => {
      await collect(page, record); verifyRecord(await workspace(page), record, 1);
      await collect(page, record); verifyRecord(await workspace(page), record, 2);
      await nav(page, 'lists'); await page.locator('.list-card-open').first().click();
      await page.locator('#historyBody .history-open').first().waitFor();
      assert.equal(await page.locator('#historyBody .history-open').count(), 1);
      await screenshot('inventory');
    });
    await check('Real native SaveFileDialog cancellation preserves the inventory', async () => {
      const before = await workspace(page);
      await nav(page, 'lists'); await page.locator('#inventoryFiles').click(); await page.locator('#inventoryFileDialog[open]').waitFor();
      await nativeExport('cancel');
      assert.deepEqual(await workspace(page), before);
      assert.equal((await readdir(output)).filter((name) => name === `native-backup-${runId}.json`).length, 0);
    });
    await check('UI JSON export writes a real file and acknowledges only a native result', async () => {
      await nativeExport('save');
      await closeDialog(page);
    });
    const beforeRestart = await workspace(page);
    await check('Graceful WPF close and relaunch retain the same inventory and journal', async () => {
      await stopGracefully(); await launch();
      const saved = await workspace(page); verifyRecord(saved, record, 2);
      assert.deepEqual(saved.store, beforeRestart.store); assert.deepEqual(saved.journal, beforeRestart.journal);
      const caps = await request(page, 'capabilities'); assert.equal(caps.edition, edition); assert.equal(caps.purchases, false);
      await nav(page, 'lists'); await page.locator('.list-card-open').first().click();
      await screenshot('after-relaunch');
    });
    await check('No uncaught page error and normal application shutdown', async () => {
      assert.deepEqual(summary.pageErrors, []); await stopGracefully();
    });
    summary.status = 'passed';
  } catch (error) {
    summary.status = 'failed'; summary.error = error.stack || String(error);
    console.error(`FAIL Windows ${edition}: ${error.message}`);
    if (isolated && page && !page.isClosed()) { try { await screenshot('failure'); } catch (captureError) { summary.failureCaptureError = captureError.message; } }
  } finally {
    if (child && child.exitCode === null && child.pid) {
      try { await native('close', helperArgs(), 25000); } catch { /* A failed native dialog can prevent graceful closure. */ }
      if (child.exitCode === null) {
        // Only the PID spawned by this invocation and its descendants. Never kill by name.
        try { await execFileAsync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 10000 }); summary.forcedTestProcessCleanup = true; }
        catch (error) { summary.processCleanupError = error.message; }
      }
    }
    for (const connection of connections) { try { if (connection.isConnected()) await connection.close(); } catch { /* Child process is already gone. */ } }
    if (testRoot) {
      try {
        assert.equal(await readFile(join(testRoot, '.scancam-native-smoke'), 'utf8'), runId);
        await rm(testRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); summary.isolatedProfileRemoved = true;
      } catch (error) { summary.isolatedProfileRemoved = false; summary.profileCleanupError = error.message; }
    }
    if (appLogs) await writeFile(join(output, `${runId}-application.log`), appLogs);
    summary.completedAt = new Date().toISOString();
    await writeFile(join(output, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
    results.push({ edition, status: summary.status, summary: relative(ROOT, join(output, 'summary.json')).replaceAll('\\', '/') });
  }
}
await writeFile(join(OUTPUT, 'summary.json'), `${JSON.stringify({ format: 'scancam-windows-native-smoke-index/v1', commit, results }, null, 2)}\n`);
if (results.some((entry) => entry.status !== 'passed')) process.exitCode = 1;
