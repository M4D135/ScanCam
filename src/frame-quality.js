/**
 * Brightness and sharpness of the centre of a camera frame: enough to offer
 * the lamp when the picture stays dark, or advice when it stays blurred, and
 * to tell that the picture moved. Pure functions, tested without a camera.
 */

/** Thresholds on a 0–255 luma scale; times in milliseconds. */
export const ADVICE_LIMITS = Object.freeze({
  // Auto exposure brings an ordinary room to 90–140: below this, the camera is out of light.
  darkLuma: 48,
  brightLuma: 72,
  // Energy of differences 2 pixels apart over 8 pixels apart: about 0.25 for a sharp
  // edge, still above 0.11 when slightly soft, 1/16 once defocus spreads it over 8 pixels.
  blurRatio: 0.095,
  sharpRatio: 0.13,
  // Below this RMS difference the centre holds no edges (a wall, a sheet): nothing to judge.
  texture: 12,
  darkMs: 1200,
  blurMs: 2500,
  // Mean gap between the cells of two 4 × 4 grids, each divided by its own mean:
  // under 0.01 for noise or a shake of a few pixels, 0.045 for a smooth scene
  // shifted by a fifth of the sample, far more when aiming at something else.
  moved: 0.04,
  // Below this mean luma the grid is noise: nothing can be said about movement.
  movedFloor: 8,
});

/** Side of the grid of mean lumas used to compare two pictures. */
const GRID = 4;

/**
 * Mean luma, texture (RMS of differences 8 pixels apart), sharpness (energy
 * of differences 2 pixels apart over that of differences 8 pixels apart) and
 * a 4 × 4 grid of mean lumas (row by row) to compare with another picture.
 * Defocus spreads every edge: short differences shrink first. A slight
 * softness (lens, magnified crop) barely moves this ratio; sensor noise raises
 * it, so a dark noisy picture never reads as blurred.
 */
export function measureFrame({ data, width, height }) {
  const pixels = width * height;
  if (!(width > 8 && height > 8) || !data || data.length < pixels * 4) return { luma: 0, texture: 0, sharpness: 0, grid: null };
  const gray = new Uint8Array(pixels);
  const sums = new Float64Array(GRID * GRID);
  const counts = new Uint32Array(GRID * GRID);
  const column = new Uint8Array(width);
  for (let x = 0; x < width; x += 1) column[x] = Math.floor((x * GRID) / width);
  let sum = 0;
  for (let y = 0, p = 0, i = 0; y < height; y += 1) {
    const row = Math.floor((y * GRID) / height) * GRID;
    for (let x = 0; x < width; x += 1, p += 1, i += 4) {
      const luma = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      const cell = row + column[x];
      gray[p] = luma;
      sum += luma;
      sums[cell] += luma;
      counts[cell] += 1;
    }
  }
  const grid = Array.from(sums, (total, cell) => total / counts[cell]);
  const near = 2;
  const far = 8;
  let fine = 0;
  let coarse = 0;
  let count = 0;
  for (let y = 0; y < height - far; y += 1) {
    const row = y * width;
    for (let x = 0; x < width - far; x += 1) {
      const p = row + x;
      const value = gray[p];
      const hNear = gray[p + near] - value;
      const vNear = gray[p + near * width] - value;
      const hFar = gray[p + far] - value;
      const vFar = gray[p + far * width] - value;
      fine += hNear * hNear + vNear * vNear;
      coarse += hFar * hFar + vFar * vFar;
      count += 2;
    }
  }
  return {
    luma: sum / pixels,
    texture: count ? Math.sqrt(coarse / count) : 0,
    sharpness: coarse > 0 ? fine / coarse : 0,
    grid,
  };
}

function gridMean(grid) {
  return grid.reduce((total, value) => total + value, 0) / grid.length;
}

/** Is this grid of measureFrame light enough to be compared with another? */
export function usableGrid(grid, floor = ADVICE_LIMITS.movedFloor) {
  return Boolean(grid?.length) && gridMean(grid) >= floor;
}

/**
 * How much the picture changed between two grids of measureFrame: the mean
 * gap between their cells, each grid divided by its own mean, so that the
 * exposure catching up alone does not count. Null when either picture is too
 * dark to tell.
 */
export function pictureChange(before, after, floor = ADVICE_LIMITS.movedFloor) {
  if (!usableGrid(before, floor) || !usableGrid(after, floor) || before.length !== after.length) return null;
  const a = gridMean(before);
  const b = gridMean(after);
  let gap = 0;
  for (let i = 0; i < before.length; i += 1) gap += Math.abs(before[i] / a - after[i] / b);
  return gap / before.length;
}

/**
 * Turns measurements into advice that does not flicker: a state starts only
 * after lasting a while and ends past a margin (hysteresis).
 */
export function createAdvisor(options = {}) {
  const limits = { ...ADVICE_LIMITS, ...options };
  let darkSince = null;
  let blurSince = null;
  let dark = false;
  let blurry = false;
  return {
    update({ luma, texture, sharpness }, now) {
      if (dark) {
        if (luma > limits.brightLuma) { dark = false; darkSince = null; }
      } else if (luma < limits.darkLuma) {
        darkSince ??= now;
        if (now - darkSince >= limits.darkMs) dark = true;
      } else darkSince = null;
      const textured = texture >= limits.texture;
      if (blurry) {
        if (!textured || sharpness > limits.sharpRatio) { blurry = false; blurSince = null; }
      } else if (textured && sharpness < limits.blurRatio) {
        blurSince ??= now;
        if (now - blurSince >= limits.blurMs) blurry = true;
      } else blurSince = null;
      return { dark, blurry };
    },
    reset() {
      darkSince = null;
      blurSince = null;
      dark = false;
      blurry = false;
    },
  };
}

/** Square at the centre of the visible part of the frame, at full resolution (blur is a matter of pixels). */
export function centreSample(source, limit = 320) {
  const side = Math.max(16, Math.min(limit, Math.round(Math.min(source.width, source.height) * 0.4)));
  const width = Math.min(side, source.width);
  const height = Math.min(side, source.height);
  return {
    x: Math.round(source.x + (source.width - width) / 2),
    y: Math.round(source.y + (source.height - height) / 2),
    width, height,
  };
}
