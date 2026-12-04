// Entry of the decoder bundle. scripts/build.mjs embeds it as text in the page,
// which starts it as a dedicated worker. Inside a worker the service listens on
// the worker itself; loaded in the page (fallback), it only registers itself.
import { serveDecoder } from './decode-service.js';

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) serveDecoder(globalThis);
else globalThis.ScanCamDecoderService = serveDecoder;
