import test from 'node:test';
import assert from 'node:assert/strict';
import { historyKey } from '../src/history.js';
import { toCsv } from '../src/core.js';
import {
  LIMITS, activeList, addLists, addRead, appendJournal, cleanListName, clearList, createList, createStore,
  deleteList, findList, listStats, migrateHistory, newId, nextListName, normalizeJournal, normalizeStore,
  readCodesCsv, removeItems, removeJournalEntry, renameList, setActive, transferItems, undoRead, uniqueListName,
} from '../src/lists.js';

// Synthetic codes and fixed times only.
const T0 = '2026-12-03T08:00:00.000Z';
const T1 = '2026-12-03T08:01:00.000Z';
const T2 = '2026-12-03T08:02:00.000Z';
const T3 = '2026-12-03T08:03:00.000Z';
let counter = 0;
const ids = (prefix) => `${prefix}_t${(counter += 1)}`;

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

test('a new store has one empty active list named Liste 1', () => {
  const store = createStore(T0, { id: 'l_a' });
  assert.deepEqual(store, {
    version: 2, activeId: 'l_a',
    lists: [{ id: 'l_a', name: 'Liste 1', createdAt: T0, updatedAt: T0, context: { state: '', location: '', equipmentType: '', note: '' }, items: [] }],
  });
  assert.match(newId('l'), /^l_[A-Za-z0-9]{16}$/u);
  assert.notEqual(newId('l'), newId('l'));
});

test('reads go to the active list: a known code gets one more read and moves to the top', () => {
  let store = deepFreeze(createStore(T0, { id: 'l_a' }));
  let step = addRead(store, { format: 'QRCode', text: 'A' }, T1);
  assert.equal(step.added, true);
  assert.equal(step.isNew, true);
  store = deepFreeze(addRead(step.store, { format: 'DataMatrix', text: 'B' }, T2).store);
  step = addRead(store, { format: 'QRCode', text: 'A' }, T3);
  assert.equal(step.isNew, false);
  assert.deepEqual(step.list.items.map((item) => [item.text, item.count, item.firstAt, item.timestamp]), [
    ['A', 2, T1, T3],
    ['B', 1, T2, T2],
  ]);
  assert.deepEqual(listStats(step.list), { unique: 2, total: 3, lastAt: T3 });
  // Same text, other format: another code.
  const other = addRead(step.store, { format: 'Code128', text: 'A' }, T3);
  assert.equal(other.isNew, true);
  assert.equal(other.list.items.length, 3);
  assert.equal(addRead(store, { format: '', text: 'x' }, T1).reason, 'invalid');
  assert.equal(addRead(store, { format: 'QRCode', text: 7 }, T1).reason, 'invalid');
});

test('undo puts the list back exactly as it was, for a new code and for one more read', () => {
  let store = createStore(T0, { id: 'l_a' });
  store = addRead(store, { format: 'QRCode', text: 'A' }, T1).store;
  store = deepFreeze(addRead(store, { format: 'QRCode', text: 'B' }, T2).store);
  const again = addRead(store, { format: 'QRCode', text: 'A' }, T3);
  const back = undoRead(again.store, again.undo);
  assert.equal(back.undone, true);
  assert.deepEqual(back.store.lists[0].items, store.lists[0].items);
  const fresh = addRead(store, { format: 'QRCode', text: 'C' }, T3);
  assert.deepEqual(undoRead(fresh.store, fresh.undo).store.lists[0].items, store.lists[0].items);
  // Nothing to undo once the code is gone.
  const gone = removeItems(fresh.store, 'l_a', new Set([historyKey({ format: 'QRCode', text: 'C' })]));
  assert.equal(undoRead(gone.store, fresh.undo).undone, false);
});

test('a full list refuses new codes instead of dropping old ones', () => {
  const items = Array.from({ length: LIMITS.items }, (_, i) => ({ format: 'QRCode', text: `N${i}`, timestamp: T0, count: 1 }));
  const store = normalizeStore({ activeId: 'l_a', lists: [{ id: 'l_a', name: 'Pleine', items }] }, T0);
  assert.equal(store.lists[0].items.length, LIMITS.items);
  const refused = addRead(store, { format: 'QRCode', text: 'NEW' }, T1);
  assert.deepEqual([refused.added, refused.reason, refused.store], [false, 'full', store]);
  const known = addRead(store, { format: 'QRCode', text: 'N5' }, T1);
  assert.equal(known.added, true);
  assert.equal(known.item.count, 2);
});

