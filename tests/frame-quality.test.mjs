import test from 'node:test';
import assert from 'node:assert/strict';
import { ADVICE_LIMITS, centreSample, createAdvisor, measureFrame, pictureChange, usableGrid } from '../src/frame-quality.js';

/** RGBA image from a luma function. */
function image(width, height, luma) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = luma(x, y);
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  return { data, width, height };
}

/** Box blur of a luma function, radius r. */
function blurred(luma, r) {
  return (x, y) => {
    let sum = 0;
    let n = 0;
    for (let dy = -r; dy <= r; dy += 1) for (let dx = -r; dx <= r; dx += 1) { sum += luma(x + dx, y + dy); n += 1; }
    return Math.round(sum / n);
  };
}

// A code-like pattern: modules of 12 pixels, dark and light.
const modules = (x, y) => (((Math.floor(x / 12) * 7 + Math.floor(y / 12) * 3) % 5) < 2 ? 30 : 220);
// Deterministic sensor noise.
const noise = (x, y) => ((x * 73856093) ^ (y * 19349663)) % 17 - 8;

test('a sharp code measures sharp, slightly soft stays sharp, out of focus measures blurred', () => {
  const sharp = measureFrame(image(200, 200, modules));
  const soft = measureFrame(image(200, 200, blurred(modules, 1)));
  const defocused = measureFrame(image(200, 200, blurred(modules, 8)));
  assert.ok(sharp.texture > ADVICE_LIMITS.texture, `texture ${sharp.texture}`);
  assert.ok(sharp.sharpness > ADVICE_LIMITS.sharpRatio, `sharp ${sharp.sharpness}`);
  assert.ok(soft.sharpness > ADVICE_LIMITS.sharpRatio, `soft ${soft.sharpness}`);
  assert.ok(defocused.texture > ADVICE_LIMITS.texture, `defocused texture ${defocused.texture}`);
  assert.ok(defocused.sharpness < ADVICE_LIMITS.blurRatio, `defocused ${defocused.sharpness}`);
});

test('a plain surface is not judged, a dark noisy picture is not called blurred', () => {
  const plain = measureFrame(image(120, 120, (x, y) => 128 + Math.round(noise(x, y) / 4)));
  assert.ok(plain.texture < ADVICE_LIMITS.texture, `plain texture ${plain.texture}`);
  const dark = measureFrame(image(120, 120, (x, y) => Math.max(0, Math.round(modules(x, y) / 8) + noise(x, y))));
  assert.ok(dark.luma < ADVICE_LIMITS.darkLuma, `dark luma ${dark.luma}`);
  assert.ok(dark.sharpness > ADVICE_LIMITS.blurRatio, `dark sharpness ${dark.sharpness}`);
});

test('mean luma follows the picture; empty or short data measures nothing', () => {
  assert.equal(Math.round(measureFrame(image(20, 20, () => 200)).luma), 200);
  assert.deepEqual(measureFrame({ data: new Uint8ClampedArray(8), width: 20, height: 20 }), { luma: 0, texture: 0, sharpness: 0, grid: null });
  assert.deepEqual(measureFrame({ data: null, width: 0, height: 0 }), { luma: 0, texture: 0, sharpness: 0, grid: null });
});

test('the grid holds the mean luma of 4 × 4 cells, row by row', () => {
  assert.deepEqual(measureFrame(image(20, 20, () => 77)).grid, Array(16).fill(77));
  // Odd sizes still split into whole cells: left half dark, right half light, bottom quarter brighter.
  const grid = measureFrame(image(22, 18, (x, y) => (x < 11 ? 40 : 200) + (y >= 14 ? 20 : 0))).grid;
  assert.deepEqual(grid.map(Math.round), [40, 40, 200, 200, 40, 40, 200, 200, 40, 40, 200, 200, 60, 60, 220, 220]);
});

