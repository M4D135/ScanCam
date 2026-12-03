import { initDecoder } from './decoder.js';
import { readFrame } from './detection.js';
import { validDimensions } from './scan-region.js';

const OPTION_KEYS = ['mode', 'tryHarder', 'profile', 'region', 'budgetMs'];

function describe(error) {
  return { name: typeof error?.name === 'string' ? error.name : 'Error', message: String(error?.message || error) };
}

function supportsBitmaps() {
  try {
    return typeof OffscreenCanvas === 'function' && Boolean(new OffscreenCanvas(1, 1).getContext('2d'));
  } catch {
    return false;
  }
}

let surface = null;

/**
 * A camera frame may arrive as an ImageBitmap: the page then never reads the
 * pixels back itself. It is scaled and read here, on white like an import.
 */
function pixelsOf(image) {
  const bitmap = image?.bitmap;
  if (!bitmap) return image;
  try {
    const { width, height } = image;
    if (!validDimensions(width, height)) throw new TypeError('Dimensions d’image invalides.');
    if (!surface || surface.canvas.width !== width || surface.canvas.height !== height) {
      surface = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    }
    surface.fillStyle = '#fff';
    surface.fillRect(0, 0, width, height);
    surface.drawImage(bitmap, 0, 0, width, height);
    return surface.getImageData(0, 0, width, height);
  } finally {
    bitmap.close?.();
  }
}

/**
 * The decoder behind a message port: the global scope of a dedicated worker,
 * or one end of a MessageChannel when the page has to decode by itself.
 *
 * Messages received: { type: 'init' }, { type: 'decode', id, image, options },
 * { type: 'abort', id }. Messages sent: ready { bitmaps } | init-error, then
 * for each decode exactly one result { id, results } or error { id, name,
 * message }. image is RGBA pixels { data, width, height } or { bitmap, width,
 * height }, the bitmap being drawn at that size.
 * readFrame() yields between its passes, so an abort is seen between them.
 */
export function serveDecoder(port) {
  const running = new Map();
  port.onmessage = async ({ data: message }) => {
    if (!message || typeof message !== 'object') return;
    if (message.type === 'init') {
      try {
        await initDecoder();
        port.postMessage({ type: 'ready', bitmaps: supportsBitmaps() });
      } catch (error) {
        port.postMessage({ type: 'init-error', message: describe(error).message });
      }
    } else if (message.type === 'abort') {
      running.get(message.id)?.abort();
    } else if (message.type === 'decode' && Number.isSafeInteger(message.id)) {
      const controller = new AbortController();
      running.set(message.id, controller);
      const options = Object.fromEntries(OPTION_KEYS.filter((key) => key in (message.options || {}))
        .map((key) => [key, message.options[key]]));
      try {
        const results = await readFrame(pixelsOf(message.image), { ...options, signal: controller.signal });
        port.postMessage({ type: 'result', id: message.id, results });
      } catch (error) {
        port.postMessage({ type: 'error', id: message.id, ...describe(error) });
      } finally {
        running.delete(message.id);
      }
    }
  };
}