test('lists can be created, renamed, activated, emptied and deleted; one always remains', () => {
  let store = createStore(T0, { id: 'l_a' });
  const created = createList(store, '  Inventaire\n B12 ', T1, { id: 'l_b' });
  assert.equal(created.list.name, 'Inventaire B12');
  assert.equal(created.store.activeId, 'l_b');
  store = createList(created.store, '', T1, { id: 'l_c', activate: false }).store;
  assert.equal(findList(store, 'l_c').name, 'Liste 2');
  assert.equal(store.activeId, 'l_b');
  assert.equal(nextListName(store), 'Liste 3');
  store = renameList(store, 'l_c', 'Réserve');
  assert.equal(findList(store, 'l_c').name, 'Réserve');
  assert.equal(renameList(store, 'l_c', '   '), store, 'an empty name keeps the old one');
  assert.equal(cleanListName('x'.repeat(80)).length, LIMITS.name);
  store = setActive(store, 'l_c');
  assert.equal(activeList(store).id, 'l_c');
  store = addRead(store, { format: 'QRCode', text: 'A' }, T2).store;
  assert.equal(clearList(store, 'l_c').removed, 1);
  // Deleting the active list activates the one read most recently.
  store = addRead(setActive(store, 'l_a'), { format: 'QRCode', text: 'Z' }, T3).store;
  store = setActive(store, 'l_c');
  const deleted = deleteList(store, 'l_c');
  assert.equal(deleted.deleted, true);
  assert.equal(deleted.store.activeId, 'l_a');
  let last = deleteList(deleteList(deleted.store, 'l_b').store, 'l_a');
  assert.deepEqual([last.deleted, last.reason], [false, 'last']);
  last = createStore(T0);
  for (let i = 1; i < LIMITS.lists; i += 1) last = createList(last, '', T0).store;
  assert.equal(createList(last, 'one more', T0).reason, 'limit');
});

test('names stay unique when imported lists use existing names', () => {
  let store = createStore(T0, { id: 'l_a' });
  store = createList(store, 'Inventaire', T0, { id: 'l_b' }).store;
  assert.equal(uniqueListName(store, 'inventaire'), 'inventaire (2)');
  store = createList(store, 'Inventaire (2)', T0, { id: 'l_c' }).store;
  assert.equal(uniqueListName(store, 'Inventaire'), 'Inventaire (3)');
  assert.equal(uniqueListName(store, 'Autre'), 'Autre');
});

test('moving or copying codes merges reads and respects the target limit', () => {
  let store = createStore(T0, { id: 'l_a' });
  store = createList(store, 'B', T0, { id: 'l_b', activate: false }).store;
  store = addRead(store, { format: 'QRCode', text: 'A' }, T1).store;
  store = addRead(store, { format: 'QRCode', text: 'B' }, T2).store;
  store = addRead(store, { format: 'QRCode', text: 'A' }, T3).store;
  store = addRead(store, { format: 'QRCode', text: 'A' }, T1, { listId: 'l_b' }).store;
  const keys = new Set([historyKey({ format: 'QRCode', text: 'A' }), historyKey({ format: 'QRCode', text: 'B' })]);
  const copied = transferItems(store, 'l_a', 'l_b', keys, { move: false });
  assert.equal(copied.transferred, 2);
  assert.equal(findList(copied.store, 'l_a').items.length, 2, 'copying keeps the source');
  assert.deepEqual(findList(copied.store, 'l_b').items.map((item) => [item.text, item.count, item.firstAt, item.timestamp]), [
    ['A', 3, T1, T3],
    ['B', 1, T2, T2],
  ]);
  const moved = transferItems(store, 'l_a', 'l_b', new Set([historyKey({ format: 'QRCode', text: 'B' })]));
  assert.deepEqual(findList(moved.store, 'l_a').items.map((item) => item.text), ['A']);
  assert.deepEqual(transferItems(store, 'l_a', 'l_a', keys).transferred, 0);
  // Target full: what does not fit stays where it was.
  const items = Array.from({ length: LIMITS.items }, (_, i) => ({ format: 'QRCode', text: `N${i}`, timestamp: T0 }));
  const full = normalizeStore({ activeId: 'l_a', lists: [store.lists[0], { id: 'l_f', name: 'F', items }] }, T0);
  const partial = transferItems(full, 'l_a', 'l_f', keys);
  assert.deepEqual([partial.transferred, partial.skipped], [0, 2]);
  assert.equal(partial.store, full);
});

