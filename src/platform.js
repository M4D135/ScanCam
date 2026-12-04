/**
 * Bridge to a native host: the ScanCam Android or iOS app.
 *
 * In a browser no host object exists, connectHost() returns null and ScanCam
 * keeps its web behaviour unchanged. The Android app injects `ScanCamHost`
 * with androidx.webkit's WebMessageListener, restricted to the app's own
 * origin; the iOS app injects an object with the same interface over a
 * WKScriptMessageHandler, and names itself with `platform: 'ios'`. Every
 * message is a JSON string; shared image bytes may arrive as ArrayBuffer
 * messages announced by a JSON header.
 */
export const HOST_OBJECT = 'ScanCamHost';
export const PROTOCOL_VERSION = 1;
export const REQUEST_VERSION = 2;
export const MAX_NATIVE_FILE_BYTES = 16 * 1024 * 1024;
const REQUEST_ACTIONS = new Set(['capabilities', 'ocr', 'save-file', 'share-file', 'purchase', 'restore', 'entitlement']);
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,64}$/;
const RESPONSE_STATES = new Set(['ok', 'cancelled', 'unavailable', 'failed']);

/** Base64 only transports bytes; text is explicitly UTF-8 encoded by the caller. */
export function bytesToBase64(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > MAX_NATIVE_FILE_BYTES) throw new Error('Fichier trop volumineux pour le pont natif (16 Mo).');
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  return btoa(binary);
}
/** Keys the app forwards from Android buttons that a web page never receives. */
export const HARDWARE_KEYS = Object.freeze(['AudioVolumeUp', 'AudioVolumeDown', 'Camera']);
export const MAX_SHARED_FILES = 50;
export const MAX_SHARED_BYTES = 30 * 1024 * 1024;

function decodeBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function sharedFile(header, bytes) {
  if (!header || !bytes || bytes.byteLength > MAX_SHARED_BYTES) return null;
  const name = typeof header.name === 'string' && header.name.trim() ? header.name.trim().slice(0, 200) : 'Image partagée';
  const type = typeof header.mime === 'string' && /^image\/[\w.+-]+$/i.test(header.mime) ? header.mime : '';
  return new File([bytes], name, { type });
}

/**
 * Connect to the injected host object, or return null in a browser.
 * @param {object} win Global object holding the injected host (window).
 */
