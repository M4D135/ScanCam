import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/full';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let temporary;
let port;
const replies = [];
let waiters = [];

function next(predicate) {
  const found = replies.findIndex(predicate);
  if (found >= 0) return Promise.resolve(replies.splice(found, 1)[0]);
  return new Promise((resolve) => waiters.push({ predicate, resolve }));
}

before(async () => {
  temporary = await mkdtemp(join(tmpdir(), 'scancam-decode-service-test-'));
  const bundle = join(temporary, 'decode-worker.mjs');
  // The exact worker entry used by the page, outside a worker scope.
  await build({
    absWorkingDir: root,
    entryPoints: ['src/decode-worker.js'],
    outfile: bundle,
    bundle: true,
    platform: 'browser',
    format: 'esm',
    loader: { '.wasm': 'base64' },
    logLevel: 'silent',
  });
  await prepareZXingModule({
    overrides: { wasmBinary: await readFile(require.resolve('zxing-wasm/full/zxing_full.wasm')) },
    fireImmediately: true,
  });
  await import(pathToFileURL(bundle).href);
  assert.equal(typeof globalThis.ScanCamDecoderService, 'function');
  const channel = new MessageChannel();
  globalThis.ScanCamDecoderService(channel.port2);
  port = channel.port1;
  port.onmessage = ({ data }) => {
    const waiter = waiters.find(({ predicate }) => predicate(data));
    if (waiter) {
      waiters = waiters.filter((entry) => entry !== waiter);
      waiter.resolve(data);
    } else replies.push(data);
  };
});

after(async () => {
  port?.close();
  if (temporary) await rm(temporary, { recursive: true, force: true });
});

async function qr(text) {
  const generated = await writeBarcode(text, { format: 'QRCode' });
  assert.equal(generated.error, '');
  const { symbol } = generated;
  const scale = 4;
  const padding = 8;
  const width = (symbol.width + padding * 2) * scale;
  const height = (symbol.height + padding * 2) * scale;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < symbol.height * scale; y += 1) {
    for (let x = 0; x < symbol.width * scale; x += 1) {
      if (symbol.data[Math.floor(y / scale) * symbol.width + Math.floor(x / scale)] !== 0) continue;
      const target = ((y + padding * scale) * width + x + padding * scale) * 4;
      data[target] = data[target + 1] = data[target + 2] = 0;
    }
  }
  return { data, width, height };
}

test('the worker entry starts the decoder and answers ready', async () => {
  port.postMessage({ type: 'init' });
  const reply = await next((data) => data.type === 'ready' || data.type === 'init-error');
  // Node has no OffscreenCanvas: the page then keeps reading pixels itself.
  assert.deepEqual(reply, { type: 'ready', bitmaps: false });
});

test('a frame sent with its pixels is decoded with the readFrame options', async () => {
  const image = await qr('SERVICE-42');
  port.postMessage({ type: 'decode', id: 7, image, options: { mode: 'QRCode', profile: 'fast', region: 'full', ignored: true } }, [image.data.buffer]);
  assert.equal(image.data.byteLength, 0, 'les pixels sont transférés, pas copiés');
  const reply = await next((data) => data.id === 7);
  assert.equal(reply.type, 'result');
  assert.deepEqual(reply.results.map((result) => [result.text, result.formatLabel]), [['SERVICE-42', 'QR Code']]);
  assert.ok(reply.results[0].position.topLeft.x >= 0);
});

test('format filters and invalid input are answered per request', async () => {
  const image = await qr('FILTRE');
  port.postMessage({ type: 'decode', id: 8, image, options: { mode: 'DataMatrix', profile: 'fast' } });
  assert.deepEqual(await next((data) => data.id === 8), { type: 'result', id: 8, results: [] });
  port.postMessage({ type: 'decode', id: 9, image: { data: new Uint8ClampedArray(4), width: 10, height: 10 } });
  const reply = await next((data) => data.id === 9);
  assert.equal(reply.type, 'error');
  assert.match(reply.message, /pixels RGBA/);
  port.postMessage({ type: 'decode', id: 'x', image });
  port.postMessage(null);
  port.postMessage({ type: 'decode', id: 10, image: await qr('APRÈS') });
  assert.equal((await next((data) => data.id === 10)).results[0].text, 'APRÈS');
});

test('an abort between recovery passes stops the request with AbortError', async () => {
  // A uniform frame finds nothing, so precision runs all its passes.
  const width = 640;
  const height = 480;
  const image = { data: new Uint8ClampedArray(width * height * 4).fill(180), width, height };
  port.postMessage({ type: 'decode', id: 11, image, options: { profile: 'precision', budgetMs: 5000 } });
  port.postMessage({ type: 'abort', id: 11 });
  const reply = await next((data) => data.id === 11);
  assert.equal(reply.type, 'error');
  assert.equal(reply.name, 'AbortError');
});
