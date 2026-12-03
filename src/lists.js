/**
 * Lists of scanned codes, browser-independent. Each read goes to the active
 * list, where a code appears once with its number of reads; the most recent
 * read comes first. A capped journal keeps every read as it happened.
 *
 * Functions never mutate their arguments: they return a new store, so a
 * failed save or an undo can always fall back to the previous one.
 * Scanned contents are data: nothing here evaluates them.
 */
import { historyKey } from './history.js';
import { formatFromLabel, parseCsv, restoreCsvCell } from './core.js';

export const LIMITS = Object.freeze({ lists: 100, items: 2000, journal: 1000, name: 60, text: 100000, format: 100, count: 1000000 });
export const DEFAULT_LIST_NAME = 'Liste 1';

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/u;

// ISO 8601 only: a spreadsheet's « 03/12/2026 » would be read as 12 March.
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/u;

function validIso(value) {
  return typeof value === 'string' && ISO_PATTERN.test(value) && Number.isFinite(Date.parse(value)) ? value : null;
}

/** Random identifier, e.g. l_3f9c0a1b2c3d4e5f. */
export function newId(prefix = 'l') {
  const random = globalThis.crypto?.randomUUID?.().replaceAll('-', '')
    ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  return `${prefix}_${random.slice(0, 16)}`;
}

/** One line, no control characters, at most 60 characters. */
export function cleanListName(value, fallback = '') {
  const name = String(value ?? '').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/\s+/gu, ' ').trim()
    .slice(0, LIMITS.name).trim();
  return name || fallback;
}

function sameName(left, right) {
  return left.toLocaleLowerCase('fr') === right.toLocaleLowerCase('fr');
}

function normalizeItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { text, format } = raw;
  if (typeof text !== 'string' || text.length > LIMITS.text) return null;
  if (typeof format !== 'string' || !format.trim() || format.length > LIMITS.format) return null;
  const timestamp = validIso(raw.timestamp);
  if (!timestamp) return null;
  const first = validIso(raw.firstAt);
  const firstAt = first && Date.parse(first) <= Date.parse(timestamp) ? first : timestamp;
  const count = Number.isSafeInteger(raw.count) && raw.count > 0 ? Math.min(raw.count, LIMITS.count) : 1;
  return { text, format, timestamp, firstAt, count };
}

function same(left, right) {
  return left.format === right.format && left.text === right.text;
}

/** Most recent read first; equal times keep their order. */
function byRecentRead(left, right) {
  return Date.parse(right.timestamp) - Date.parse(left.timestamp);
}

/** Two entries of one code: reads add up, the first and last reads are kept. */
function merge(left, right) {
  return {
    ...left,
    timestamp: Date.parse(right.timestamp) > Date.parse(left.timestamp) ? right.timestamp : left.timestamp,
    firstAt: Date.parse(right.firstAt) < Date.parse(left.firstAt) ? right.firstAt : left.firstAt,
    count: Math.min(left.count + right.count, LIMITS.count),
  };
}

function normalizeList(raw, fallbackName, now) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !ID_PATTERN.test(raw.id)) return null;
  const keys = new Set();
  const items = [];
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    const item = normalizeItem(entry);
    if (!item) continue;
    const key = historyKey(item);
    if (keys.has(key)) continue;
    keys.add(key);
    items.push(item);
    if (items.length >= LIMITS.items) break;
  }
  const createdAt = validIso(raw.createdAt) || items.at(-1)?.firstAt || now;
  const updatedAt = validIso(raw.updatedAt) || items[0]?.timestamp || createdAt;
  return { id: raw.id, name: cleanListName(raw.name, fallbackName), createdAt, updatedAt, items };
}

/** A store with one empty list, the active one. */
export function createStore(now, { id = newId('l'), name = DEFAULT_LIST_NAME } = {}) {
  return {
    version: 1,
    activeId: id,
    lists: [{ id, name: cleanListName(name, DEFAULT_LIST_NAME), createdAt: now, updatedAt: now, items: [] }],
  };
}

