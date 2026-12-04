import test from 'node:test';
import assert from 'node:assert/strict';
import {
  connectHost, hardwareKeyEvent, HOST_OBJECT, HARDWARE_KEYS, MAX_SHARED_FILES, MAX_SHARED_BYTES,
} from '../src/platform.js';

/** Minimal stand-in for the object injected by androidx.webkit. */
function fakeHost({ listener = 'addEventListener' } = {}) {
  const sent = [];
  let receive = null;
  const port = {
    postMessage(text) { sent.push(JSON.parse(text)); },
  };
  if (listener === 'addEventListener') port.addEventListener = (type, handler) => { if (type === 'message') receive = handler; };
  const win = { [HOST_OBJECT]: port };
  return {
    win, sent,
    deliver(data) { (receive || port.onmessage)({ data }); },
  };
}

test('no host object means plain browser behaviour', () => {
  assert.equal(connectHost({}), null);
  assert.equal(connectHost({ [HOST_OBJECT]: {} }), null);
  assert.equal(connectHost({ [HOST_OBJECT]: { postMessage: 'nope' } }), null);
  assert.equal(connectHost(undefined), null);
});

test('outgoing messages are versioned JSON and payloads cannot override their type', () => {
  const { win, sent } = fakeHost();
  const host = connectHost(win);
  assert.equal(host.platform, 'android');
  assert.ok(Object.isFrozen(host));
  host.hello({ app: 'ScanCam', version: '1.5.0', type: 'copy' });
  host.copy(42);
  host.shareFile({ name: 'a.csv', mime: 'text/csv', text: 'x;y' });
  host.saveFile({ name: 'b.csv', mime: 'text/csv', text: 1 });
  host.openUrl('https://example.org/');
  host.haptic();
  host.haptic('repeat');
  host.openSettings();
  assert.deepEqual(sent, [
    { app: 'ScanCam', version: '1.5.0', type: 'hello', v: 1 },
    { text: '42', type: 'copy', v: 1 },
    { name: 'a.csv', mime: 'text/csv', text: 'x;y', type: 'share-file', v: 1 },
    { name: 'b.csv', mime: 'text/csv', text: '1', type: 'save-file', v: 1 },
    { url: 'https://example.org/', type: 'open-url', v: 1 },
    { type: 'haptic', v: 1 },
    { kind: 'repeat', type: 'haptic', v: 1 },
    { type: 'open-settings', v: 1 },
  ]);
});

test('state is only sent when it changes', () => {
  const { win, sent } = fakeHost();
  const host = connectHost(win);
  const state = { armed: true, camera: true, light: false, colors: { page: '#0d121e' } };
  assert.equal(host.setState(state), true);
  assert.equal(host.setState({ ...state }), false);
  assert.equal(host.setState({ ...state, armed: false }), true);
  assert.deepEqual(sent.map((message) => message.armed), [true, false]);
});

test('a failing bridge reports false instead of throwing', () => {
  const win = { [HOST_OBJECT]: { postMessage() { throw new Error('détaché'); } } };
  const host = connectHost(win);
  assert.equal(host.copy('x'), false);
  assert.equal(host.haptic(), false);
});

test('incoming JSON messages reach listeners; malformed data is ignored', () => {
  for (const listener of ['addEventListener', 'onmessage']) {
    const { win, deliver } = fakeHost({ listener });
    const host = connectHost(win);
    const received = [];
    const stop = host.onMessage((message) => received.push(message));
    host.onMessage(() => { throw new Error('écouteur défaillant'); });
    for (const data of ['{', '[]', 'null', '"key"', '{"type":3}', 42, null, new Uint8Array(2)]) deliver(data);
    deliver(JSON.stringify({ type: 'key', action: 'keydown', key: 'AudioVolumeUp' }));
    deliver(JSON.stringify({ type: 'lifecycle', state: 'hidden' }));
    stop();
    deliver(JSON.stringify({ type: 'lifecycle', state: 'visible' }));
    assert.deepEqual(received.map((message) => message.type), ['key', 'lifecycle'], listener);
  }
});

test('shared images arrive as files, in base64 or as a header followed by bytes', async () => {
  const { win, deliver } = fakeHost();
  const host = connectHost(win);
  const received = [];
  host.onMessage((message) => received.push(message));
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  deliver(JSON.stringify({ type: 'shared-begin', count: 3 }));
  deliver(JSON.stringify({ type: 'shared-file', name: 'a.png', mime: 'image/png', base64: png.toString('base64') }));
  deliver(JSON.stringify({ type: 'shared-file', name: '  ', mime: 'text/html', size: 4 }));
  deliver(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength));
  deliver(new ArrayBuffer(3)); // No header: ignored.
  deliver(JSON.stringify({ type: 'shared-file', name: 'bad.png', mime: 'image/png', base64: '%%%' }));
  deliver(JSON.stringify({ type: 'shared-end', skipped: 2 }));
  assert.equal(received.length, 1);
  const [{ type, files, rejected }] = received;
  assert.equal(type, 'shared-files');
  assert.equal(rejected, 3);
  assert.deepEqual(files.map((file) => [file.name, file.type, file.size]), [['a.png', 'image/png', 4], ['Image partagée', '', 4]]);
  assert.deepEqual([...new Uint8Array(await files[0].arrayBuffer())], [...png]);
});

