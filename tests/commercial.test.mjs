import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAddition, checkProposedStore, discoveryApplies, normalizeEntitlement } from '../src/commercial.js';
import { captureContext, captureIsCurrent } from '../src/capture-session.js';

const trial = { capabilities: { edition: 'store' }, entitlement: { state: 'discovery', source: 'none', owned: false } };
function store(count = 30) { return { activeId: 'one', lists: [{ id: 'one', items: Array.from({ length: count }, (_, i) => ({ format: 'QR', text: String(i) })) }] }; }

test('discovery allows real repeats, deletion frees space, and code 31 is refused', () => {
  assert.equal(checkAddition(store(), 'one', { format: 'QR', text: '30' }, trial).allowed, false);
  assert.equal(checkAddition(store(), 'one', { format: 'QR', text: '0' }, trial).allowed, true);
  assert.equal(checkAddition(store(29), 'one', { format: 'QR', text: '30' }, trial).allowed, true);
  assert.equal(checkAddition(store(), 'missing', { text: 'x' }, trial).allowed, false);
});

test('restoring an over-quota backup keeps data available and stops only additions', () => {
  const large = store(70);
  assert.equal(checkProposedStore(store(), large, { ...trial, restore: true }).allowed, true);
  assert.equal(checkAddition(large, 'one', { format: 'QR', text: '69' }, trial).allowed, true);
  assert.equal(checkAddition(large, 'one', { format: 'QR', text: 'new' }, trial).allowed, false);
  assert.equal(checkProposedStore(large, store(60), trial).allowed, true);
  assert.equal(checkProposedStore(large, store(71), trial).allowed, false);
});

test('native pending/revoked/unknown is not a purchase and web remains free', () => {
  for (const state of ['pending', 'purchasing', 'cancelled', 'revoked', 'invalid']) {
    assert.equal(normalizeEntitlement({ state, owned: true, source: 'store' }).owned, false);
  }
  assert.equal(normalizeEntitlement({ state: 'purchased', owned: true, source: 'none' }).owned, false);
  assert.equal(discoveryApplies({ edition: 'free' }, null), false);
  assert.equal(discoveryApplies(undefined, undefined), true);
  assert.equal(discoveryApplies({ edition: 'store' }, { state: 'purchased', source: 'store', owned: true }), false);
});

test('adding a second list or an imported batch over quota is rejected before mutation', () => {
  const before = store(10);
  const next = structuredClone(before);
  next.lists.push({ id: 'two', items: [] });
  assert.equal(checkProposedStore(before, next, trial).allowed, false);
  assert.equal(checkProposedStore(before, store(31), trial).allowed, false);
  assert.equal(before.lists.length, 1);
  assert.equal(checkProposedStore(before, store(31), { capabilities: { edition: 'free' } }).allowed, true);
});

test('a native verified right survives an unavailable catalogue without inventing rights', () => {
  for (const source of ['store', 'legacy']) {
    const right = { state: 'unavailable', source, owned: true };
    assert.equal(normalizeEntitlement(right).owned, true);
    assert.equal(discoveryApplies({ edition: 'store' }, right), false);
  }
  assert.equal(normalizeEntitlement({ state: 'unavailable', source: 'none', owned: true }).owned, false);
  assert.equal(normalizeEntitlement({ state: 'unavailable', source: 'store', owned: false }).owned, false);
});

test('embedded delimiters cannot collide to undercount trial inventory', () => {
  const data = store(29);
  data.lists[0].items.push({ format: 'QR\0X', text: 'value' });
  assert.equal(checkAddition(data, 'one', { format: 'QR', text: 'X\0value' }, trial).allowed, false);
});

test('a late decode never follows a new list, camera, image batch or revision', () => {
  const state = { store: store(), detectionRevision: 4, cameraToken: 2, imageToken: 3 };
  const context = captureContext(state);
  assert.equal(captureIsCurrent(state, context), true);
  for (const next of [
    { ...state, store: { ...state.store, activeId: 'two' } },
    { ...state, detectionRevision: 5 }, { ...state, cameraToken: 3 },
  ]) assert.equal(captureIsCurrent(next, context), false);
  assert.equal(captureIsCurrent({ ...state, imageToken: 4 }, context, 'image'), false);
});

test('explicit text and file OCR capture survives camera release but stays bound to its list and revision', () => {
  const state = { store: store(), detectionRevision: 7, cameraToken: 2, imageToken: 3 };
  const context = captureContext(state);
  const cameraReleased = { ...state, cameraToken: 3 };
  assert.equal(captureIsCurrent(cameraReleased, context, 'text'), true, 'explicit text input does not require the camera to remain open');
  assert.equal(captureIsCurrent(cameraReleased, context, 'camera'), false, 'a decoded camera frame still requires its original camera');
  assert.equal(captureIsCurrent({ ...cameraReleased, imageToken: 4 }, context, 'text'), true, 'file OCR is not a barcode-image import job');
  assert.equal(captureIsCurrent({ ...cameraReleased, detectionRevision: 8 }, context, 'text'), false);
  assert.equal(captureIsCurrent({ ...cameraReleased, store: { ...state.store, activeId: 'other' } }, context, 'text'), false);
});