/** Saved data as it is read back: repaired where possible, null if unusable. */
export function normalizeStore(raw, now) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.lists)) return null;
  const ids = new Set();
  const lists = [];
  for (const entry of raw.lists) {
    const list = normalizeList(entry, `Liste ${lists.length + 1}`, now);
    if (!list || ids.has(list.id)) continue;
    ids.add(list.id);
    lists.push(list);
    if (lists.length >= LIMITS.lists) break;
  }
  if (!lists.length) return null;
  return { version: 1, activeId: ids.has(raw.activeId) ? raw.activeId : lists[0].id, lists };
}

/** The history of ScanCam 1.5 and earlier becomes « Liste 1 », reads and dates included. */
export function migrateHistory(records, now, options = {}) {
  const store = createStore(now, options);
  const keys = new Set();
  const items = [];
  for (const record of Array.isArray(records) ? records : []) {
    const item = normalizeItem(record && typeof record === 'object' ? { ...record, firstAt: record.timestamp } : null);
    if (!item) continue;
    const key = historyKey(item);
    if (keys.has(key)) continue;
    keys.add(key);
    items.push(item);
    if (items.length >= LIMITS.items) break;
  }
  const list = store.lists[0];
  const createdAt = items.reduce((oldest, item) => (Date.parse(item.firstAt) < Date.parse(oldest) ? item.firstAt : oldest), now);
  store.lists[0] = { ...list, items, createdAt, updatedAt: items[0]?.timestamp || now };
  return store;
}

export function findList(store, id) {
  return store.lists.find((list) => list.id === id) || null;
}

export function activeList(store) {
  return findList(store, store.activeId) || store.lists[0];
}

/** Codes, reads and the most recent read of a list. */
export function listStats(list) {
  let total = 0;
  for (const item of list.items) total += item.count;
  return { unique: list.items.length, total, lastAt: list.items[0]?.timestamp || null };
}

function replaceList(store, list) {
  return { ...store, lists: store.lists.map((entry) => (entry.id === list.id ? list : entry)) };
}

/**
 * Add one read to a list (the active one by default). A known code gets one
 * more read and moves to the top. A full list refuses new codes rather than
 * dropping old ones: { added: false, reason: 'full' }.
 * The returned undo token lets undoRead() put the list back as it was.
 */
export function addRead(store, read, now, { listId } = {}) {
  const list = (listId && findList(store, listId)) || activeList(store);
  const item = normalizeItem({ text: read?.text, format: read?.format, timestamp: now, firstAt: now, count: 1 });
  if (!item) return { store, added: false, reason: 'invalid', list };
  const index = list.items.findIndex((entry) => same(entry, item));
  if (index < 0 && list.items.length >= LIMITS.items) return { store, added: false, reason: 'full', list };
  const previous = index >= 0 ? list.items[index] : null;
  const next = previous ? { ...previous, timestamp: now, count: Math.min(previous.count + 1, LIMITS.count) } : item;
  const items = [next];
  for (let i = 0; i < list.items.length; i += 1) if (i !== index) items.push(list.items[i]);
  const updated = { ...list, items, updatedAt: now };
  return {
    store: replaceList(store, updated),
    added: true,
    isNew: !previous,
    list: updated,
    item: next,
    undo: { listId: list.id, format: next.format, text: next.text, previous, previousIndex: index },
  };
}

/** Cancel the read described by an addRead() undo token. */
export function undoRead(store, undo) {
  const list = undo && findList(store, undo.listId);
  const index = list ? list.items.findIndex((entry) => same(entry, undo)) : -1;
  if (index < 0) return { store, undone: false };
  const items = list.items.slice();
  items.splice(index, 1);
  if (undo.previous) items.splice(Math.max(0, Math.min(items.length, undo.previousIndex)), 0, undo.previous);
  return { store: replaceList(store, { ...list, items }), undone: true };
}

/** Remove the codes whose historyKey() is in keys. */
export function removeItems(store, listId, keys) {
  const list = findList(store, listId);
  if (!list) return { store, removed: 0 };
  const items = list.items.filter((item) => !keys.has(historyKey(item)));
  const removed = list.items.length - items.length;
  return removed ? { store: replaceList(store, { ...list, items }), removed } : { store, removed: 0 };
}

