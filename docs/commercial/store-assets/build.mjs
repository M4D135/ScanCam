/** Deterministic exports of the existing ScanCam identity; no generative image editing. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(OUT, '../../..');
const sourcePath = 'ios/ScanCam/Assets.xcassets/AppIcon.appiconset/AppIcon.png';
const source = join(ROOT, sourcePath);
const regular = process.env.SCANCAM_ASSET_FONT_REGULAR || '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const bold = process.env.SCANCAM_ASSET_FONT_BOLD || '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const files = [], commands = [];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const original = await readFile(source);
const sourceHash = hash(original);
const version = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version;
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const imageMagick = execFileSync('magick', ['-version'], { encoding: 'utf8' }).split('\n')[0];
const css = await readFile(join(ROOT, 'src/styles.css'), 'utf8');
const background = css.match(/--bg:\s*(#[0-9a-f]{6});/iu)?.[1];
const textColor = css.match(/--text:\s*(#[0-9a-f]{6});/iu)?.[1];
const mutedColor = css.match(/--muted:\s*(#[0-9a-f]{6});/iu)?.[1];
assert.equal(background, '#0d121e', 'Review the banner palette if the application background changes.');
assert.ok(textColor && mutedColor, 'Use the actual application text colors.');
for (const folder of ['apple', 'google-play', 'microsoft/package', 'microsoft/listing']) await mkdir(join(OUT, folder), { recursive: true });

function pngInfo(bytes) {
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(bytes.subarray(12, 16).toString(), 'IHDR');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bitDepth: bytes[24], colorType: bytes[25] };
}
assert.deepEqual(pngInfo(original), { width: 1024, height: 1024, bitDepth: 8, colorType: 2 });
async function record(path, spec) {
  const absolute = join(OUT, path), bytes = await readFile(absolute), png = pngInfo(bytes);
  assert.equal(png.width, spec.width); assert.equal(png.height, spec.height);
  assert.equal(png.bitDepth, 8); assert.equal(png.colorType, spec.alphaChannel ? 6 : 2);
  const [colorSpace, opaque] = execFileSync('magick', ['identify', '-format', '%[colorspace]|%[opaque]', absolute], { encoding: 'utf8' }).trim().split('|');
  assert.equal(colorSpace, 'sRGB'); assert.equal(opaque, 'True');
  if (spec.maxBytes) assert.ok(bytes.length <= spec.maxBytes);
  files.push({ path, ...spec, format: spec.alphaChannel ? 'PNG RGBA, 8 bits per channel (32-bit), all pixels opaque' : 'PNG RGB, 8 bits per channel (24-bit), no alpha channel',
    colorSpace, bytes: bytes.length, sha256: hash(bytes), source: sourcePath, sourceSha256: sourceHash });
}
function run(args) { commands.push(['magick', ...args.map((arg) => arg.replaceAll(ROOT + '/', '<repository>/'))]); execFileSync('magick', args, { stdio: 'pipe' }); }
function pngOutput(path, alphaChannel) {
  return ['-colorspace', 'sRGB', '-depth', '8', '-strip', '-define', 'png:exclude-chunks=date,time', `${alphaChannel ? 'PNG32' : 'PNG24'}:${join(OUT, path)}`];
}
async function resized(path, size, purpose, alphaChannel = true, extra = {}) {
  run([source, '-filter', 'Lanczos', '-resize', `${size}x${size}`, ...pngOutput(path, alphaChannel)]);
  await record(path, { width: size, height: size, alphaChannel, purpose, operation: 'Full image resized with Lanczos; no crop, recolor, mask, added shadow or symbol changes', ...extra });
}

await copyFile(source, join(OUT, 'apple/app-icon-1024.png'));
await record('apple/app-icon-1024.png', { width: 1024, height: 1024, alphaChannel: false, purpose: 'Existing default iOS/App Store icon', operation: 'Byte-for-byte copy; original source is already opaque RGB8 at the required size' });
assert.equal(files[0].sha256, sourceHash);
await resized('google-play/app-icon-512.png', 512, 'Google Play listing icon', true, { maxBytes: 1024 * 1024 });

for (const [locale, headline, subline, alt] of [
  ['fr', 'Scannez. Classez. Exportez.', 'Inventaire local · CSV · Excel', 'ScanCam — scannez, classez et exportez un inventaire local en CSV et Excel.'],
  ['en', 'Scan. Organize. Export.', 'Local inventory · CSV · Excel', 'ScanCam — scan, organize and export a local inventory to CSV and Excel.'],
]) {
  const path = `google-play/feature-graphic-${locale}-1024x500.png`;
  run(['-size', '1024x500', `xc:${background}`,
    '(', source, '-filter', 'Lanczos', '-resize', '192x192', ')', '-geometry', '+736+154', '-composite',
    '-font', bold, '-pointsize', '64', '-fill', textColor, '-gravity', 'NorthWest', '-annotate', '+96+122', 'ScanCam',
    '-font', regular, '-pointsize', '33', '-fill', textColor, '-annotate', '+96+220', headline,
    '-pointsize', '24', '-fill', mutedColor, '-annotate', '+96+280', subline,
    ...pngOutput(path, false)]);
  await record(path, { width: 1024, height: 500, alphaChannel: false, purpose: 'Google Play promotional feature graphic; not an app screenshot', locale, alt,
    operation: 'Plain product wording on the existing dark app background; an unchanged full icon is resized to 192x192 and composited; no invented UI, device, review, price or award' });
}

for (const size of [44, 50, 150]) {
  await resized(`microsoft/package/Logo${size}.png`, size, `Prepared equivalent of Assets/Logo${size}.png referenced by windows/build.ps1`, true,
    { integration: 'Prepared output only; existing Windows build uses its own System.Drawing HighQualityBicubic exporter, so encoded bytes/pixels may differ slightly' });
  for (const scale of [200, 400]) await resized(`microsoft/package/Logo${size}.scale-${scale}.png`, size * scale / 100, 'Additional scale-qualified MSIX logo derived from the same existing icon', true,
    { integration: 'Prepared optional scale variant; not added to the application or its packaging script', scalePercent: scale });
}
await resized('microsoft/listing/app-tile-300.png', 300, 'Microsoft Store 1:1 app tile icon', true);

const manifest = { format: 'scancam-store-assets/v1', checkedOn: '2026-12-04', packageVersion: version, sourceCommit: commit,
  original: { path: sourcePath, sha256: sourceHash, ...pngInfo(original), bytes: original.length },
  generator: { imageMagick, resizeFilter: 'Lanczos', sourceImagesReinterpreted: false, generativeImagesUsed: false,
    fonts: [{ family: 'DejaVu Sans', style: 'Book', path: regular, sha256: hash(await readFile(regular)) }, { family: 'DejaVu Sans', style: 'Bold', path: bold, sha256: hash(await readFile(bold)) }],
    palette: { background, text: textColor, muted: mutedColor, source: 'src/styles.css --bg/--text/--muted (default dark theme)' } },
  files, commands,
  references: [
    'https://developer.apple.com/documentation/xcode/configuring-your-app-icon',
    'https://developer.android.com/distribute/google-play/resources/icon-design-specifications',
    'https://support.google.com/googleplay/android-developer/answer/9866151',
    'https://learn.microsoft.com/en-us/windows/apps/design/iconography/app-icon-construction',
    'https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images',
  ],
  limitations: ['These are prepared visual assets, not a Store submission or approval.', 'No native screenshot was created or modified.', 'No app code, manifest, icon catalog or shared documentation was modified.', 'Windows prepared derivatives have not been integrated into the MSIX packaging workflow.'],
};
await writeFile(join(OUT, 'provenance.json'), JSON.stringify(manifest, null, 2) + '\n');
await writeFile(join(OUT, 'SHA256SUMS.txt'), files.map((item) => `${item.sha256}  ${item.path}`).join('\n') + '\n');
console.log(`Prepared and checked ${files.length} PNG files at ${relative(ROOT, OUT)}.`);
for (const item of files) console.log(`${item.path}: ${item.width}x${item.height}, ${item.alphaChannel ? 'RGBA8' : 'RGB8'}, ${item.bytes} bytes`);
