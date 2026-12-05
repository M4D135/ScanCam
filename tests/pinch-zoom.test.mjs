import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIGITAL_ZOOM_MAX, digitalCrop, digitalLevel, cameraZoomValue, zoomBase, zoomLabel, watchPinch,
} from '../src/pinch-zoom.js';

test('without enlargement the whole frame is analysed', () => {
  assert.deepEqual(digitalCrop(1920, 1080, 390, 520, 1), { x: 0, y: 0, width: 1920, height: 1080 });
  assert.deepEqual(digitalCrop(1920, 1080, 0, 0, 3), { x: 0, y: 0, width: 1920, height: 1080 });
  assert.deepEqual(digitalCrop(0, 0, 390, 520, 2), { x: 0, y: 0, width: 0, height: 0 });
});

test('the analysed part is the centred part still visible on screen', () => {
  // A portrait frame filling the preview height: ×2 keeps half of each side.
  assert.deepEqual(digitalCrop(1080, 1920, 540, 960, 2), { x: 270, y: 480, width: 540, height: 960 });
  // A narrow frame in a wide preview (black bands): the width stays whole
  // until the enlarged picture is wider than the preview.
  const banded = digitalCrop(1080, 1920, 858, 838, 1.5);
  assert.equal(banded.width, 1080);
  assert.ok(banded.height < 1920 && banded.y > 0);
  const deeper = digitalCrop(1080, 1920, 858, 838, 3);
  assert.ok(deeper.width < 1080 && deeper.x > 0);
  for (const crop of [banded, deeper]) {
    assert.ok(crop.x + crop.width <= 1080 && crop.y + crop.height <= 1920);
  }
});

test('the on-screen enlargement stays between ×1 and its maximum', () => {
  assert.equal(digitalLevel(0.4), 1);
  assert.equal(digitalLevel(1.015), 1);
  assert.equal(digitalLevel(2.5), 2.5);
  assert.equal(digitalLevel(40), DIGITAL_ZOOM_MAX);
  assert.equal(digitalLevel(Number.NaN), 1);
});

test('a camera zoom request respects the advertised range and step', () => {
  const control = { min: 1, max: 8, step: 0.1 };
  assert.equal(cameraZoomValue(control, 0.2), 1);
  assert.equal(cameraZoomValue(control, 2.04), 2);
  assert.equal(cameraZoomValue(control, 3.16), 3.2);
  assert.equal(cameraZoomValue(control, 12), 8);
  assert.equal(cameraZoomValue({ min: 100, max: 400, step: 'any' }, 233.3), 233.3);
  assert.equal(cameraZoomValue(control, Number.NaN), 1);
});

test('the zoom label is relative to the widest view, in French', () => {
  assert.equal(zoomLabel(2), '×2,0');
  assert.equal(zoomLabel(250, 100), '×2,5');
  assert.equal(zoomLabel(Number.NaN), '×1,0');
});

class FakeSurface extends EventTarget {}
const pointer = (type, pointerId, clientX, clientY = 0, pointerType = 'touch') => {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, { pointerId, clientX, clientY, pointerType });
  return event;
};
const wheel = (deltaY, ctrlKey = true) => {
  const event = new Event('wheel', { cancelable: true });
  Object.assign(event, { deltaY, ctrlKey });
  return event;
};

test('two fingers spreading report the ratio to their starting distance', () => {
  const surface = new FakeSurface();
  const calls = [];
  const stop = watchPinch(surface, {
    start: () => { calls.push('start'); }, change: (ratio) => calls.push(ratio), end: () => calls.push('end'),
  });
  surface.dispatchEvent(pointer('pointerdown', 1, 100));
  surface.dispatchEvent(pointer('pointermove', 1, 90));
  assert.deepEqual(calls, [], 'one finger is not a pinch');
  surface.dispatchEvent(pointer('pointerdown', 2, 190));
  const move = pointer('pointermove', 2, 290);
  surface.dispatchEvent(move);
  assert.ok(move.defaultPrevented, 'the page does not scroll or zoom meanwhile');
  surface.dispatchEvent(pointer('pointerup', 2, 290));
  surface.dispatchEvent(pointer('lostpointercapture', 2, 290));
  surface.dispatchEvent(pointer('pointerup', 1, 90));
  assert.deepEqual(calls, ['start', 2, 'end']);
  stop();
});

test('a refused start ignores the gesture, and a mouse never starts one', () => {
  const surface = new FakeSurface();
  const calls = [];
  watchPinch(surface, { start: () => false, change: (ratio) => calls.push(ratio), end: () => calls.push('end') });
  surface.dispatchEvent(pointer('pointerdown', 1, 0));
  surface.dispatchEvent(pointer('pointerdown', 2, 100));
  surface.dispatchEvent(pointer('pointermove', 2, 200));
  surface.dispatchEvent(pointer('pointerup', 2, 200));
  const mouse = new FakeSurface();
  watchPinch(mouse, { start: () => calls.push('start'), change: () => calls.push('change') });
  mouse.dispatchEvent(pointer('pointerdown', 1, 0, 0, 'mouse'));
  mouse.dispatchEvent(pointer('pointerdown', 2, 100, 0, 'mouse'));
  assert.deepEqual(calls, []);
});

test('a trackpad pinch (ctrl + wheel) zooms; a plain wheel is left alone', async () => {
  const surface = new FakeSurface();
  const calls = [];
  watchPinch(surface, {
    start: () => { calls.push('start'); }, change: (ratio) => calls.push(Math.round(ratio * 1000) / 1000),
    end: () => calls.push('end'), wheelIdleMs: 10,
  });
  const plain = wheel(-100, false);
  surface.dispatchEvent(plain);
  assert.equal(plain.defaultPrevented, false);
  const first = wheel(-100);
  surface.dispatchEvent(first);
  surface.dispatchEvent(wheel(-100));
  assert.ok(first.defaultPrevented, 'the page itself is not zoomed');
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.deepEqual(calls, ['start', 1.649, 2.718, 'end']);
});

test('×1 is the main lens, even when the camera can widen to ×0,5', () => {
  // iPhone triple camera as WebKit reports it: ultra wide at 0.5, main lens at 1.
  assert.equal(zoomBase({ min: 0.5, max: 10, value: 1 }), 1);
  assert.equal(zoomBase({ min: 1, max: 8 }), 1);
  // A camera whose range starts above 1 keeps its own start as ×1.
  assert.equal(zoomBase({ min: 2, max: 8 }), 2);
  // A range entirely below 1 has no main lens to refer to.
  assert.equal(zoomBase({ min: 0.5, max: 0.9 }), 0.5);
  assert.equal(zoomBase({}), 1);
  assert.equal(zoomBase(null), 1);
  assert.equal(zoomLabel(1 / zoomBase({ min: 0.5, max: 10 })), '×1,0');
});