test('saved data is repaired: bad lists and codes dropped, duplicates merged away, active list checked', () => {
  const raw = {
    activeId: 'l_missing',
    lists: [
      { id: 'bad id!', name: 'X', items: [] },
      {
        id: 'l_a', name: '', items: [
          { format: 'QRCode', text: 'A', timestamp: T2, firstAt: T3, count: 2.5 },
          { format: 'QRCode', text: 'A', timestamp: T1 },
          { format: 'QRCode', text: 'B', timestamp: '03/12/2026' },
          { format: 'x'.repeat(101), text: 'C', timestamp: T1 },
          null,
        ],
      },
      { id: 'l_a', name: 'Doublon', items: [] },
    ],
  };
  const store = normalizeStore(raw, T0);
  assert.equal(store.activeId, 'l_a');
  assert.equal(store.lists.length, 1);
  assert.equal(store.lists[0].name, 'Liste 1');
  assert.deepEqual(store.lists[0].items.map(({ format, text, timestamp, firstAt, count }) => ({ format, text, timestamp, firstAt, count })), [{ format: 'QRCode', text: 'A', timestamp: T2, firstAt: T2, count: 1 }]);
  assert.match(store.lists[0].items[0].id, /^i_/);
  assert.equal(store.lists[0].items[0].captureMethod, 'legacy');
  assert.equal(normalizeStore({ lists: [] }, T0), null);
  assert.equal(normalizeStore('nope', T0), null);
});

test('the 1.5 history becomes Liste 1 with its reads, dates and order', () => {
  const records = [
    { format: 'QRCode', text: 'A', timestamp: T3, count: 4 },
    { format: 'DataMatrix', text: 'B', timestamp: T1, count: 1 },
    { format: 'QRCode', text: 'A', timestamp: T0, count: 9 },
    { format: 'QRCode', text: 'bad', timestamp: 'yesterday' },
    'junk',
  ];
  const store = migrateHistory(records, T3, { id: 'l_h' });
  assert.equal(store.activeId, 'l_h');
  assert.deepEqual(store.lists[0].items.map(({ format, text, timestamp, firstAt, count }) => ({ format, text, timestamp, firstAt, count })), [
    { format: 'QRCode', text: 'A', timestamp: T3, firstAt: T3, count: 4 },
    { format: 'DataMatrix', text: 'B', timestamp: T1, firstAt: T1, count: 1 },
  ]);
  assert.equal(store.lists[0].createdAt, T1);
  assert.equal(store.lists[0].updatedAt, T3);
  assert.deepEqual(migrateHistory('nothing', T0, { id: 'l_h' }).lists[0].items, []);
});

test('the journal keeps every read, newest first, at most 1 000', () => {
  const list = { id: 'l_a', name: 'Inventaire' };
  let journal = [];
  for (let i = 0; i < LIMITS.journal + 5; i += 1) {
    journal = appendJournal(journal, { format: 'QRCode', text: `R${i}`, list }, T1, { id: `j_${i}` }).journal;
  }
  assert.equal(journal.length, LIMITS.journal);
  assert.equal(journal[0].text, `R${LIMITS.journal + 4}`);
  assert.deepEqual(Object.keys(journal[0]).sort(), ['format', 'id', 'list', 'listId', 'text', 'timestamp']);
  assert.equal(removeJournalEntry(journal, 'j_1004').length, LIMITS.journal - 1);
  assert.equal(removeJournalEntry(journal, 'missing'), journal);
  assert.deepEqual(normalizeJournal([{ id: 'j_1', timestamp: T1, format: 'QRCode', text: 'A', listId: 'l_a', list: 'L' }, { id: 'j 2' }, 3]), [
    { id: 'j_1', timestamp: T1, format: 'QRCode', text: 'A', listId: 'l_a', list: 'L' },
  ]);
  assert.deepEqual(normalizeJournal('x'), []);
});

