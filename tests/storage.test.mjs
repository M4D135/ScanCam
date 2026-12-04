import test from 'node:test';
import assert from 'node:assert/strict';
import { createPersistence, STORAGE_KEYS } from '../src/storage.js';
import { addRead, appendJournal, createStore } from '../src/lists.js';
const T0 = '2026-12-04T10:00:00.000Z', T1 = '2026-12-04T10:01:00.000Z';
function memory(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { values, failRead: false, failWriteKey: '', getItem(key) { if (this.failRead) throw new Error('Access denied'); return values.get(key) ?? null; }, setItem(key, value) { if (this.failWriteKey === '*' || this.failWriteKey === key) throw new Error('QuotaExceededError'); values.set(key, value); }, removeItem(key) { values.delete(key); } };
}
function legacy() { return { version: 1, activeId: 'l_old', lists: [{ id: 'l_old', name: 'Stock', createdAt: T0, updatedAt: T0, items: [{ text: '000123', format: 'Code128', timestamp: T0, firstAt: T0, count: 2 }] }] }; }
function readState(store, journal = []) { const step = addRead(store, { text: '001234567890123456789012345', format: 'Code128' }, T1); return { store: step.store, journal: appendJournal(journal, { ...step.item, item: step.item, list: step.list }, T1).journal }; }

test('migration preserves exact originals and is idempotent including stable item IDs', () => {
  const raw = JSON.stringify(legacy()), storage = memory({ [STORAGE_KEYS.lists]: raw, [STORAGE_KEYS.journal]: '[]' });
  const first = createPersistence(storage).load(T1);
  assert.equal(first.blocked, false); assert.equal(first.legacyEligible, true); assert.equal(first.store.version, 2);
  assert.equal(storage.getItem(STORAGE_KEYS.lists), raw);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEYS.migration)).originals.lists, raw);
  const second = createPersistence(storage).load(T1);
  assert.deepEqual(second.store, first.store);
  storage.removeItem(STORAGE_KEYS.workspace);
  assert.deepEqual(createPersistence(storage).load(T1).store, first.store);
});
test('lists, read counter and journal commit together; disk failure preserves prior committed state', () => {
  const storage = memory(), persistence = createPersistence(storage), initial = persistence.load(T0), next = readState(initial.store);
  const before = storage.getItem(STORAGE_KEYS.workspace);
  storage.failWriteKey = STORAGE_KEYS.workspace;
  assert.throws(() => persistence.commit(next, T1), /Quota/);
  assert.equal(storage.getItem(STORAGE_KEYS.workspace), before);
  storage.failWriteKey = ''; persistence.commit(next, T1);
  const reopened = createPersistence(storage).load(T1);
  assert.equal(reopened.journal[0].snapshot.text, next.store.lists[0].items[0].text);
  assert.equal(reopened.store.lists[0].items.length, 1);
});
test('failed migration retains originals and offers validated data read-only without creating a blank DB', () => {
  const raw = JSON.stringify(legacy()), storage = memory({ [STORAGE_KEYS.lists]: raw });
  storage.failWriteKey = STORAGE_KEYS.workspace;
  const persistence = createPersistence(storage), loaded = persistence.load(T1);
  assert.equal(loaded.blocked, true); assert.equal(loaded.store.lists[0].items[0].text, '000123');
  assert.equal(storage.getItem(STORAGE_KEYS.lists), raw); assert.equal(storage.getItem(STORAGE_KEYS.workspace), null);
  assert.throws(() => persistence.commit({ store: loaded.store, journal: [] }, T1), /bloqué/);
});
test('corrupt data, future schema and access failure never silently become empty persisted data', () => {
  for (const raw of ['{broken', JSON.stringify({ ...legacy(), version: 999 }), JSON.stringify({ ...legacy(), lists: [] })]) {
    const storage = memory({ [STORAGE_KEYS.lists]: raw }), loaded = createPersistence(storage).load(T1);
    assert.equal(loaded.blocked, true); assert.equal(loaded.store, null);
    assert.equal(storage.getItem(STORAGE_KEYS.lists), raw); assert.equal(storage.getItem(STORAGE_KEYS.workspace), null);
  }
  const storage = memory(); storage.failRead = true;
  assert.equal(createPersistence(storage).load(T1).blocked, true); assert.equal(storage.values.size, 0);
});
test('normalization never drops oversized legacy lists during migration', () => {
  const raw = legacy(); raw.lists[0].items = Array.from({ length: 2005 }, (_, i) => ({ text: `${i}`, format: 'Code128', timestamp: T0, count: 1 }));
  const loaded = createPersistence(memory({ [STORAGE_KEYS.lists]: JSON.stringify(raw) })).load(T1);
  assert.equal(loaded.blocked, false); assert.equal(loaded.store.lists[0].items.length, 2005);
});
test('malformed legacy records fail without repair that loses a row', () => {
  const raw = legacy(); raw.lists[0].items.push({ text: 'bad', format: 'Code128', timestamp: 'yesterday' });
  const storage = memory({ [STORAGE_KEYS.lists]: JSON.stringify(raw) });
  assert.equal(createPersistence(storage).load(T1).blocked, true); assert.equal(storage.getItem(STORAGE_KEYS.workspace), null);
});
test('another window writing is detected and its state is not overwritten', () => {
  const storage = memory(), first = createPersistence(storage), initial = first.load(T0), second = createPersistence(storage);
  second.load(T0); second.commit(readState(initial.store), T1);
  const other = storage.getItem(STORAGE_KEYS.workspace);
  assert.throws(() => first.commit(initial, T1), /autre fenêtre/); assert.equal(storage.getItem(STORAGE_KEYS.workspace), other);
});
test('explicit recovery persists malformed originals first and refuses if that copy cannot be written', () => {
  const storage = memory({ [STORAGE_KEYS.workspace]: '{broken' }), persistence = createPersistence(storage);
  assert.equal(persistence.load(T0).blocked, true);
  const restored = { store: createStore(T0, { id: 'l_restore' }), journal: [] };
  storage.failWriteKey = STORAGE_KEYS.recovery;
  assert.throws(() => persistence.recover(restored, T1), /Quota/); assert.equal(storage.getItem(STORAGE_KEYS.workspace), '{broken');
  storage.failWriteKey = ''; persistence.recover(restored, T1);
  assert.equal(persistence.blocked, false);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEYS.recovery)).snapshots[0].originals.workspace, '{broken');
  assert.equal(createPersistence(storage).load(T1).store.activeId, 'l_restore');
});