test('shared images are bounded in count and size and need an open batch', () => {
  const { win, deliver } = fakeHost();
  const host = connectHost(win);
  const received = [];
  host.onMessage((message) => received.push(message));
  deliver(JSON.stringify({ type: 'shared-file', name: 'orphan.png', base64: 'AA==' }));
  deliver(JSON.stringify({ type: 'shared-end' }));
  assert.equal(received.length, 0);
  deliver(JSON.stringify({ type: 'shared-begin' }));
  for (let index = 0; index < MAX_SHARED_FILES + 5; index += 1) {
    deliver(JSON.stringify({ type: 'shared-file', name: `${index}.png`, mime: 'image/png', base64: 'AA==' }));
  }
  deliver(JSON.stringify({ type: 'shared-file', name: 'big.png', mime: 'image/png' }));
  deliver(new ArrayBuffer(MAX_SHARED_BYTES + 1));
  deliver(JSON.stringify({ type: 'shared-end' }));
  assert.equal(received[0].files.length, MAX_SHARED_FILES);
});

test('hardware key events only represent the forwarded Android buttons', () => {
  class FakeKeyboardEvent {
    constructor(type, init) { Object.assign(this, { type, ...init }); }
  }
  const win = { KeyboardEvent: FakeKeyboardEvent };
  for (const key of HARDWARE_KEYS) {
    const down = hardwareKeyEvent(win, { action: 'keydown', key, repeat: true });
    assert.deepEqual({ ...down }, { type: 'keydown', key, code: key, repeat: true, bubbles: true, cancelable: true });
    assert.equal(hardwareKeyEvent(win, { action: 'keyup', key, repeat: true }).repeat, false);
  }
  for (const message of [{ action: 'keydown', key: 'Enter' }, { action: 'keydown', key: 'a' },
    { action: 'keypress', key: 'AudioVolumeUp' }, { key: 'AudioVolumeUp' }, null]) {
    assert.equal(hardwareKeyEvent(win, message), null);
  }
  assert.equal(hardwareKeyEvent({}, { action: 'keydown', key: 'Camera' }), null);
  assert.equal(hardwareKeyEvent(win, { action: 'keydown', key: 'Camera', repeat: 'yes' }).repeat, false);
});

test('the iOS app names itself; any other value is the Android app', () => {
  const sent = [];
  const port = { platform: 'ios', postMessage(text) { sent.push(JSON.parse(text)); }, addEventListener() {} };
  assert.equal(connectHost({ [HOST_OBJECT]: port }).platform, 'ios');
  assert.equal(connectHost({ [HOST_OBJECT]: { ...port, platform: 'autre' } }).platform, 'android');
  assert.equal(connectHost({ [HOST_OBJECT]: { postMessage() {} } }).platform, 'android');
});

test('v2 requests correlate responses, reject stale IDs and preserve Windows identity', async () => {
  const fake = fakeHost();
  fake.win.ScanCamHost.protocolVersion = 2;
  fake.win.ScanCamHost.platform = 'windows';
  const host = connectHost(fake.win);
  assert.equal(host.platform, 'windows');
  const pending = host.request('capabilities', { action: 'purchase', id: 'spoof', type: 'copy' });
  const sent = fake.sent.at(-1);
  assert.equal(sent.action, 'capabilities');
  assert.equal(sent.type, 'request');
  assert.notEqual(sent.id, 'spoof');
  fake.deliver(JSON.stringify({ v: 2, type: 'response', id: 'stale', status: 'ok', owned: true }));
  fake.deliver(JSON.stringify({ v: 2, type: 'response', id: sent.id, status: 'ok', edition: 'store' }));
  assert.equal((await pending).edition, 'store');
  host.dispose();
});

test('cancelled and timed-out native work is rejected without accepting late rights', async () => {
  const fake = fakeHost();
  fake.win.ScanCamHost.protocolVersion = 2;
  const host = connectHost(fake.win);
  const abort = new AbortController();
  const pending = host.request('ocr', {}, { signal: abort.signal });
  abort.abort();
  assert.equal((await pending).status, 'cancelled');
  assert.equal(fake.sent.at(-1).type, 'cancel');
  assert.equal((await host.request('ocr', {}, { timeoutMs: 50 })).error, 'timeout');
  const received = [];
  host.onMessage((m) => received.push(m));
  fake.deliver(JSON.stringify({ v: 1, type: 'entitlement', owned: true }));
  fake.deliver(JSON.stringify({ v: 9, type: 'entitlement', owned: true }));
  assert.equal(received.length, 0);
  host.dispose();
});