test('a ScanCam export imports back list by list, formulas and labels restored', () => {
  const rows = [
    { list: 'Inventaire', timestamp: T2, format: 'QRCode', text: '=1+1', count: 3 },
    { list: 'Inventaire', timestamp: T1, format: 'DataMatrix', text: 'AB01234567,ZZ123AA#ABF', count: 1 },
    { list: 'Réserve', timestamp: T3, format: 'Code128', text: 'ligne 1\nligne 2', count: 2 },
  ];
  const { drafts, skipped, rows: count } = readCodesCsv(toCsv(rows, { list: true, count: true }), T0);
  assert.equal(skipped, 0);
  assert.equal(count, 3);
  assert.deepEqual(drafts.map((draft) => [draft.name, draft.items.map((item) => [item.format, item.text, item.count, item.timestamp])]), [
    ['Inventaire', [['QRCode', '=1+1', 3, T2], ['DataMatrix', 'AB01234567,ZZ123AA#ABF', 1, T1]]],
    ['Réserve', [['Code128', 'ligne 1\nligne 2', 2, T3]]],
  ]);
  let store = createStore(T0, { id: 'l_a' });
  store = createList(store, 'Inventaire', T0, { id: 'l_b', activate: false }).store;
  const added = addLists(store, drafts, T0, { idFactory: ids });
  assert.deepEqual(added.created.map((list) => list.name), ['Inventaire (2)', 'Réserve']);
  assert.equal(added.store.activeId, 'l_a', 'an import does not change the active list');
});

test('a 1.5 export (no Liste, no Lectures) becomes one list named after the file', () => {
  const csv = toCsv([
    { timestamp: T1, format: 'QRCode', text: 'A' },
    { timestamp: T2, format: 'QRCode', text: 'A' },
    { timestamp: 'not a date', format: 'Inconnu', text: 'B' },
  ]);
  const { drafts } = readCodesCsv(csv, T3, { fileName: 'ScanCam-2026-12-03.csv' });
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].name, 'ScanCam-2026-12-03');
  assert.deepEqual(drafts[0].items.map((item) => [item.text, item.count, item.firstAt, item.timestamp]), [
    ['B', 1, T3, T3],
    ['A', 2, T1, T2],
  ]);
  assert.throws(() => readCodesCsv('Nom;Prix\r\nx;y\r\n', T0), /Contenu/u);
  // Comma-separated spreadsheet export, blank lines ignored.
  const comma = readCodesCsv('Format,Contenu\r\nQR code,"x,1"\r\n,\r\n', T0, { fileName: 'stock.csv' });
  assert.deepEqual(comma.drafts[0].items.map((item) => [item.format, item.text]), [['QRCode', 'x,1']]);
});