test('out-of-range counters in pre-list history block migration instead of being silently clamped', () => {
  for (const count of [1.5, 0, -1, 1000001, '12']) {
    const source = JSON.stringify([{ text: 'X', format: 'Code128', timestamp: T0, count }]);
    const storage = memory({ [STORAGE_KEYS.history]: source });
    assert.equal(createPersistence(storage).load(T1).blocked, true);
    assert.equal(storage.getItem(STORAGE_KEYS.workspace), null); assert.equal(storage.getItem(STORAGE_KEYS.history), source);
  }
});
test('journal snapshot mismatches and unknown properties block writes without changing committed data', () => {
  const storage = memory(), persistence = createPersistence(storage), initial = persistence.load(T0), next = readState(initial.store);
  const before = storage.getItem(STORAGE_KEYS.workspace);
  next.journal[0].snapshot.unknownImportantData = 'keep';
  assert.throws(() => persistence.commit(next, T1), /journal/i); assert.equal(storage.getItem(STORAGE_KEYS.workspace), before);
  delete next.journal[0].snapshot.unknownImportantData; next.journal[0].snapshot.text = 'Different';
  assert.throws(() => persistence.commit(next, T1), /journal/i); assert.equal(storage.getItem(STORAGE_KEYS.workspace), before);
});

test('explicit restore preserves live session-only captures in addition to original storage', () => {
  const storage = memory(), persistence = createPersistence(storage), initial = persistence.load(T0);
  const previous = readState(initial.store), restored = { store: createStore(T1, { id: 'l_restore' }), journal: [] };
  persistence.recover(restored, T1, { previous });
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEYS.recovery)).snapshots[0];
  assert.deepEqual(snapshot.liveState, previous);
  assert.equal(JSON.parse(snapshot.originals.workspace).store.lists[0].items.length, 0);
  assert.equal(createPersistence(storage).load(T1).store.activeId, 'l_restore');
});
