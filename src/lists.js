/** Inventory lists and journal. Pure functions; scanned strings are never evaluated. */
import { historyKey } from './history.js';
import { formatFromLabel, parseCsv, parseLabelFields, restoreCsvCell } from './core.js';

export const SCHEMA_VERSION = 2;
export const LIMITS = Object.freeze({ lists: 100, items: 2000, journal: 1000, name: 60, text: 100000, format: 100, count: 1000000, note: 4000, field: 160 });
export const DEFAULT_LIST_NAME = 'Liste 1';
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/u;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/u;
const FIELDS = ['serial', 'product', 'state', 'location', 'equipmentType', 'note'];
const CONTEXT_FIELDS = ['state', 'location', 'equipmentType', 'note'];
const METHODS = new Set(['camera', 'manual', 'image', 'ocr', 'import', 'legacy']);
const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
export function validIso(value) { return typeof value === 'string' && ISO_PATTERN.test(value) && Number.isFinite(Date.parse(value)) ? value : null; }
export function newId(prefix = 'l') {
  const random = globalThis.crypto?.randomUUID?.().replaceAll('-', '')
    ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  return `${prefix}_${random.slice(0, 16)}`;
}
// Stable migration identity: restarting an interrupted migration gives the same IDs.
function migratedId(listId, format, text) {
  const value = JSON.stringify([listId, format, text]);
  let a = 2166136261, b = 2246822519;
  for (let i = 0; i < value.length; i += 1) { a = Math.imul(a ^ value.charCodeAt(i), 16777619); b = Math.imul(b ^ value.charCodeAt(i), 3266489917); }
  return `i_${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}`;
}
export function cleanListName(value, fallback = '') {
  const name = String(value ?? '').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/\s+/gu, ' ').trim().slice(0, LIMITS.name).trim();
  return name || fallback;
}
function sameName(left, right) { return left.toLocaleLowerCase('fr') === right.toLocaleLowerCase('fr'); }
function fieldValue(key, value) { return typeof value === 'string' && value.length <= (key === 'note' ? LIMITS.note : LIMITS.field) ? value : null; }
function contextValue(raw = {}) {
  if (!object(raw)) return null;
  const context = {};
  for (const key of CONTEXT_FIELDS) {
    if (raw[key] !== undefined && fieldValue(key, raw[key]) === null) return null;
    context[key] = raw[key] ?? '';
  }
  return context;
}
function normalizeItem(raw, listId = '') {
  if (!object(raw)) return null;
  const { text, format } = raw;
  if (typeof text !== 'string' || text.length > LIMITS.text || typeof format !== 'string' || !format.trim() || format.length > LIMITS.format) return null;
  const timestamp = validIso(raw.timestamp);
  if (!timestamp) return null;
  const first = validIso(raw.firstAt);
  const firstAt = first && Date.parse(first) <= Date.parse(timestamp) ? first : timestamp;
  const count = Number.isSafeInteger(raw.count) && raw.count > 0 ? Math.min(raw.count, LIMITS.count) : 1;
  if (raw.extracted !== undefined && !object(raw.extracted)) return null;
  const parsed = parseLabelFields(text) || {};
  const extracted = {};
  for (const key of ['serial', 'product']) {
    const value = raw.extracted?.[key] ?? parsed[key] ?? '';
    if (fieldValue(key, value) === null) return null;
    extracted[key] = value;
  }
  const corrections = {};
  if (raw.corrections !== undefined && !object(raw.corrections)) return null;
  for (const key of FIELDS) {
    if (Object.hasOwn(raw.corrections || {}, key)) {
      if (fieldValue(key, raw.corrections[key]) === null) return null;
      corrections[key] = raw.corrections[key];
    }
  }
  const item = {
    id: typeof raw.id === 'string' && ID_PATTERN.test(raw.id) ? raw.id : migratedId(listId, format, text),
    text, format, timestamp, firstAt, count,
    modifiedAt: validIso(raw.modifiedAt) || timestamp,
    captureMethod: METHODS.has(raw.captureMethod) ? raw.captureMethod : 'legacy',
  };
  for (const key of FIELDS) {
    const value = corrections[key] ?? raw[key] ?? extracted[key] ?? '';
    if (fieldValue(key, value) === null) return null;
    item[key] = value;
  }
  if (raw.ocrText !== undefined && (typeof raw.ocrText !== 'string' || raw.ocrText.length > LIMITS.text)) return null;
  return { ...item, extracted, ocrText: raw.ocrText || '', corrections };
}
function same(left, right) { return left.format === right.format && left.text === right.text; }
function byRecentRead(left, right) { return Date.parse(right.timestamp) - Date.parse(left.timestamp); }
function metadataConflict(left, right) { return FIELDS.some((key) => left[key] !== right[key]) || left.ocrText !== right.ocrText || JSON.stringify(left.extracted) !== JSON.stringify(right.extracted) || JSON.stringify(left.corrections) !== JSON.stringify(right.corrections); }
function merge(left, right) {
  return { ...left, timestamp: Date.parse(right.timestamp) > Date.parse(left.timestamp) ? right.timestamp : left.timestamp,
    firstAt: Date.parse(right.firstAt) < Date.parse(left.firstAt) ? right.firstAt : left.firstAt,
    modifiedAt: Date.parse(right.modifiedAt) > Date.parse(left.modifiedAt) ? right.modifiedAt : left.modifiedAt,
    count: Math.min(left.count + right.count, LIMITS.count) };
}
function normalizeList(raw, fallbackName, now) {
  if (!object(raw) || typeof raw.id !== 'string' || !ID_PATTERN.test(raw.id)) return null;
  const keys = new Set(), ids = new Set(), items = [];
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    const item = normalizeItem(entry, raw.id);
    if (!item) continue;
    const key = historyKey(item);
    if (keys.has(key) || ids.has(item.id)) continue;
    keys.add(key); ids.add(item.id); items.push(item);
  }
  const createdAt = validIso(raw.createdAt) || items.at(-1)?.firstAt || now;
  const updatedAt = validIso(raw.updatedAt) || items[0]?.timestamp || createdAt;
  const context = contextValue(raw.context);
  if (!context) return null;
  return { id: raw.id, name: cleanListName(raw.name, fallbackName), createdAt, updatedAt, context, items };
}
export function createStore(now, { id = newId('l'), name = DEFAULT_LIST_NAME } = {}) {
  return { version: SCHEMA_VERSION, activeId: id, lists: [{ id, name: cleanListName(name, DEFAULT_LIST_NAME), createdAt: now, updatedAt: now, context: contextValue(), items: [] }] };
}
/** Compatibility repair helper. Persistent loads use validateStore(), never silent repair. */
export function normalizeStore(raw, now) {
  if (!object(raw) || !Array.isArray(raw.lists) || ![undefined, 1, SCHEMA_VERSION].includes(raw.version)) return null;
  const ids = new Set(), lists = [];
  for (const entry of raw.lists) {
    const list = normalizeList(entry, `Liste ${lists.length + 1}`, now);
    if (!list || ids.has(list.id)) continue;
    ids.add(list.id); lists.push(list);
  }
  return lists.length ? { version: SCHEMA_VERSION, activeId: ids.has(raw.activeId) ? raw.activeId : lists[0].id, lists } : null;
}
/** Strict migration/read boundary: unknown schemas, missing data and duplicates fail closed. */
function sameData(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && sameData(left[key], right[key]));
}
export function validateStore(raw, now) {
  if (!object(raw) || ![undefined, 1, SCHEMA_VERSION].includes(raw.version)) throw new Error('Version de données inconnue : conserve la sauvegarde et utilise une version compatible de ScanCam.');
  if (!Array.isArray(raw.lists) || !raw.lists.length) throw new Error('Les listes enregistrées sont invalides.');
  const listIds = new Set(), allItemIds = new Set();
  for (const list of raw.lists) {
    if (!object(list) || typeof list.id !== 'string' || !ID_PATTERN.test(list.id) || listIds.has(list.id) || !Array.isArray(list.items) || typeof list.name !== 'string') throw new Error('Une liste enregistrée est invalide ou dupliquée.');
    listIds.add(list.id);
    const keys = new Set(), itemIds = new Set();
    for (const rawItem of list.items) {
      const item = normalizeItem(rawItem, list.id);
      if (!item || keys.has(historyKey(item)) || itemIds.has(item.id) || allItemIds.has(item.id)) throw new Error('Un code enregistré est invalide ou dupliqué.');
      if (rawItem.count !== undefined && (!Number.isSafeInteger(rawItem.count) || rawItem.count < 1 || rawItem.count > LIMITS.count)) throw new Error('Compteur de lectures invalide.');
      if (rawItem.firstAt !== undefined && (!validIso(rawItem.firstAt) || Date.parse(rawItem.firstAt) > Date.parse(item.timestamp))) throw new Error('Dates de lecture incohérentes.');
      if (raw.version === SCHEMA_VERSION && (typeof rawItem.id !== 'string' || !ID_PATTERN.test(rawItem.id) || !validIso(rawItem.modifiedAt) || !METHODS.has(rawItem.captureMethod))) throw new Error('Métadonnées d’inventaire invalides.');
      keys.add(historyKey(item)); itemIds.add(item.id); allItemIds.add(item.id);
    }
    if (list.context !== undefined && (!object(list.context) || !contextValue(list.context))) throw new Error('Contexte de lot invalide.');
  }
  if (!listIds.has(raw.activeId)) throw new Error('La liste active enregistrée est introuvable.');
  const normalized = normalizeStore(raw, now);
  if (!normalized || normalized.lists.length !== raw.lists.length || normalized.lists.some((list, i) => list.items.length !== raw.lists[i].items.length)) throw new Error('Conversion interrompue pour préserver les données originales.');
  if (raw.version === SCHEMA_VERSION && !sameData(raw, normalized)) throw new Error('Données d’inventaire non reconnues : aucune propriété ne sera supprimée.');
  return normalized;
}
export function migrateHistory(records, now, options = {}) {
  const store = createStore(now, options), keys = new Set(), items = [];
  for (const record of Array.isArray(records) ? records : []) {
    const item = normalizeItem(object(record) ? { ...record, firstAt: record.firstAt ?? record.timestamp } : null, store.activeId);
    if (!item || keys.has(historyKey(item))) continue;
    keys.add(historyKey(item)); items.push(item);
  }
  const createdAt = items.reduce((oldest, item) => Date.parse(item.firstAt) < Date.parse(oldest) ? item.firstAt : oldest, now);
  store.lists[0] = { ...store.lists[0], items, createdAt, updatedAt: items[0]?.timestamp || now };
  return store;
}
export function findList(store, id) { return store.lists.find((list) => list.id === id) || null; }
export function activeList(store) { return findList(store, store.activeId) || store.lists[0]; }
export function listStats(list) { return { unique: list.items.length, total: list.items.reduce((sum, item) => sum + item.count, 0), lastAt: list.items[0]?.timestamp || null }; }
function replaceList(store, list) { return { ...store, lists: store.lists.map((entry) => entry.id === list.id ? list : entry) }; }
function serialWarnings(store, item, listId, excludedId = '') {
  if (!item.serial) return [];
  return store.lists.flatMap((list) => list.items.filter((entry) => entry.serial === item.serial && !(list.id === listId && entry.id === excludedId)).map((entry) => ({ kind: 'serial-context', listId: list.id, list: list.name, itemId: entry.id, serial: item.serial })));
}
export function addRead(store, read, now, { listId, context, captureMethod } = {}) {
  const list = listId !== undefined ? findList(store, listId) : activeList(store);
  if (!list) return { store, added: false, reason: 'missing-list', list: null, warnings: [] };
  const defaults = contextValue(context ?? list.context);
  if (!defaults) return { store, added: false, reason: 'invalid-context', list, warnings: [] };
  const item = normalizeItem({ ...defaults, ...read, id: read?.id || newId('i'), timestamp: now, firstAt: now, modifiedAt: now, count: 1, captureMethod: captureMethod ?? read?.captureMethod ?? 'manual' }, list.id);
  if (!item) return { store, added: false, reason: 'invalid', list, warnings: [] };
  const index = list.items.findIndex((entry) => same(entry, item));
  if (index < 0 && list.items.length >= LIMITS.items) return { store, added: false, reason: 'full', list, warnings: [] };
  const previous = index >= 0 ? list.items[index] : null;
  const next = previous ? { ...previous, timestamp: now, modifiedAt: now, count: Math.min(previous.count + 1, LIMITS.count) } : item;
  const updated = { ...list, items: [next, ...list.items.filter((_, i) => i !== index)], updatedAt: now };
  return { store: replaceList(store, updated), added: true, isNew: !previous, list: updated, item: next,
    warnings: [
      ...serialWarnings(store, next, list.id, previous?.id),
      ...(previous && [...FIELDS, 'ocrText'].some((key) => Object.hasOwn(read || {}, key) && read[key] !== previous[key])
        ? [{ kind: 'existing-metadata-preserved', listId: list.id, itemId: previous.id, fields: [...FIELDS, 'ocrText'].filter((key) => Object.hasOwn(read || {}, key) && read[key] !== previous[key]) }] : []),
    ],
    undo: { listId: list.id, format: next.format, text: next.text, itemId: next.id, previous, previousIndex: index, previousUpdatedAt: list.updatedAt, accepted: next } };
}
export function editItem(store, listId, itemId, patch, now) {
  const list = findList(store, listId), item = list?.items.find((entry) => entry.id === itemId);
  if (!item || !object(patch) || !validIso(now)) return { store, item: null, updated: false, reason: 'invalid' };
  const corrections = { ...item.corrections };
  for (const key of Object.keys(patch)) {
    if (!FIELDS.includes(key) || fieldValue(key, patch[key]) === null) return { store, item, updated: false, reason: 'invalid-field' };
    corrections[key] = patch[key];
  }
  const next = { ...item, ...patch, corrections, modifiedAt: now };
  return { store: replaceList(store, { ...list, updatedAt: now, items: list.items.map((entry) => entry.id === itemId ? next : entry) }), item: next, updated: true, warnings: serialWarnings(store, next, listId, itemId) };
}
export function setListContext(store, listId, context, now) {
  const list = findList(store, listId), normalized = object(context) ? contextValue(context) : null;
  if (!list || !normalized || !validIso(now)) return store;
  return replaceList(store, { ...list, context: normalized, updatedAt: now });
}
export function undoRead(store, undo) {
  const list = undo && findList(store, undo.listId), index = list ? list.items.findIndex((entry) => same(entry, undo)) : -1;
  if (index < 0) return { store, undone: false };
  if (undo.accepted && !sameData(list.items[index], undo.accepted)) return { store, undone: false, reason: 'changed-since-read' };
  const items = list.items.slice(); items.splice(index, 1);
  if (undo.previous) items.splice(Math.max(0, Math.min(items.length, undo.previousIndex)), 0, undo.previous);
  return { store: replaceList(store, { ...list, items, updatedAt: undo.previousUpdatedAt || list.updatedAt }), undone: true };
}
export function removeItems(store, listId, keys) {
  const list = findList(store, listId);
  if (!list) return { store, removed: 0 };
  const items = list.items.filter((item) => !keys.has(historyKey(item))), removed = list.items.length - items.length;
  return removed ? { store: replaceList(store, { ...list, items }), removed } : { store, removed: 0 };
}
export function clearList(store, listId) { const list = findList(store, listId); return list?.items.length ? { store: replaceList(store, { ...list, items: [] }), removed: list.items.length } : { store, removed: 0 }; }
export function renameList(store, listId, name) { const list = findList(store, listId); if (!list) return store; const clean = cleanListName(name, list.name); return clean === list.name ? store : replaceList(store, { ...list, name: clean }); }
export function nextListName(store) { for (let n = 1; ; n += 1) { const name = `Liste ${n}`; if (!store.lists.some((list) => sameName(list.name, name))) return name; } }
export function uniqueListName(store, name) {
  const base = cleanListName(name, nextListName(store)); if (!store.lists.some((list) => sameName(list.name, base))) return base;
  for (let n = 2; ; n += 1) { const suffix = ` (${n})`, candidate = `${base.slice(0, LIMITS.name - suffix.length).trim()}${suffix}`; if (!store.lists.some((list) => sameName(list.name, candidate))) return candidate; }
}
export function createList(store, name, now, { id = newId('l'), activate = true } = {}) {
  if (store.lists.length >= LIMITS.lists) return { store, list: null, reason: 'limit' };
  if (store.lists.some((list) => list.id === id)) return { store, list: null, reason: 'duplicate-id' };
  const list = { id, name: cleanListName(name, nextListName(store)), createdAt: now, updatedAt: now, context: contextValue(), items: [] };
  return { store: { ...store, lists: [...store.lists, list], activeId: activate ? id : store.activeId }, list };
}
export function setActive(store, listId) { return findList(store, listId) && store.activeId !== listId ? { ...store, activeId: listId } : store; }
export function deleteList(store, listId) {
  if (!findList(store, listId)) return { store, deleted: false, reason: 'missing' };
  if (store.lists.length <= 1) return { store, deleted: false, reason: 'last' };
  const lists = store.lists.filter((list) => list.id !== listId);
  const activeId = store.activeId === listId ? lists.reduce((best, list) => Date.parse(list.items[0]?.timestamp || list.updatedAt) > Date.parse(best.items[0]?.timestamp || best.updatedAt) ? list : best).id : store.activeId;
  return { store: { ...store, lists, activeId }, deleted: true };
}
/** Conflicting contexts are never merged. They remain in their source with an explicit warning. */
export function transferItems(store, fromId, toId, keys, { move = true } = {}) {
  const from = findList(store, fromId), to = findList(store, toId);
  if (!from || !to || from.id === to.id) return { store, transferred: 0, skipped: 0, conflicts: [] };
  const target = to.items.slice(), done = new Set(), conflicts = [];
  let skipped = 0;
  for (const item of from.items) {
    const key = historyKey(item); if (!keys.has(key)) continue;
    const index = target.findIndex((entry) => same(entry, item));
    if (index >= 0 && metadataConflict(target[index], item)) { conflicts.push({ key, itemId: item.id, targetId: target[index].id }); skipped += 1; continue; }
    if (index >= 0) target[index] = merge(target[index], item);
    else if (target.length < LIMITS.items) target.push(move ? item : { ...item, id: newId('i'), extracted: { ...item.extracted }, corrections: { ...item.corrections } });
    else { skipped += 1; continue; }
    done.add(key);
  }
  if (!done.size) return { store, transferred: 0, skipped, conflicts };
  target.sort(byRecentRead);
  let next = replaceList(store, { ...to, items: target });
  if (move) next = replaceList(next, { ...from, items: from.items.filter((item) => !done.has(historyKey(item))) });
  return { store: next, transferred: done.size, skipped, conflicts };
}
export function normalizeJournal(raw) {
  if (!Array.isArray(raw)) return [];
  const journal = [], ids = new Set();
  for (const entry of raw) {
    if (!object(entry) || typeof entry.id !== 'string' || !ID_PATTERN.test(entry.id) || ids.has(entry.id)) continue;
    const item = normalizeItem({ text: entry.text, format: entry.format, timestamp: entry.timestamp }); if (!item) continue;
    const normalized = { id: entry.id, timestamp: item.timestamp, format: item.format, text: item.text,
      listId: typeof entry.listId === 'string' && ID_PATTERN.test(entry.listId) ? entry.listId : '', list: cleanListName(entry.list, '') };
    if (entry.itemId !== undefined) { if (typeof entry.itemId !== 'string' || !ID_PATTERN.test(entry.itemId)) continue; normalized.itemId = entry.itemId; }
    if (entry.snapshot !== undefined) { const snapshot = normalizeItem(entry.snapshot, normalized.listId); if (!snapshot) continue; normalized.snapshot = snapshot; }
    ids.add(entry.id); journal.push(normalized);
  }
  return journal;
}
export function validateJournal(raw) {
  if (!Array.isArray(raw)) throw new Error('Journal invalide.');
  const journal = normalizeJournal(raw);
  if (journal.length !== raw.length || !sameData(raw, journal) || journal.some((entry) => entry.snapshot && (entry.itemId !== entry.snapshot.id || entry.text !== entry.snapshot.text || entry.format !== entry.snapshot.format))) throw new Error('Le journal contient des entrées invalides ou non reconnues.');
  return journal;
}
export function appendJournal(journal, { format, text, list, item }, now, { id = newId('j') } = {}) {
  const entry = { id, timestamp: now, format, text, listId: list?.id || '', list: list?.name || '', ...(item ? { itemId: item.id, snapshot: { ...item, extracted: { ...item.extracted }, corrections: { ...item.corrections } } } : {}) };
  // Normal capture retains the documented latest 1 000 reads. A restored larger
  // journal is preserved completely until the user explicitly exports/clears it.
  const next = [entry, ...journal];
  return { journal: journal.length > LIMITS.journal ? next : next.slice(0, LIMITS.journal), entry };
}
export function removeJournalEntry(journal, id) { return journal.some((entry) => entry.id === id) ? journal.filter((entry) => entry.id !== id) : journal; }
function normalizeHeader(cell) { return String(cell ?? '').replace(/^\uFEFF/u, '').normalize('NFD').replace(/\p{M}+/gu, '').trim().toLowerCase(); }
export function readCodesCsv(source, now, { fileName = '' } = {}) {
  const table = parseCsv(source), header = (table[0] || []).map(normalizeHeader), column = (...names) => header.findIndex((cell) => names.includes(cell));
  const content = column('contenu', 'content', 'code', 'texte', 'text', 'valeur');
  if (content < 0) throw new Error('Colonne « Contenu » introuvable : ce fichier ne ressemble pas à un export ScanCam.');
  const formatColumn = column('format', 'symbologie'), dateColumn = column('date', 'derniere lecture', 'horodatage', 'timestamp');
  const countColumn = column('lectures', 'nombre', 'count'), listColumn = column('liste', 'list', 'lot');
  const encodingColumn = column('encodage scancam');
  const extraColumns = { serial: column('numero de serie', 'serial'), product: column('reference produit', 'reference', 'product'), state: column('etat', 'state'), location: column('emplacement', 'location'), equipmentType: column('type de materiel', 'equipmenttype'), note: column('note'), firstAt: column('premiere lecture'), modifiedAt: column('modification'), captureMethod: column('methode de capture') };
  const fallbackName = cleanListName(String(fileName).replace(/\.[^.]*$/u, '').replaceAll('_', ' '), 'Import'), groups = new Map();
  let skipped = 0;
  for (const row of table.slice(1)) {
    if (row.every((cell) => !cell.trim())) continue;
    const decode = (value) => restoreCsvCell(value ?? '', { encoding: encodingColumn >= 0 ? row[encodingColumn] : undefined });
    const timestamp = validIso(decode(row[dateColumn]).trim()) || now, count = Number.parseInt(row[countColumn] ?? '', 10), extras = {};
    for (const [key, index] of Object.entries(extraColumns)) if (index >= 0) extras[key] = decode(row[index]);
    const item = normalizeItem({ ...extras, id: newId('i'), text: decode(row[content]), format: formatFromLabel(decode(row[formatColumn])), timestamp, firstAt: validIso(extras.firstAt) || timestamp, modifiedAt: validIso(extras.modifiedAt) || timestamp, captureMethod: METHODS.has(extras.captureMethod) ? extras.captureMethod : 'import', count: Number.isSafeInteger(count) && count > 0 ? count : 1 });
    if (!item) { skipped += 1; continue; }
    const name = listColumn >= 0 ? cleanListName(decode(row[listColumn]), fallbackName) : fallbackName, key = name.toLocaleLowerCase('fr');
    if (!groups.has(key)) groups.set(key, { name, items: new Map() });
    const items = groups.get(key).items, itemKey = historyKey(item);
    if (items.has(itemKey)) { if (metadataConflict(items.get(itemKey), item)) skipped += 1; else items.set(itemKey, merge(items.get(itemKey), item)); }
    else items.set(itemKey, item);
  }
  const drafts = [...groups.values()].map(({ name, items }) => ({ name, items: [...items.values()].sort(byRecentRead) }));
  return { drafts, skipped, rows: drafts.reduce((sum, draft) => sum + draft.items.length, 0) };
}
/** Whole import preflight: over capacity refuses the complete batch, never silently truncates it. */
export function addLists(store, drafts, now, { idFactory = newId } = {}) {
  const count = drafts.reduce((sum, draft) => sum + (draft.items?.length || 0), 0);
  if (store.lists.length + drafts.length > LIMITS.lists || drafts.some((draft) => !Array.isArray(draft.items) || draft.items.length > LIMITS.items)) return { store, created: [], skipped: count, reason: 'limit' };
  let next = store; const created = [];
  const usedItemIds = new Set(store.lists.flatMap((list) => list.items.map((item) => item.id)));
  for (const draft of drafts) {
    const id = idFactory('l'), context = contextValue(draft.context);
    if (!context || next.lists.some((list) => list.id === id)) return { store, created: [], skipped: count, reason: 'invalid' };
    const items = draft.items.map((item) => normalizeItem(item, id));
    for (const item of items) if (item) { if (usedItemIds.has(item.id)) item.id = newId('i'); usedItemIds.add(item.id); }
    if (items.some((item) => !item)) return { store, created: [], skipped: count, reason: 'invalid' };
    const list = { id, name: uniqueListName(next, draft.name), createdAt: now, updatedAt: now, context, items };
    next = { ...next, lists: [...next.lists, list] }; created.push(list);
  }
  if (!next.lists.some((list) => list.id === next.activeId) && created.length) next = { ...next, activeId: created[0].id };
  return { store: next, created, skipped: 0 };
}