export function connectHost(win = globalThis) {
  const port = win?.[HOST_OBJECT];
  if (!port || typeof port.postMessage !== 'function') return null;
  const listeners = new Set();
  let lastState = '';
  let shared = null;
  const pending = new Map();
  let sequence = 0;
  const supportsRequests = Number(port.protocolVersion) >= REQUEST_VERSION;

  function postV2(message) {
    try { port.postMessage(JSON.stringify({ ...message, v: REQUEST_VERSION })); return true; }
    catch { return false; }
  }

  function request(action, payload = {}, { signal, timeoutMs = 30000 } = {}) {
    if (!supportsRequests || !REQUEST_ACTIONS.has(action)) return Promise.resolve({ status: 'unavailable', error: 'unsupported' });
    if (signal?.aborted) return Promise.resolve({ status: 'cancelled' });
    if (pending.size >= 8) return Promise.resolve({ status: 'failed', error: 'busy' });
    const id = `sc-${Date.now().toString(36)}-${(++sequence).toString(36)}`;
    return new Promise((resolve) => {
      let timer;
      const finish = (response) => {
        if (!pending.delete(id)) return;
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        resolve(response);
      };
      const abort = () => { postV2({ type: 'cancel', id }); finish({ status: 'cancelled', id }); };
      pending.set(id, finish);
      signal?.addEventListener('abort', abort, { once: true });
      timer = setTimeout(() => {
        postV2({ type: 'cancel', id });
        finish({ status: 'failed', id, error: 'timeout' });
      }, Math.max(50, Math.min(120000, Number(timeoutMs) || 30000)));
      if (!postV2({ ...payload, type: 'request', id, action })) finish({ status: 'failed', id, error: 'disconnected' });
    });
  }

  function post(type, payload = {}) {
    try {
      port.postMessage(JSON.stringify({ ...payload, v: PROTOCOL_VERSION, type }));
      return true;
    } catch {
      return false;
    }
  }

  function emit(message) {
    for (const listener of listeners) {
      try { listener(message); } catch { /* One faulty listener must not stop the others. */ }
    }
  }

  function addShared(header, bytes) {
    if (!shared || shared.files.length >= MAX_SHARED_FILES) return;
    const file = sharedFile(header, bytes);
    if (file) shared.files.push(file);
    else shared.rejected += 1;
  }

  function receive(event) {
    const data = event?.data;
    if (data instanceof ArrayBuffer) {
      // Binary content belongs to the header announced just before it.
      if (shared?.header) addShared(shared.header, new Uint8Array(data));
      if (shared) shared.header = null;
      return;
    }
    if (typeof data !== 'string' || data.length > 64 * 1024 * 1024) return;
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (!message || typeof message !== 'object' || Array.isArray(message) || typeof message.type !== 'string') return;
    if (message.v !== undefined && message.v !== 1 && message.v !== 2) return;
    if (message.type === 'response') {
      if (message.v !== 2 || !REQUEST_ID.test(message.id || '') || !RESPONSE_STATES.has(message.status)) return;
      pending.get(message.id)?.(message);
      return;
    }
    // Rights are accepted only from the v2 native channel, never a v1 event or
    // a page preference. Late responses with a forgotten request ID are ignored.
    if (message.type === 'entitlement' && (message.v !== 2 || !supportsRequests)) return;
    if (message.type === 'shared-begin') {
      shared = { files: [], rejected: 0, header: null };
    } else if (message.type === 'shared-file') {
      if (!shared) return;
      if (typeof message.base64 === 'string') {
        let bytes = null;
        try { bytes = decodeBase64(message.base64); } catch { /* Counted as rejected below. */ }
        addShared(message, bytes);
        shared.header = null;
      } else {
        shared.header = message;
      }
    } else if (message.type === 'shared-end') {
      if (!shared) return;
      const { files } = shared;
      const rejected = shared.rejected + (Number.isSafeInteger(message.skipped) && message.skipped > 0 ? message.skipped : 0);
      shared = null;
      emit({ type: 'shared-files', files, rejected });
    } else {
      emit(message);
    }
  }

  if (typeof port.addEventListener === 'function') port.addEventListener('message', receive);
  else port.onmessage = receive;

  return Object.freeze({
    platform: ['ios', 'windows'].includes(port.platform) ? port.platform : 'android',
    supportsRequests,
    request,
    dispose() {
      for (const [id, finish] of pending) {
        postV2({ type: 'cancel', id });
        finish({ id, status: 'cancelled' });
      }
      listeners.clear();
      shared = null;
    },
    onMessage(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hello(info = {}) { return post('hello', info); },
    copy(text) { return post('copy', { text: String(text) }); },
    shareFile({ name, mime, text }) { return post('share-file', { name: String(name), mime: String(mime), text: String(text) }); },
    /** Android's « Enregistrer sous » ; the app answers with a `save-result` message. */
    saveFile({ name, mime, text }) { return post('save-file', { name: String(name), mime: String(mime), text: String(text) }); },
    openUrl(url) { return post('open-url', { url: String(url) }); },
    /** kind: « new », « repeat » or « miss »; an app that does not know it gives one short vibration. */
    haptic(kind) { return post('haptic', kind ? { kind: String(kind) } : undefined); },
    openSettings() { return post('open-settings'); },
    /** Send the scanner state only when it changes. */
    setState(next) {
      const json = JSON.stringify(next);
      if (json === lastState) return false;
      lastState = json;
      return post('state', next);
    },
  });
}

/**
 * Build the keyboard event that represents an Android button inside the page.
 * Only the forwarded hardware keys are accepted, so a host message can never
 * synthesize text input, navigation keys or modifier combinations.
 */
export function hardwareKeyEvent(win, message) {
  const { action, key } = message || {};
  if (!HARDWARE_KEYS.includes(key) || !['keydown', 'keyup'].includes(action)) return null;
  const KeyboardEventClass = win?.KeyboardEvent;
  if (typeof KeyboardEventClass !== 'function') return null;
  return new KeyboardEventClass(action, {
    key, code: key, repeat: action === 'keydown' && message.repeat === true,
    bubbles: true, cancelable: true,
  });
}