test('a change of picture is told from noise, a shake or the exposure catching up', () => {
  // A smooth scene with a code-like patch: the hardest case, little contrast to move.
  const scene = (x, y) => 60 + 0.4 * x + 0.2 * y + (Math.hypot(x - 160, y - 160) < 90 ? (modules(x, y) - 125) * 0.3 : 0);
  const grid = (luma) => measureFrame(image(320, 320, luma)).grid;
  const still = grid(scene);
  assert.equal(pictureChange(still, still), 0);
  assert.ok(pictureChange(still, grid((x, y) => scene(x + 3, y + 2))) < ADVICE_LIMITS.moved / 4, 'a shake of a few pixels');
  assert.ok(pictureChange(still, grid((x, y) => scene(x, y) * 0.6)) < 0.001, 'the exposure alone');
  assert.ok(pictureChange(still, grid((x, y) => scene(x + 70, y + 35))) >= ADVICE_LIMITS.moved, 'aimed a fifth of the view away');
  assert.ok(pictureChange(still, grid((x, y) => modules(y, x))) > 0.1, 'something else in view');
  // In the dark: sensor noise stays far below, too black to tell gives null.
  const dim = (dx, dy) => grid((x, y) => Math.max(0, Math.round(scene(x, y) / 4) + noise(x + dx, y + dy)));
  assert.ok(pictureChange(dim(0, 0), dim(1, 3)) < ADVICE_LIMITS.moved / 4, 'noise in the dark');
  assert.equal(pictureChange(grid(() => 3), grid(() => 5)), null);
  assert.equal(pictureChange(null, still), null);
  assert.equal(pictureChange(still, still.slice(0, 4)), null);
});

test('advice starts only after lasting, and ends past a margin', () => {
  const advisor = createAdvisor();
  const dark = { luma: 20, texture: 20, sharpness: 0.3 };
  assert.deepEqual(advisor.update(dark, 0), { dark: false, blurry: false });
  assert.deepEqual(advisor.update(dark, 1000), { dark: false, blurry: false });
  assert.deepEqual(advisor.update(dark, 1300), { dark: true, blurry: false });
  // Between the two thresholds the state holds: no flicker.
  assert.equal(advisor.update({ luma: 60, texture: 20, sharpness: 0.3 }, 1500).dark, true);
  assert.equal(advisor.update({ luma: 90, texture: 20, sharpness: 0.3 }, 1600).dark, false);
  // A bright frame in the middle restarts the wait.
  assert.equal(advisor.update(dark, 2000).dark, false);
  assert.equal(advisor.update({ luma: 100, texture: 20, sharpness: 0.3 }, 2500).dark, false);
  assert.equal(advisor.update(dark, 3000).dark, false);

  const blur = { luma: 120, texture: 30, sharpness: 0.05 };
  const fresh = createAdvisor();
  assert.equal(fresh.update(blur, 0).blurry, false);
  assert.equal(fresh.update(blur, 2400).blurry, false);
  assert.equal(fresh.update(blur, 2600).blurry, true);
  assert.equal(fresh.update({ ...blur, sharpness: 0.12 }, 2700).blurry, true);
  assert.equal(fresh.update({ ...blur, sharpness: 0.2 }, 2800).blurry, false);
  // Nothing in view: no blur advice, however low the ratio.
  assert.equal(fresh.update({ luma: 120, texture: 2, sharpness: 0.01 }, 2400).blurry, false);
  assert.equal(fresh.update({ luma: 120, texture: 2, sharpness: 0.01 }, 9000).blurry, false);
  fresh.update(blur, 10000);
  assert.equal(fresh.update(blur, 12600).blurry, true);
  fresh.reset();
  assert.deepEqual(fresh.update(blur, 12700), { dark: false, blurry: false });
});

test('the sample is a centred square of the visible part, at most 320 pixels', () => {
  assert.deepEqual(centreSample({ x: 0, y: 0, width: 1920, height: 1080 }), { x: 800, y: 380, width: 320, height: 320 });
  assert.deepEqual(centreSample({ x: 480, y: 270, width: 960, height: 540 }), { x: 852, y: 432, width: 216, height: 216 });
  assert.deepEqual(centreSample({ x: 0, y: 0, width: 30, height: 20 }), { x: 7, y: 2, width: 16, height: 16 });
});

test('a grid is usable for comparison only when light enough', () => {
  assert.equal(usableGrid(null), false);
  assert.equal(usableGrid([]), false);
  assert.equal(usableGrid(new Array(16).fill(3)), false, 'nearly black');
  assert.equal(usableGrid(new Array(16).fill(ADVICE_LIMITS.movedFloor)), true);
  assert.equal(usableGrid(new Array(16).fill(30)), true);
});