export function clearList(store, listId) {
  const list = findList(store, listId);
  if (!list || !list.items.length) return { store, removed: 0 };
  return { store: replaceList(store, { ...list, items: [] }), removed: list.items.length };
}

export function renameList(store, listId, name) {
  const list = findList(store, listId);
  if (!list) return store;
  const clean = cleanListName(name, list.name);
  return clean === list.name ? store : replaceList(store, { ...list, name: clean });
}

/** « Liste N » with the smallest N not taken yet. */
export function nextListName(store) {
  for (let n = 1; ; n += 1) {
    const name = `Liste ${n}`;
    if (!store.lists.some((list) => sameName(list.name, name))) return name;
  }
}

/** The name itself, or « name (2) », « name (3) »… if another list already uses it. */
export function uniqueListName(store, name) {
  const base = cleanListName(name, nextListName(store));
  if (!store.lists.some((list) => sameName(list.name, base))) return base;
  for (let n = 2; ; n += 1) {
    const suffix = ` (${n})`;
    const candidate = `${base.slice(0, LIMITS.name - suffix.length).trim()}${suffix}`;
    if (!store.lists.some((list) => sameName(list.name, candidate))) return candidate;
  }
}

export function createList(store, name, now, { id = newId('l'), activate = true } = {}) {
  if (store.lists.length >= LIMITS.lists) return { store, list: null, reason: 'limit' };
  const list = { id, name: cleanListName(name, nextListName(store)), createdAt: now, updatedAt: now, items: [] };
  return { store: { ...store, lists: [...store.lists, list], activeId: activate ? id : store.activeId }, list };
}

export function setActive(store, listId) {
  return findList(store, listId) && store.activeId !== listId ? { ...store, activeId: listId } : store;
}

/**
 * Delete a list; at least one always remains. If it was the active one, the
 * list read most recently becomes active.
 */
export function deleteList(store, listId) {
  if (!findList(store, listId)) return { store, deleted: false, reason: 'missing' };
  if (store.lists.length <= 1) return { store, deleted: false, reason: 'last' };
  const lists = store.lists.filter((list) => list.id !== listId);
  let activeId = store.activeId;
  if (activeId === listId) {
    const recent = (list) => Date.parse(list.items[0]?.timestamp || list.updatedAt) || 0;
    activeId = lists.reduce((best, list) => (recent(list) > recent(best) ? list : best), lists[0]).id;
  }
  return { store: { ...store, lists, activeId }, deleted: true };
}

/**
 * Move (or copy) codes to another list. A code already there keeps one entry:
 * reads add up. A full target list keeps what fits; the rest is skipped and,
 * when moving, stays in its list.
 */
export function transferItems(store, fromId, toId, keys, { move = true } = {}) {
  const from = findList(store, fromId);
  const to = findList(store, toId);
  if (!from || !to || from.id === to.id) return { store, transferred: 0, skipped: 0 };
  const target = to.items.slice();
  const done = new Set();
  let skipped = 0;
  for (const item of from.items) {
    const key = historyKey(item);
    if (!keys.has(key)) continue;
    const index = target.findIndex((entry) => same(entry, item));
    if (index >= 0) target[index] = merge(target[index], item);
    else if (target.length < LIMITS.items) target.push({ ...item });
    else { skipped += 1; continue; }
    done.add(key);
  }
  if (!done.size) return { store, transferred: 0, skipped };
  target.sort(byRecentRead);
  let next = replaceList(store, { ...to, items: target });
  if (move) next = replaceList(next, { ...from, items: from.items.filter((item) => !done.has(historyKey(item))) });
  return { store: next, transferred: done.size, skipped };
}

/** Saved journal as it is read back; invalid entries are dropped. */
export function normalizeJournal(raw) {
  if (!Array.isArray(raw)) return [];
  const journal = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !ID_PATTERN.test(entry.id)) continue;
    const item = normalizeItem({ text: entry.text, format: entry.format, timestamp: entry.timestamp });
    if (!item) continue;
    journal.push({
      id: entry.id, timestamp: item.timestamp, format: item.format, text: item.text,
      listId: typeof entry.listId === 'string' && ID_PATTERN.test(entry.listId) ? entry.listId : '',
      list: cleanListName(entry.list, ''),
    });
    if (journal.length >= LIMITS.journal) break;
  }
  return journal;
}