// v2 risks: human corrections, contexts, strict migration and collision handling.
import { editItem, setListContext, validateStore } from '../src/lists.js';
test('inventory corrections, raw extraction and capture method survive reread, normalization and undo', () => {
  let store = createStore(T0, { id: 'l_inventory' });
  store = setListContext(store, store.activeId, { state: 'En service', location: 'Salle A', equipmentType: 'PC', note: 'Lot initial' }, T0);
  const first = addRead(store, { text: 'S/N=0000123;P/N=O0I1', format: 'QRCode', ocrText: 'S/N 0000123' }, T1, { captureMethod: 'ocr' });
  assert.equal(first.item.serial, '0000123'); assert.equal(first.item.extracted.serial, '0000123'); assert.equal(first.item.captureMethod, 'ocr');
  store = editItem(first.store, first.list.id, first.item.id, { serial: '0000124', location: 'Salle B', note: "'Conserver" }, T2).store;
  const edited = store.lists[0].items[0], again = addRead(store, { text: first.item.text, format: first.item.format }, T3, { captureMethod: 'camera' });
  assert.equal(again.item.id, first.item.id); assert.equal(again.item.serial, '0000124'); assert.equal(again.item.extracted.serial, '0000123'); assert.equal(again.item.location, 'Salle B'); assert.equal(again.item.ocrText, 'S/N 0000123'); assert.equal(again.item.captureMethod, 'ocr'); assert.equal(again.item.count, 2);
  assert.deepEqual(validateStore(again.store, T3), again.store);
  assert.deepEqual(undoRead(again.store, again.undo).store.lists[0].items[0], edited);
  assert.equal(editItem(store, first.list.id, first.item.id, { serial: 123 }, T3).updated, false);
});
test('batch context applies only to new captures and serial collisions across contexts are warnings', () => {
  let store = createStore(T0, { id: 'l_a' });
  const first = addRead(store, { text: 'SN=001', format: 'QRCode' }, T1);
  store = setListContext(first.store, 'l_a', { location: 'Later' }, T2);
  assert.equal(store.lists[0].items[0].location, '');
  store = createList(store, 'B', T2, { id: 'l_b' }).store;
  const second = addRead(store, { text: 'serial=001', format: 'QRCode' }, T3);
  assert.equal(second.warnings.length, 1); assert.equal(second.warnings[0].listId, 'l_a');
  assert.equal(addRead(store, { text: 'X', format: 'QRCode' }, T3, { listId: 'deleted' }).reason, 'missing-list');
});
test('moving equal codes with different human metadata refuses the destructive merge', () => {
  let store = createStore(T0, { id: 'l_a' }); store = createList(store, 'B', T0, { id: 'l_b', activate: false }).store;
  const first = addRead(store, { text: 'X', format: 'QRCode' }, T1, { listId: 'l_a' });
  store = editItem(first.store, 'l_a', first.item.id, { note: 'Source note', location: 'A' }, T2).store;
  const second = addRead(store, { text: 'X', format: 'QRCode' }, T1, { listId: 'l_b' });
  store = editItem(second.store, 'l_b', second.item.id, { note: 'Target note', location: 'B' }, T2).store;
  const result = transferItems(store, 'l_a', 'l_b', new Set([historyKey(first.item)]));
  assert.equal(result.store, store); assert.equal(result.transferred, 0); assert.equal(result.conflicts.length, 1);
  assert.equal(store.lists[0].items[0].note, 'Source note'); assert.equal(store.lists[1].items[0].note, 'Target note');
});
test('strict v2 loading refuses unknown properties rather than stripping them', () => {
  const store = addRead(createStore(T0), { text: 'X', format: 'QRCode' }, T1).store;
  const future = structuredClone(store); future.lists[0].items[0].unknownImportantField = 'retain';
  assert.throws(() => validateStore(future, T1), /propriété/);
  assert.throws(() => validateStore({ ...store, version: 3 }, T1), /Version/);
});
test('marked CSV roundtrip preserves literal apostrophes, formula prefixes and manually corrected fields', () => {
  const texts = ['00000123', '1234567890123456789012345', '1E10', '01-02', 'O0I1', "'", "'=1+1", "''literal", '=1+1', 'à;"\t\nligne'];
  const rows = texts.map((text) => ({ text, format: 'QRCode', timestamp: T1, serial: '00012', product: 'O0I1', state: 'État', location: 'Étage', equipmentType: 'PC', note: "'=note", count: 2 }));
  const imported = readCodesCsv(toCsv(rows, { count: true }), T2);
  assert.equal(imported.skipped, 0);
  assert.deepEqual(imported.drafts[0].items.map((item) => item.text), texts);
  for (const item of imported.drafts[0].items) { assert.equal(item.serial, '00012'); assert.equal(item.product, 'O0I1'); assert.equal(item.note, "'=note"); assert.equal(item.count, 2); }
});
test('CSV import over capacity is refused as one batch instead of silently importing a prefix', () => {
  const store = createStore(T0), drafts = [{ name: 'Too many', items: Array.from({ length: LIMITS.items + 1 }, (_, i) => ({ text: `${i}`, format: 'Code128', timestamp: T1 })) }];
  const added = addLists(store, drafts, T2);
  assert.equal(added.store, store); assert.equal(added.created.length, 0); assert.equal(added.reason, 'limit');
});

