/** Local, dependency-free exchange files and complete, validated backups. */
import { formatLabel, parseLabelFields } from './core.js';
import { SCHEMA_VERSION, LIMITS, newId, uniqueListName, validateStore, validateJournal, validIso } from './lists.js';
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const BACKUP_MIME = 'application/json';
export const FILE_LIMITS = Object.freeze({ xlsxBytes: 20 * 1024 * 1024, backupBytes: 32 * 1024 * 1024, cellCharacters: 32767, cellLineFeeds: 253 });
const encoder = new TextEncoder();
const copy = (value) => JSON.parse(JSON.stringify(value));
const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value);
const BACKUP_FORMAT = 'scancam-backup';

function xml(value) {
  const text = String(value ?? '');
  if (text.length > FILE_LIMITS.cellCharacters || (text.match(/\n/gu) || []).length > FILE_LIMITS.cellLineFeeds) throw new Error('Une cellule dépasse les limites Excel (32 767 caractères ou 253 sauts de ligne). Utilise la sauvegarde JSON complète.');
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(text) || /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(text)) throw new Error('Un contenu utilise des caractères incompatibles avec Excel. La sauvegarde JSON conserve sa valeur exacte.');
  return text.replace(/_x([0-9A-Fa-f]{4})_/gu, '_x005F_x$1_').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll('\r', '&#13;');
}
const CRC_TABLE = new Uint32Array(256).map((_, index) => { let value = index; for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1; return value >>> 0; });
function crc32(bytes) { let crc = 0xffffffff; for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ 0xffffffff) >>> 0; }
/** Standard ZIP with stored entries; OOXML never requires compression. */
function zip(entries) {
  const files = entries.map(([name, text]) => { const nameBytes = encoder.encode(name), bytes = encoder.encode(text); return { nameBytes, bytes, crc: crc32(bytes), offset: 0 }; });
  const total = files.reduce((sum, file) => sum + 30 + file.nameBytes.length + file.bytes.length + 46 + file.nameBytes.length, 22);
  if (total > FILE_LIMITS.xlsxBytes) throw new Error('Le classeur dépasse 20 Mo. Exporte une liste ou une sélection plus petite ; la sauvegarde JSON conserve l’ensemble.');
  const output = new Uint8Array(total), view = new DataView(output.buffer);
  let offset = 0;
  for (const file of files) {
    file.offset = offset;
    view.setUint32(offset, 0x04034b50, true); view.setUint16(offset + 4, 20, true); view.setUint16(offset + 6, 0x0800, true);
    view.setUint16(offset + 12, 0x21, true); view.setUint32(offset + 14, file.crc, true); view.setUint32(offset + 18, file.bytes.length, true); view.setUint32(offset + 22, file.bytes.length, true); view.setUint16(offset + 26, file.nameBytes.length, true);
    output.set(file.nameBytes, offset + 30); output.set(file.bytes, offset + 30 + file.nameBytes.length); offset += 30 + file.nameBytes.length + file.bytes.length;
  }
  const central = offset;
  for (const file of files) {
    view.setUint32(offset, 0x02014b50, true); view.setUint16(offset + 4, 20, true); view.setUint16(offset + 6, 20, true); view.setUint16(offset + 8, 0x0800, true); view.setUint16(offset + 14, 0x21, true);
    view.setUint32(offset + 16, file.crc, true); view.setUint32(offset + 20, file.bytes.length, true); view.setUint32(offset + 24, file.bytes.length, true); view.setUint16(offset + 28, file.nameBytes.length, true); view.setUint32(offset + 42, file.offset, true);
    output.set(file.nameBytes, offset + 46); offset += 46 + file.nameBytes.length;
  }
  view.setUint32(offset, 0x06054b50, true); view.setUint16(offset + 8, files.length, true); view.setUint16(offset + 10, files.length, true); view.setUint32(offset + 12, offset - central, true); view.setUint32(offset + 16, central, true);
  return output;
}
function columnName(index) { let name = ''; for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + (n - 1) % 26) + name; return name; }
function rowValues(row, { list, count }) {
  const entry = isObject(row) ? { ...row.snapshot, ...row } : {}, parsed = parseLabelFields(entry.text) || {};
  return [...(list ? [entry.list || ''] : []), entry.itemId ?? entry.id ?? '', entry.timestamp ?? '', formatLabel(entry.format), entry.text ?? '',
    entry.serial ?? parsed.serial ?? '', entry.product ?? parsed.product ?? '', ...(count ? [Number.isSafeInteger(entry.count) && entry.count > 0 ? entry.count : 1] : []),
    entry.firstAt ?? entry.timestamp ?? '', entry.modifiedAt ?? entry.timestamp ?? '', entry.captureMethod || '', entry.state || '', entry.location || '', entry.equipmentType || '', entry.note || '', entry.ocrText || '', entry.extracted?.serial ?? parsed.serial ?? '', entry.extracted?.product ?? parsed.product ?? ''];
}
export function toXlsx(rows = [], { list = true, count = true } = {}) {
  if (!Array.isArray(rows) || rows.length > 1048575) throw new Error('Nombre de lignes incompatible avec Excel.');
  const headers = [...(list ? ['Liste'] : []), 'Identifiant', 'Date', 'Format', 'Contenu', 'Numéro de série', 'Référence produit', ...(count ? ['Lectures'] : []), 'Première lecture', 'Modification', 'Méthode de capture', 'État', 'Emplacement', 'Type de matériel', 'Note', 'Texte OCR', 'Série extraite', 'Référence extraite'];
  const table = [headers, ...rows.map((row) => rowValues(row, { list, count }))];
  let estimated = 0;
  const strings = [], stringIndexes = new Map();
  function stringIndex(value) {
    const text = String(value ?? '');
    if (!stringIndexes.has(text)) { stringIndexes.set(text, strings.length); strings.push(xml(text)); }
    return stringIndexes.get(text);
  }
  const sheetRows = table.map((values, rowIndex) => {
    const cells = values.map((value, colIndex) => {
      const address = `${columnName(colIndex)}${rowIndex + 1}`;
      if (typeof value === 'number') return `<c r="${address}" t="n"><v>${value}</v></c>`;
      return `<c r="${address}" s="${rowIndex === 0 ? 1 : 2}" t="s"><v>${stringIndex(value)}</v></c>`;
    }).join('');
    estimated += cells.length;
    if (estimated > FILE_LIMITS.xlsxBytes) throw new Error('Le classeur dépasse 20 Mo. Réduis la sélection ou utilise la sauvegarde JSON.');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rels = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const officeRel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>'],
    ['_rels/.rels', `<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="${officeRel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<workbook xmlns="${ns}" xmlns:r="${officeRel}"><sheets><sheet name="Inventaire" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="${officeRel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${officeRel}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${officeRel}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`],
    ['xl/sharedStrings.xml', `<sst xmlns="${ns}" uniqueCount="${strings.length}">${strings.map((text) => `<si><t xml:space="preserve">${text}</t></si>`).join('')}</sst>`],
    ['xl/styles.xml', `<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `<worksheet xmlns="${ns}"><dimension ref="A1:${columnName(headers.length - 1)}${table.length}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="${headers.length}" width="22" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:${columnName(headers.length - 1)}${table.length}"/></worksheet>`],
  ]);
}
function cleanPreferences(value) {
  if (value === undefined) return {};
  if (!isObject(value)) throw new Error('Préférences de sauvegarde invalides.');
  const serialized = JSON.stringify(value);
  if (serialized.length > 65536) throw new Error('Préférences de sauvegarde trop volumineuses.');
  return JSON.parse(serialized);
}
export function createBackup({ store, journal, preferences = {} }, now = new Date().toISOString()) {
  if (!validIso(now)) throw new Error('Date de sauvegarde invalide.');
  const payload = { format: BACKUP_FORMAT, version: 1, schemaVersion: SCHEMA_VERSION, createdAt: now, store: validateStore(store, now), journal: validateJournal(journal), preferences: cleanPreferences(preferences) };
  const text = JSON.stringify(payload, null, 2);
  if (encoder.encode(text).byteLength > FILE_LIMITS.backupBytes) throw new Error('La sauvegarde dépasse 32 Mo. Aucune donnée n’a été modifiée.');
  return text;
}
export function parseBackup(text, now = new Date().toISOString()) {
  if (typeof text !== 'string' || encoder.encode(text).byteLength > FILE_LIMITS.backupBytes) throw new Error('Sauvegarde trop volumineuse (32 Mo maximum).');
  let raw; try { raw = JSON.parse(text.replace(/^\uFEFF/u, '')); } catch { throw new Error('Fichier JSON illisible.'); }
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT || raw.version !== 1 || raw.schemaVersion !== SCHEMA_VERSION || !validIso(raw.createdAt)) throw new Error('Format ou version de sauvegarde non pris en charge.');
  return { store: validateStore(raw.store, now), journal: validateJournal(raw.journal), preferences: cleanPreferences(raw.preferences), createdAt: raw.createdAt };
}
function restoreInputs(current, backup, now) {
  return { current: { store: validateStore(current.store, now), journal: validateJournal(current.journal) }, backup: { store: validateStore(backup.store, now), journal: validateJournal(backup.journal), preferences: cleanPreferences(backup.preferences) } };
}
export function previewRestore(current, backup, { mode = 'replace', now = new Date().toISOString() } = {}) {
  if (!['replace', 'merge'].includes(mode)) throw new Error('Mode de restauration invalide.');
  const checked = restoreInputs(current, backup, now);
  const incomingCodes = checked.backup.store.lists.reduce((n, list) => n + list.items.length, 0);
  const existingCodes = checked.current.store.lists.reduce((n, list) => n + list.items.length, 0);
  return { valid: true, mode, incomingLists: checked.backup.store.lists.length, incomingCodes, incomingJournal: checked.backup.journal.length,
    replacedLists: mode === 'replace' ? checked.current.store.lists.length : 0, replacedCodes: mode === 'replace' ? existingCodes : 0,
    resultingLists: checked.backup.store.lists.length + (mode === 'merge' ? checked.current.store.lists.length : 0), resultingCodes: incomingCodes + (mode === 'merge' ? existingCodes : 0),
    exceedsTechnicalLimits: checked.backup.store.lists.length + (mode === 'merge' ? checked.current.store.lists.length : 0) > LIMITS.lists || checked.backup.store.lists.some((list) => list.items.length > LIMITS.items) };
}
/** Caller previews/confirms, then atomically commits this returned state. No quotas destroy recovery data. */
export function restoreBackup(current, backup, { mode = 'replace', now = new Date().toISOString(), idFactory = newId } = {}) {
  previewRestore(current, backup, { mode, now });
  const checked = restoreInputs(current, backup, now);
  if (mode === 'replace') return copy(checked.backup);
  let store = copy(checked.current.store);
  const lists = new Map(), itemIds = new Map();
  const usedListIds = new Set(store.lists.map((list) => list.id)), usedItemIds = new Set(store.lists.flatMap((list) => list.items.map((item) => item.id)));
  function fresh(prefix, used) { const id = idFactory(prefix); if (used.has(id)) throw new Error('Identifiant de restauration dupliqué.'); used.add(id); return id; }
  for (const source of checked.backup.store.lists) {
    const id = usedListIds.has(source.id) ? fresh('l', usedListIds) : source.id; usedListIds.add(id); lists.set(source.id, id);
    const list = copy(source); list.id = id; list.name = uniqueListName(store, source.name);
    for (const item of list.items) { const oldId = item.id; if (usedItemIds.has(item.id)) item.id = fresh('i', usedItemIds); else usedItemIds.add(item.id); itemIds.set(`${source.id}:${oldId}`, item.id); }
    store = { ...store, lists: [...store.lists, list] };
  }
  const usedJournalIds = new Set(checked.current.journal.map((entry) => entry.id));
  const incoming = checked.backup.journal.map((source) => {
    const entry = copy(source); if (usedJournalIds.has(entry.id)) entry.id = fresh('j', usedJournalIds); else usedJournalIds.add(entry.id);
    entry.listId = lists.get(source.listId) ?? source.listId;
    if (entry.itemId) { entry.itemId = itemIds.get(`${source.listId}:${source.itemId}`) ?? source.itemId; if (entry.snapshot) entry.snapshot.id = entry.itemId; }
    return entry;
  });
  return { store, journal: [...copy(checked.current.journal), ...incoming].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)), preferences: cleanPreferences(current.preferences) };
}
