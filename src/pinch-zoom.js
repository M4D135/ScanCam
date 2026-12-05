/**
 * Pinch zoom on the camera preview.
 *
 * The camera's own zoom is used when the browser exposes it; otherwise the
 * picture is enlarged on screen and only its visible part is analysed, so a
 * small code gets more of the analysis pixels.
 */

/** Largest on-screen enlargement when the camera has no zoom of its own. */
export const DIGITAL_ZOOM_MAX = 4;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Part of a video frame visible in the preview once enlarged `level` times
 * around its centre (the video is drawn with object-fit: contain).
 */
export function digitalCrop(width, height, viewWidth, viewHeight, level = 1) {
  const full = { x: 0, y: 0, width, height };
  if (!(level > 1) || !(width > 0) || !(height > 0) || !(viewWidth > 0) || !(viewHeight > 0)) return full;
  const scale = Math.min(viewWidth / width, viewHeight / height) * level;
  const cropWidth = clamp(Math.round(viewWidth / scale), 1, width);
  const cropHeight = clamp(Math.round(viewHeight / scale), 1, height);
  return {
    x: Math.floor((width - cropWidth) / 2), y: Math.floor((height - cropHeight) / 2),
    width: cropWidth, height: cropHeight,
  };
}

/** Bounded on-screen enlargement; values within 2 % of ×1 snap back to ×1. */
export function digitalLevel(value) {
  if (!Number.isFinite(value)) return 1;
  const level = clamp(value, 1, DIGITAL_ZOOM_MAX);
  return level < 1.02 ? 1 : level;
}

/** Camera zoom value for a gesture, within the advertised range and step. */
export function cameraZoomValue(control, value) {
  const { min, max } = control;
  if (!Number.isFinite(value)) return min;
  let next = clamp(value, min, max);
  if (Number.isFinite(control.step) && control.step > 0) {
    next = clamp(min + Math.round((next - min) / control.step) * control.step, min, max);
    next = Number(next.toFixed(6));
  }
  return next;
}

/**
 * Camera zoom shown as ×1. A camera made of several lenses can advertise a
 * range that starts below 1 (×0,5 for the ultra wide lens of an iPhone triple
 * camera); its ×1 stays the usual view of the main lens.
 */
export function zoomBase(control) {
  const { min, max } = control || {};
  if (!(min > 0)) return 1;
  return min < 1 && max >= 1 ? 1 : min;
}

/** « ×2,5 » relative to the widest view. */
export function zoomLabel(value, base = 1) {
  const ratio = base > 0 && Number.isFinite(value) ? value / base : 1;
  return `×${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ratio)}`;
}

/**
 * Two-finger pinch (touch or pen) and trackpad pinch (ctrl + wheel) on an
 * element. `start()` returns false to ignore the gesture; `change(ratio)`
 * receives the spread relative to the start; `end()` closes it.
 */
export function watchPinch(element, { start, change, end, wheelIdleMs = 250 }) {
  const pointers = new Map();
  let startDistance = 0;
  let active = false;
  let wheelRatio = 1;
  let wheelTimer = null;

  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const finish = () => {
    if (!active) return;
    active = false;
    end?.();
  };
  const onDown = (event) => {
    if (event.pointerType === 'mouse') return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size !== 2 || active) return;
    const spread = distance();
    if (spread < 8 || start?.() === false) return;
    clearTimeout(wheelTimer);
    if (wheelRatio !== 1) { wheelRatio = 1; finish(); }
    startDistance = spread;
    active = true;
  };
  const onMove = (event) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (active && pointers.size === 2) {
      event.preventDefault?.();
      change?.(distance() / startDistance);
    }
  };
  const onUp = (event) => {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size < 2) finish();
  };
  const onWheel = (event) => {
    // Browsers report a trackpad pinch as a wheel with ctrl held.
    if (!event.ctrlKey || pointers.size) return;
    if (!active) {
      if (start?.() === false) return;
      active = true;
      wheelRatio = 1;
    }
    event.preventDefault();
    wheelRatio = clamp(wheelRatio * Math.exp(-event.deltaY / 200), 1 / 16, 16);
    change?.(wheelRatio);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelRatio = 1; finish(); }, wheelIdleMs);
  };
  // Safari's own pinch gesture would otherwise zoom the whole page.
  const onGesture = (event) => event.preventDefault();

  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointercancel', onUp);
  element.addEventListener('lostpointercapture', onUp);
  element.addEventListener('wheel', onWheel, { passive: false });
  element.addEventListener('gesturestart', onGesture);
  return () => {
    clearTimeout(wheelTimer);
    element.removeEventListener('pointerdown', onDown);
    element.removeEventListener('pointermove', onMove);
    element.removeEventListener('pointerup', onUp);
    element.removeEventListener('pointercancel', onUp);
    element.removeEventListener('lostpointercapture', onUp);
    element.removeEventListener('wheel', onWheel);
    element.removeEventListener('gesturestart', onGesture);
    pointers.clear();
    finish();
  };
}