test('undo refuses a stale token after a human edit instead of deleting the correction', () => {
  const captured = addRead(createStore(T0, { id: 'l_a' }), { text: 'X', format: 'QRCode' }, T1);
  const edited = editItem(captured.store, 'l_a', captured.item.id, { note: 'Do not lose this' }, T2).store;
  const back = undoRead(edited, captured.undo);
  assert.equal(back.undone, false); assert.equal(back.reason, 'changed-since-read'); assert.equal(back.store, edited);
});
test('a restored journal above the usual retention limit is preserved on the next capture', () => {
  const journal = Array.from({ length: 1005 }, (_, i) => ({ id: `j_old${i}`, timestamp: T0, format: 'Code128', text: `${i}`, listId: 'l_a', list: 'A' }));
  const next = appendJournal(journal, { format: 'Code128', text: 'new', list: { id: 'l_a', name: 'A' } }, T1);
  assert.equal(next.journal.length, 1006); assert.deepEqual(next.journal.slice(1), journal);
});

import { addReadBatch } from '../src/lists.js';
test('trial CSV replacement of an empty starter activates the newly imported list', () => {
  const before = createStore(T0, { id: 'l_a' }), draft = readCodesCsv('Contenu;Format\n000123;Code128\n', T1).drafts;
  const added = addLists({ ...before, activeId: null, lists: [] }, draft, T1, { idFactory: () => 'l_import' });
  assert.equal(added.store.activeId, 'l_import'); assert.deepEqual(validateStore(added.store, T1), added.store);
});
test('batch image collection is all-or-none on invalid data and technical overflow', () => {
  const before = createStore(T0, { id: 'l_a' }), journal = [];
  const invalid = addReadBatch(before, journal, [{ text: 'Good', format: 'QRCode' }, { text: 123, format: 'QRCode' }], T1);
  assert.equal(invalid.added, false); assert.equal(invalid.store, before); assert.equal(invalid.journal, journal); assert.equal(invalid.steps.length, 0);
  const full = normalizeStore({ version: 1, activeId: 'l_a', lists: [{ id: 'l_a', name: 'Almost full', items: Array.from({ length: LIMITS.items - 1 }, (_, i) => ({ text: `${i}`, format: 'Code128', timestamp: T0 })) }] }, T0);
  const overflow = addReadBatch(full, journal, [{ text: 'A', format: 'Code128' }, { text: 'B', format: 'Code128' }], T1);
  assert.equal(overflow.added, false); assert.equal(overflow.reason, 'full'); assert.equal(overflow.store, full); assert.equal(overflow.journal, journal);
});
test('valid batch retains metadata and records every read in one proposed state', () => {
  const before = createStore(T0, { id: 'l_a' }), batch = addReadBatch(before, [], [{ text: 'SN=001', format: 'QRCode' }, { text: 'SN=001', format: 'QRCode' }, { text: 'B', format: 'Code128' }], T1);
  assert.equal(batch.added, true); assert.equal(batch.steps.length, 3); assert.equal(batch.store.lists[0].items.length, 2); assert.equal(batch.journal.length, 3);
  assert.equal(batch.store.lists[0].items[1].count, 2); assert.equal(batch.store.lists[0].items[1].serial, '001'); assert.equal(batch.store.lists[0].items[1].captureMethod, 'image');
  assert.deepEqual(validateStore(batch.store, T1), batch.store);
});

test('retyping an existing raw code with different explicit metadata warns without silently replacing the fiche', () => {
  const first = addRead(createStore(T0, { id: 'l_a' }), { text: 'X', format: 'Text', serial: '0001', product: 'REF-A' }, T1);
  const again = addRead(first.store, { text: 'X', format: 'Text', serial: '0002', product: 'REF-A' }, T2);
  assert.equal(again.item.serial, '0001'); assert.equal(again.item.count, 2);
  assert.deepEqual(again.warnings.find((warning) => warning.kind === 'existing-metadata-preserved')?.fields, ['serial']);
});
