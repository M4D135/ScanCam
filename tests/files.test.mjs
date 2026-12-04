import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import { toXlsx, createBackup, parseBackup, previewRestore, restoreBackup, FILE_LIMITS } from '../src/files.js';
import { createStore, addRead, appendJournal, editItem } from '../src/lists.js';
const T0 = '2026-12-04T10:00:00.000Z', T1 = '2026-12-04T10:01:00.000Z';
const payloads = ['00000123', '1234567890123456789012345', '1E10', '01-02', 'O0I1', "'initial", "'=1+1", '=SUM(A1:A2)', '+1', '-1', '@A1', 'Àé;"quoted"\tline\nnext\r\nlast', ' emoji 🔎 '];
function state(text = '00000123') {
  const step = addRead(createStore(T0, { id: 'l_a' }), { text, format: 'Code128', serial: '0000456', ocrText: 'S/N 0000456' }, T1, { captureMethod: 'ocr' });
  const store = editItem(step.store, step.list.id, step.item.id, { note: 'Équipement; test', location: 'Salle 2', product: 'O0I1' }, T1).store;
  return { store, journal: appendJournal([], { ...step.item, item: step.item, list: step.list }, T1, { id: 'j_a' }).journal, preferences: { theme: 'dark', keepHistory: true } };
}
function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), end = bytes.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50, 'ZIP central directory end');
  let offset = view.getUint32(end + 16, true), entries = {};
  for (let i = 0; i < view.getUint16(end + 10, true); i += 1) {
    assert.equal(view.getUint32(offset, true), 0x02014b50);
    const nameSize = view.getUint16(offset + 28, true), extra = view.getUint16(offset + 30, true), comment = view.getUint16(offset + 32, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameSize));
    const local = view.getUint32(offset + 42, true), size = view.getUint32(offset + 24, true);
    assert.equal(view.getUint32(local, true), 0x04034b50); assert.equal(view.getUint16(local + 8, true), 0);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true), content = bytes.subarray(start, start + size);
    assert.equal(crc32(content), view.getUint32(offset + 16, true), `CRC ${name}`);
    entries[name] = new TextDecoder().decode(content); offset += 46 + nameSize + extra + comment;
  }
  return entries;
}
function decodeXml(text) { return text.replaceAll('&#13;', '\r').replaceAll('&quot;', '"').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&'); }

test('real XLSX is a complete valid ZIP with text identifiers and no scanned formula nodes', () => {
  const bytes = toXlsx(payloads.map((text) => ({ text, serial: '0000', product: '1234567890123456789012345', format: 'Code128', timestamp: T1, count: 3 })));
  assert.ok(bytes instanceof Uint8Array); assert.equal(new TextDecoder().decode(bytes.subarray(0, 2)), 'PK');
  const files = unzip(bytes);
  for (const required of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/worksheets/sheet1.xml', 'xl/styles.xml']) assert.ok(files[required]);
  const sheet = files['xl/worksheets/sheet1.xml']; assert.equal(/<f(?:\s|>)/u.test(sheet), false);
  const strings = [...files['xl/sharedStrings.xml'].matchAll(/<si><t xml:space="preserve">([\s\S]*?)<\/t><\/si>/gu)].map((match) => decodeXml(match[1]));
  const content = [...sheet.matchAll(/<c r="E\d+" s="\d+" t="s"><v>(\d+)<\/v><\/c>/gu)].map((match) => strings[Number(match[1])]);
  assert.deepEqual(content, ['Contenu', ...payloads]);
  assert.ok(sheet.includes('<c r="H2" t="n"><v>3</v></c>'));
  for (const [address, value] of [['F2', '0000'], ['G2', '1234567890123456789012345']]) {
    const match = sheet.match(new RegExp(`<c r="${address}" s="2" t="s"><v>(\\d+)</v></c>`, 'u'));
    assert.ok(match); assert.equal(strings[Number(match[1])], value);
  }
});
test('XLSX refuses unrepresentable or over-limit cells without silent truncation', () => {
  assert.throws(() => toXlsx([{ text: 'a'.repeat(FILE_LIMITS.cellCharacters + 1) }]), /32 767/);
  assert.throws(() => toXlsx([{ text: '\n'.repeat(254) }]), /253/);
  assert.throws(() => toXlsx([{ text: 'nul\u0000data' }]), /incompatibles/);
  assert.throws(() => toXlsx([{ text: '\uD800' }]), /incompatibles/);
});
test('complete backup survives JSON reopen exactly including human corrections, contexts and journal snapshots', () => {
  const original = state(), restored = parseBackup(createBackup(original, T1), T1);
  assert.deepEqual(restored.store, original.store); assert.deepEqual(restored.journal, original.journal); assert.deepEqual(restored.preferences, original.preferences);
  assert.equal(restored.store.lists[0].items[0].corrections.product, 'O0I1');
  const control = state('nul\u0000data'); assert.equal(parseBackup(createBackup(control, T1), T1).store.lists[0].items[0].text, 'nul\u0000data');
});
test('backup validation refuses future formats, unknown fields and corrupt rows before any mutation', () => {
  const original = state(), before = JSON.stringify(original), raw = JSON.parse(createBackup(original, T1));
  for (const modified of [{ ...raw, version: 2 }, { ...raw, schemaVersion: 999 }, { ...raw, journal: [{ id: 'bad' }] }]) assert.throws(() => parseBackup(JSON.stringify(modified), T1));
  raw.store.lists[0].items[0].futureData = 'important'; assert.throws(() => parseBackup(JSON.stringify(raw), T1), /propriété/);
  assert.equal(JSON.stringify(original), before);
});
test('restore previews replacements, preserves IDs on replacement and appends contexts on merge without destructive combining', () => {
  const current = state('Current'), original = state('Incoming'), backup = parseBackup(createBackup(original, T1), T1), before = JSON.stringify(current);
  const preview = previewRestore(current, backup); assert.deepEqual([preview.incomingCodes, preview.replacedCodes, preview.resultingCodes], [1, 1, 1]);
  const replaced = restoreBackup(current, backup); assert.deepEqual(replaced.store, original.store); assert.equal(replaced.journal.length, 1);
  let n = 0;
  const merged = restoreBackup(current, backup, { mode: 'merge', now: T1, idFactory: (prefix) => `${prefix}_merged${++n}` });
  assert.equal(merged.store.lists.length, 2); assert.equal(merged.store.lists[1].name, 'Liste 1 (2)'); assert.equal(merged.store.activeId, current.store.activeId);
  assert.notEqual(merged.store.lists[0].id, merged.store.lists[1].id); assert.equal(merged.journal.length, 2); assert.equal(new Set(merged.journal.map((entry) => entry.id)).size, 2);
  const addedJournal = merged.journal.find((entry) => entry.text === 'Incoming'); assert.equal(addedJournal.listId, merged.store.lists[1].id);
  assert.equal(JSON.stringify(current), before);
});
test('restoring above a technical add limit remains consultable/exportable and never discards rows', () => {
  const original = state(); original.store.lists[0].items = Array.from({ length: 2001 }, (_, index) => ({ ...original.store.lists[0].items[0], id: `i_${index}`, text: `${index}` }));
  const backup = parseBackup(createBackup(original, T1), T1), current = state();
  assert.equal(previewRestore(current, backup).exceedsTechnicalLimits, true);
  assert.equal(restoreBackup(current, backup).store.lists[0].items.length, 2001);
});