/** All-or-none collection import. The caller preflights commercial policy; this
 * boundary enforces technical validity/capacity before exposing any mutation. */
export function addReadBatch(store, journal, reads, now, { listId = store.activeId, captureMethod = 'image', context } = {}) {
  if (!Array.isArray(reads) || !reads.length) return { store, journal, added: false, reason: 'empty', steps: [], warnings: [] };
  if (!findList(store, listId)) return { store, journal, added: false, reason: 'missing-list', steps: [], warnings: [] };
  let nextStore = store, nextJournal = journal;
  const steps = [], warnings = [];
  for (const read of reads) {
    const step = addRead(nextStore, { ...read, format: read?.symbology || read?.format || 'Inconnu' }, now, { listId, captureMethod, context });
    if (!step.added) return { store, journal, added: false, reason: step.reason, steps: [], warnings: [] };
    const logged = appendJournal(nextJournal, { format: step.item.format, text: step.item.text, list: step.list, item: step.item }, now);
    nextStore = step.store; nextJournal = logged.journal;
    steps.push({ item: step.item, listId: step.list.id, listName: step.list.name, isNew: step.isNew, undo: step.undo, journalId: logged.entry.id });
    warnings.push(...step.warnings);
  }
  return { store: nextStore, journal: nextJournal, added: true, steps, warnings };
}
