/**
 * Small, browser-independent helpers shared by ScanCam's UI and exports.
 * Scanned contents are data: none of these functions evaluates them.
 */

/**
 * Extract explicitly named inventory fields without assuming a manufacturer.
 * Plain code contents are always kept intact elsewhere. Unknown/ambiguous
 * layouts return null, rather than guessing that any barcode is a serial.
 */
export function parseLabelFields(text) {
  if (typeof text !== 'string' || !text || text.length > 10000) return null;
  // Also recognise this complete serial/reference pair used on some labels.
  // The exact structure is required; this is not a manufacturer lookup.
  const match = /^([A-Z0-9]{10}),([A-Z0-9]{7}#[A-Z0-9]{3})$/u.exec(text);
  if (match && match[0] === text) return { serial: match[1], product: match[2] };

  let entries;
  if (text.trimStart().startsWith('{')) {
    try {
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
      entries = Object.entries(data);
    } catch { return null; }
  } else {
    entries = [];
    for (const part of text.split(/[;,|\r\n]+/u)) {
      if (!part.trim()) continue;
      const field = /^\s*([^:=]{1,40})\s*[:=]\s*(.*?)\s*$/u.exec(part);
      if (!field) return null;
      entries.push([field[1], field[2]]);
    }
  }
  const fields = {};
  for (const [rawKey, value] of entries) {
    const key = rawKey.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s_\-/#.]/gu, '');
    const field = ['sn', 'serial', 'serialnumber', 'numerodeserie', 'nserie'].includes(key) ? 'serial'
      : ['pn', 'product', 'productnumber', 'partnumber', 'referenceproduit', 'reference', 'ref'].includes(key) ? 'product' : null;
    if (!field) continue;
    if (typeof value !== 'string' || !value.trim() || value.length > 160 || /[\p{Cc}\p{Cf}]/u.test(value)) return null;
    if (fields[field] && fields[field] !== value.trim()) return null;
    fields[field] = value.trim();
  }
  return Object.keys(fields).length ? fields : null;
}

/**
 * Return a canonical absolute HTTP(S) URL suitable for an explicit open action.
 * Do not silently repair whitespace, backslashes or hidden control characters.
 */
export function safeHttpUrl(text) {
  if (typeof text !== 'string' || !/^https?:\/\//iu.test(text)) return null;
  if (/[\s\\\p{Cc}\p{Cf}]/u.test(text)) return null;

  const authority = text.slice(text.indexOf('://') + 3).split(/[/?#]/u, 1)[0];
  if (!authority || authority.includes('@')) return null;

  try {
    const url = new URL(text);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (!url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

const FORMAT_LABELS = Object.freeze({
  DataMatrix: 'Data Matrix',
  DataMatrixECC200: 'Data Matrix',
  QRCode: 'QR code',
  QRCodeModel1: 'QR code',
  QRCodeModel2: 'QR code',
  MicroQRCode: 'Micro QR',
  RMQRCode: 'rMQR',
  Aztec: 'Aztec',
  AztecCode: 'Aztec',
  PDF417: 'PDF417',
  MicroPDF417: 'Micro PDF417',
  MaxiCode: 'MaxiCode',
  Code11: 'Code 11',
  Code32: 'Code 32',
  Code39: 'Code 39',
  Code93: 'Code 93',
  Code128: 'Code 128',
  Codabar: 'Codabar',
  EAN8: 'EAN-8',
  EAN13: 'EAN-13',
  UPCA: 'UPC-A',
  UPCE: 'UPC-E',
  ITF: 'ITF',
  ITF14: 'ITF-14',
  DataBar: 'GS1 DataBar',
  DataBarExpanded: 'GS1 DataBar étendu',
  DataBarLimited: 'GS1 DataBar limité',
});

export function formatLabel(format) {
  if (typeof format !== 'string' || !format.trim()) return 'Inconnu';
  const name = format.trim();
  return Object.hasOwn(FORMAT_LABELS, name) ? FORMAT_LABELS[name] : name;
}

// First identifier of each label: « QR code » comes back as QRCode.
const LABEL_FORMATS = new Map();
for (const [format, label] of Object.entries(FORMAT_LABELS)) {
  if (!LABEL_FORMATS.has(label.toLocaleLowerCase('fr'))) LABEL_FORMATS.set(label.toLocaleLowerCase('fr'), format);
}

/** Inverse of formatLabel for imported CSV files; unknown names are kept. */
export function formatFromLabel(label) {
  if (typeof label !== 'string' || !label.trim()) return 'Inconnu';
  const name = label.trim();
  if (Object.hasOwn(FORMAT_LABELS, name)) return name;
  return LABEL_FORMATS.get(name.toLocaleLowerCase('fr')) ?? name;
}

/**
 * Quoting alone does not stop spreadsheet formulas. Prefix risky values with
 * an apostrophe, including formulas hidden behind whitespace/control marks.
 * The original value is otherwise preserved, including quotes and line breaks.
 */
const FORMULA_START = /^[\s\p{Cc}\p{Cf}]*[=+\-@]/u;

export const CSV_ENCODING = 'scancam-csv-v2';

export function csvCell(value) {
  const original = value == null ? '' : String(value);
  const neutralized = FORMULA_START.test(original) || original.startsWith("'")
    ? `'${original}`
    : original;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

/**
 * Inverse of csvCell's protection for imports: « '=1+1 » becomes « =1+1 ».
 * A value that itself began with an apostrophe before a formula sign cannot
 * be told apart from a protected one; it loses that apostrophe.
 */
export function restoreCsvCell(value, { encoding } = {}) {
  const text = value == null ? '' : String(value);
  if (encoding === CSV_ENCODING) {
    return text.startsWith("'") && (text[1] === "'" || FORMULA_START.test(text.slice(1))) ? text.slice(1) : text;
  }
  // Compatibility with old ScanCam exports. Those lacked a marker and cannot
  // distinguish an original apostrophe from a protection prefix. JSON backup
  // and current marked exports preserve the exact value.
  return text.startsWith("'") && FORMULA_START.test(text.slice(1)) ? text.slice(1) : text;
}

/**
 * UTF-8 BOM + semicolon-separated CSV for Excel in French environments.
 * Timestamps remain the supplied ISO strings; no locale/timezone conversion.
 * Options add the list name (first column) and the number of reads (last).
 */
export function toCsv(rows = [], { list = false, count = false, inventory = true } = {}) {
  if (!Array.isArray(rows)) throw new TypeError('Le journal doit être un tableau.');
  const header = [
    ...(list ? ['Liste'] : []), 'Date', 'Format', 'Contenu', 'Numéro de série', 'Référence produit',
    ...(count ? ['Lectures'] : []),
    ...(inventory ? ['Identifiant', 'Première lecture', 'Modification', 'Méthode de capture', 'État', 'Emplacement', 'Type de matériel', 'Note', 'Texte OCR', 'Série extraite', 'Référence extraite'] : []),
    'Encodage ScanCam',
  ].join(';');
  const lines = rows.map((row) => {
    const entry = row && typeof row === 'object' ? { ...row.snapshot, ...row } : {};
    const text = entry.text == null ? '' : String(entry.text);
    const fields = parseLabelFields(text);
    return [
      ...(list ? [entry.list ?? ''] : []), entry.timestamp, formatLabel(entry.format), text,
      entry.serial ?? fields?.serial ?? '', entry.product ?? fields?.product ?? '',
      ...(count ? [Number.isSafeInteger(entry.count) && entry.count > 0 ? entry.count : 1] : []),
      ...(inventory ? [entry.itemId ?? entry.id ?? '', entry.firstAt ?? entry.timestamp, entry.modifiedAt ?? entry.timestamp,
        entry.captureMethod ?? '', entry.state ?? '', entry.location ?? '', entry.equipmentType ?? '', entry.note ?? '',
        entry.ocrText ?? '', entry.extracted?.serial ?? fields?.serial ?? '', entry.extracted?.product ?? fields?.product ?? ''] : []),
      CSV_ENCODING,
    ].map(csvCell).join(';');
  });
  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

/**
 * RFC 4180 reader for imports: optional BOM, delimiter taken from the first
 * line (semicolon, comma or tab), quoted cells with doubled quotes, CRLF, LF
 * or CR line ends. Returns rows of strings; values are not interpreted.
 */
export function parseCsv(source) {
  const content = String(source ?? '').replace(/^\uFEFF/u, '');
  const firstLine = content.slice(0, content.search(/\r|\n|$/u));
  const counts = [';', ',', '\t'].map((delimiter) => firstLine.split(delimiter).length);
  const delimiter = [';', ',', '\t'][counts.indexOf(Math.max(...counts))];
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < content.length; i += 1) {
    const char = content[i];
    if (quoted) {
      if (char === '"' && content[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === delimiter) { row.push(field); field = ''; }
    else if (char === '\r' || char === '\n') {
      row.push(field); rows.push(row); row = []; field = '';
      if (char === '\r' && content[i + 1] === '\n') i += 1;
    } else field += char;
  }
  if (quoted) throw new Error('CSV invalide : guillemet non refermé.');
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