/** Newest first; the oldest entries leave beyond 1 000. */
export function appendJournal(journal, { format, text, list }, now, { id = newId('j') } = {}) {
  const entry = { id, timestamp: now, format, text, listId: list?.id || '', list: list?.name || '' };
  return { journal: [entry, ...journal].slice(0, LIMITS.journal), entry };
}

export function removeJournalEntry(journal, id) {
  return journal.some((entry) => entry.id === id) ? journal.filter((entry) => entry.id !== id) : journal;
}

function normalizeHeader(cell) {
  return String(cell ?? '').replace(/^\uFEFF/u, '').normalize('NFD').replace(/\p{M}+/gu, '').trim().toLowerCase();
}

/**
 * Read a CSV exported by ScanCam (any version) or a compatible spreadsheet:
 * a « Contenu » column is required; Format, Date, Lectures and Liste are used
 * when present. Without a Liste column everything goes to one list named
 * after the file. Returns drafts for addLists(), and the rows left out.
 */
export function readCodesCsv(source, now, { fileName = '' } = {}) {
  const table = parseCsv(source);
  const header = (table[0] || []).map(normalizeHeader);
  const column = (...names) => header.findIndex((cell) => names.includes(cell));
  const content = column('contenu', 'content', 'code', 'texte', 'text', 'valeur');
  if (content < 0) throw new Error('Colonne « Contenu » introuvable : ce fichier ne ressemble pas à un export ScanCam.');
  const formatColumn = column('format', 'symbologie');
  const dateColumn = column('date', 'derniere lecture', 'horodatage', 'timestamp');
  const countColumn = column('lectures', 'nombre', 'quantite', 'count');
  const listColumn = column('liste', 'list', 'lot');
  const fallbackName = cleanListName(String(fileName).replace(/\.[^.]*$/u, '').replaceAll('_', ' '), 'Import');
  const groups = new Map();
  let skipped = 0;
  for (const row of table.slice(1)) {
    if (row.every((cell) => !cell.trim())) continue;
    const timestamp = validIso(restoreCsvCell(row[dateColumn] ?? '').trim()) || now;
    const count = Number.parseInt(row[countColumn] ?? '', 10);
    const item = normalizeItem({
      text: restoreCsvCell(row[content] ?? ''),
      format: formatFromLabel(restoreCsvCell(row[formatColumn] ?? '')),
      timestamp,
      firstAt: timestamp,
      count: Number.isSafeInteger(count) && count > 0 ? count : 1,
    });
    if (!item) { skipped += 1; continue; }
    const name = listColumn >= 0 ? cleanListName(restoreCsvCell(row[listColumn] ?? ''), fallbackName) : fallbackName;
    const key = name.toLocaleLowerCase('fr');
    if (!groups.has(key)) groups.set(key, { name, items: new Map() });
    const items = groups.get(key).items;
    const itemKey = historyKey(item);
    if (items.has(itemKey)) items.set(itemKey, merge(items.get(itemKey), item));
    else if (items.size < LIMITS.items) items.set(itemKey, item);
    else skipped += 1;
  }
  const drafts = [...groups.values()].map(({ name, items }) => ({ name, items: [...items.values()].sort(byRecentRead) }));
  return { drafts, skipped, rows: drafts.reduce((sum, draft) => sum + draft.items.length, 0) };
}

/** Add imported lists under unique names; the active list does not change. */
export function addLists(store, drafts, now, { idFactory = newId } = {}) {
  let next = store;
  const created = [];
  let skipped = 0;
  for (const draft of drafts) {
    if (next.lists.length >= LIMITS.lists) { skipped += draft.items.length; continue; }
    const list = {
      id: idFactory('l'), name: uniqueListName(next, draft.name), createdAt: now, updatedAt: now,
      items: draft.items.slice(0, LIMITS.items),
    };
    next = { ...next, lists: [...next.lists, list] };
    created.push(list);
  }
  return { store: next, created, skipped };
}
