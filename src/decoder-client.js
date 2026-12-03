/**
 * Page side of the decoder. The analysis (ZXing in WebAssembly plus the
 * recovery passes) runs in a dedicated worker built from the embedded source,
 * so the interface, the preview and the animations stay fluid while frames are
 * analysed. When no worker can start (old browser, restricted local file), the
 * same source runs in the page, as before ScanCam 1.5.1.
 */
const INIT_TIMEOUT_MS = 15000;
const LOAD_ERROR = 'Impossible de charger le moteur de lecture intégré. Ouvrez le fichier complet dans une version récente d’Edge ou Chrome.';

function startWorker(source) {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  let worker;
  try {
    worker = new Worker(url, { name: 'scancam-decoder' });
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  return {
    kind: 'worker',
    post: (message, transfer = []) => worker.postMessage(message, transfer),
    listen: (handler) => { worker.onmessage = handler; },
    onFailure: (handler) => {
      worker.onerror = (event) => {
        event.preventDefault?.();
        handler(new Error(event.message || 'Le moteur de lecture s’est arrêté.'));
      };
      worker.onmessageerror = () => handler(new Error('Réponse illisible du moteur de lecture.'));
    },
    loaded: () => URL.revokeObjectURL(url),
    close: () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    },
  };
}

function startInPage(source) {
  if (typeof globalThis.ScanCamDecoderService !== 'function') {
    const script = document.createElement('script');
    script.textContent = source;
    document.head.append(script);
    script.remove();
  }
  const service = globalThis.ScanCamDecoderService;
  if (typeof service !== 'function') throw new Error('Moteur de lecture introuvable.');
  const channel = new MessageChannel();
  service(channel.port2);
  return {
    kind: 'page',
    post: (message, transfer = []) => channel.port1.postMessage(message, transfer),
    listen: (handler) => { channel.port1.onmessage = handler; },
    onFailure: () => {},
    loaded: () => {},
    close: () => channel.port1.close(),
  };
}

function abortError() {
  return new DOMException('Lecture interrompue.', 'AbortError');
}

/**
 * @param {{ source: string, starters?: Array<(source: string) => object>,
 *   timeoutMs?: number }} options
 * starters are tried in order (worker, then page) until one answers init.
 */
export function createDecoderClient({ source, starters = [startWorker, startInPage], timeoutMs = INIT_TIMEOUT_MS } = {}) {
  let connection = null;
  let initialization = null;
  let nextId = 1;
  const pending = new Map();

  function failAll(error) {
    for (const request of pending.values()) {
      request.cleanup();
      request.reject(error);
    }
    pending.clear();
    try { connection?.close(); } catch { /* Already gone. */ }
    connection = null;
    initialization = null;
  }

  function receive({ data: message }) {
    if (message?.type !== 'result' && message?.type !== 'error') return;
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    request.cleanup();
    if (message.type === 'result') request.resolve(Array.isArray(message.results) ? message.results : []);
    else if (message.name === 'AbortError') request.reject(abortError());
    else request.reject(Object.assign(new Error(message.message), { name: message.name || 'Error' }));
  }

  async function connect(start) {
    const candidate = start(source);
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Le moteur de lecture ne répond pas.')), timeoutMs);
        candidate.onFailure((error) => { clearTimeout(timer); reject(error); });
        candidate.listen(({ data }) => {
          if (data?.type === 'ready') {
            clearTimeout(timer);
            // Only a worker gains from bitmaps: reading pixels there spares the page.
            candidate.bitmaps = candidate.kind === 'worker' && data.bitmaps === true;
            resolve();
          }
          else if (data?.type === 'init-error') { clearTimeout(timer); reject(new Error(data.message)); }
        });
        candidate.post({ type: 'init' });
      });
    } catch (error) {
      try { candidate.close(); } catch { /* Nothing to release. */ }
      throw error;
    }
    candidate.loaded();
    candidate.listen(receive);
    // A worker that stops later fails its pending reads; the next read restarts it.
    candidate.onFailure((error) => { if (connection === candidate) failAll(error); });
    return candidate;
  }

  function init() {
    if (!initialization) {
      initialization = (async () => {
        let lastError;
        for (const start of starters) {
          try {
            connection = await connect(start);
            return connection.kind;
          } catch (error) {
            lastError = error;
          }
        }
        initialization = null;
        throw new Error(LOAD_ERROR, { cause: lastError });
      })();
    }
    return initialization;
  }

  /**
   * Same contract as readFrame(): resolves with its results, or rejects with an
   * AbortError once the decoder has actually stopped after signal.abort().
   * image is RGBA pixels { data, width, height } (ImageData) or, when
   * supportsBitmaps, { bitmap, width, height }. Pixels and bitmaps are
   * transferred, not copied: they are unusable afterwards.
   */
  async function decode(image, { signal, ...options } = {}) {
    try {
      await init();
    } catch (error) {
      image?.bitmap?.close?.();
      throw error;
    }
    if (signal?.aborted) {
      image?.bitmap?.close?.();
      throw abortError();
    }
    const current = connection;
    const id = nextId;
    nextId += 1;
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        try { current.post({ type: 'abort', id }); } catch { /* The failure handler settles it. */ }
      };
      const cleanup = () => signal?.removeEventListener('abort', onAbort);
      pending.set(id, { resolve, reject, cleanup });
      signal?.addEventListener('abort', onAbort, { once: true });
      const bitmap = image?.bitmap;
      const data = bitmap ? undefined : image?.data;
      const transfer = bitmap ? [bitmap] : data?.buffer instanceof ArrayBuffer ? [data.buffer] : [];
      const payload = bitmap ? { bitmap, width: image.width, height: image.height }
        : { data, width: image?.width, height: image?.height };
      try {
        current.post({ type: 'decode', id, image: payload, options }, transfer);
      } catch (error) {
        bitmap?.close?.();
        pending.delete(id);
        cleanup();
        reject(error);
      }
    });
  }

  return Object.freeze({
    init,
    decode,
    /** 'worker', 'page' or null before the first successful start. */
    get mode() { return connection?.kind ?? null; },
    /** True when camera frames can be sent as ImageBitmap (read in the worker). */
    get supportsBitmaps() { return connection?.bitmaps === true; },
  });
}
