import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecoderClient } from '../src/decoder-client.js';

/**
 * In-memory stand-in for a worker or in-page decoder. `reply` decides how the
 * fake service answers each message; posted messages are recorded.
 */
function fakeStarter(kind, reply, log = []) {
  return () => {
    let listener = () => {};
    let failure = () => {};
    const connection = {
      kind,
      started: true,
      closed: false,
      released: false,
      posted: [],
      post(message, transfer = []) {
        connection.posted.push({ message, transfer });
        log.push(`${kind}:${message.type}`);
        queueMicrotask(() => reply(message, (data) => listener({ data }), (error) => failure(error)));
      },
      listen(handler) { listener = handler; },
      onFailure(handler) { failure = handler; },
      loaded() { connection.released = true; },
      close() { connection.closed = true; },
    };
    fakeStarter.last = connection;
    return connection;
  };
}

const ready = (bitmaps = false) => (message, send) => {
  if (message.type === 'init') send({ type: 'ready', bitmaps });
  if (message.type === 'decode') send({ type: 'result', id: message.id, results: [{ text: `lu ${message.id}` }] });
};

const pixels = () => ({ data: new Uint8ClampedArray(16), width: 2, height: 2 });

test('the worker is used first and reports bitmap support', async () => {
  const log = [];
  const client = createDecoderClient({ source: 'x', starters: [fakeStarter('worker', ready(true), log), fakeStarter('page', ready(true), log)] });
  assert.equal(client.mode, null);
  assert.equal(await client.init(), 'worker');
  assert.equal(await client.init(), 'worker');
  assert.equal(client.mode, 'worker');
  assert.equal(client.supportsBitmaps, true);
  assert.deepEqual(log, ['worker:init']);
  assert.equal(fakeStarter.last.released, true);
});

test('the page takes over when the worker cannot start, answers an error or stays silent', async () => {
  const cases = [
    () => { throw new DOMException('refusé', 'SecurityError'); },
    fakeStarter('worker', (message, send) => { if (message.type === 'init') send({ type: 'init-error', message: 'wasm' }); }),
    fakeStarter('worker', (message, send, fail) => { if (message.type === 'init') fail(new Error('script')); }),
    fakeStarter('worker', () => {}),
  ];
  for (const worker of cases) {
    const client = createDecoderClient({ source: 'x', timeoutMs: 20, starters: [worker, fakeStarter('page', ready(true))] });
    assert.equal(await client.init(), 'page');
    // Bitmaps are only worth it in a worker.
    assert.equal(client.supportsBitmaps, false);
    assert.deepEqual(await client.decode(pixels()), [{ text: 'lu 1' }]);
  }
});

test('a decoder that never starts reports one clear error, and a later call retries', async () => {
  let attempts = 0;
  const failing = () => { attempts += 1; throw new Error('non'); };
  const client = createDecoderClient({ source: 'x', starters: [failing, failing] });
  await assert.rejects(client.init(), /moteur de lecture intégré/);
  await assert.rejects(client.init(), /moteur de lecture intégré/);
  assert.equal(attempts, 4);
});

test('pixels and bitmaps are transferred, never copied', async () => {
  const starter = fakeStarter('worker', ready(true));
  const client = createDecoderClient({ source: 'x', starters: [starter] });
  const image = pixels();
  await client.decode(image, { mode: 'QRCode', budgetMs: 350 });
  const sent = fakeStarter.last.posted.at(-1);
  assert.equal(sent.message.type, 'decode');
  assert.deepEqual(sent.message.options, { mode: 'QRCode', budgetMs: 350 });
  assert.deepEqual(sent.transfer, [image.data.buffer]);
  assert.equal(sent.message.image.data, image.data);

  const bitmap = { width: 4, height: 4, close() {} };
  await client.decode({ bitmap, width: 2, height: 2 });
  const bitmapMessage = fakeStarter.last.posted.at(-1);
  assert.deepEqual(bitmapMessage.transfer, [bitmap]);
  assert.deepEqual(bitmapMessage.message.image, { bitmap, width: 2, height: 2 });
});

test('abort reaches the decoder and settles once it has stopped', async () => {
  let stop;
  const starter = fakeStarter('worker', (message, send) => {
    if (message.type === 'init') send({ type: 'ready' });
    if (message.type === 'decode') stop = () => send({ type: 'error', id: message.id, name: 'AbortError', message: 'stop' });
    if (message.type === 'abort') stop();
  });
  const client = createDecoderClient({ source: 'x', starters: [starter] });
  await client.init();
  const controller = new AbortController();
  const reading = client.decode(pixels(), { signal: controller.signal });
  await new Promise((resolve) => setTimeout(resolve, 0));
  controller.abort();
  await assert.rejects(reading, (error) => error instanceof DOMException && error.name === 'AbortError');
  assert.deepEqual(fakeStarter.last.posted.map(({ message }) => message.type), ['init', 'decode', 'abort']);

  // Already aborted: nothing is sent and the bitmap is released.
  let closed = false;
  const stopped = new AbortController();
  stopped.abort();
  await assert.rejects(client.decode({ bitmap: { close() { closed = true; } }, width: 1, height: 1 }, { signal: stopped.signal }), { name: 'AbortError' });
  assert.equal(closed, true);
  assert.equal(fakeStarter.last.posted.length, 3);
});

test('decoder errors keep their message; a stopped worker fails its reads and restarts', async () => {
  let starts = 0;
  let crash;
  const starter = () => {
    starts += 1;
    return fakeStarter('worker', (message, send, fail) => {
      if (message.type === 'init') send({ type: 'ready' });
      if (message.type === 'decode' && message.id === 1) send({ type: 'error', id: 1, name: 'TypeError', message: 'pixels RGBA' });
      if (message.type === 'decode' && message.id === 2) crash = () => fail(new Error('arrêt'));
      if (message.type === 'decode' && message.id === 3) send({ type: 'result', id: 3, results: 'pas un tableau' });
    })();
  };
  const client = createDecoderClient({ source: 'x', starters: [starter] });
  await assert.rejects(client.decode(pixels()), (error) => error.name === 'TypeError' && /pixels RGBA/.test(error.message));
  const pending = client.decode(pixels());
  await new Promise((resolve) => setTimeout(resolve, 0));
  crash();
  await assert.rejects(pending, /arrêt/);
  assert.equal(client.mode, null);
  assert.deepEqual(await client.decode(pixels()), []);
  assert.equal(starts, 2);
});
