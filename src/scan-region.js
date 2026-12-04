// Geometry shared by the page (scan guide) and the decoder (crop). Kept apart
// from detection.js so the page never bundles the decoder itself.
const MAX_INPUT_PIXELS = 20_000_000;
const CENTER_FRACTION = 0.76;

export function validDimensions(width, height) {
  return Number.isSafeInteger(width) && width > 0 && width <= 16384 &&
    Number.isSafeInteger(height) && height > 0 && height <= 16384 &&
    width * height <= MAX_INPUT_PIXELS;
}

/** The exact camera guide/crop; all returned results use full-frame coordinates. */
export function getScanRegion(width, height, region = 'full') {
  if (!validDimensions(width, height)) throw new TypeError('Dimensions d’image invalides.');
  if (!['full', 'center'].includes(region)) throw new TypeError('Zone de lecture inconnue.');
  if (region === 'full') return { x: 0, y: 0, width, height };
  const cropWidth = Math.max(1, Math.round(width * CENTER_FRACTION));
  const cropHeight = Math.max(1, Math.round(height * CENTER_FRACTION));
  return {
    x: Math.floor((width - cropWidth) / 2),
    y: Math.floor((height - cropHeight) / 2),
    width: cropWidth,
    height: cropHeight,
  };
}
