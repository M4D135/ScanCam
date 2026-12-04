/** Native editions alone apply the introductory quota. This is product policy,
 * never purchase verification: only the native Store bridge supplies rights. */
export const DISCOVERY = Object.freeze({ lists: 1, codes: 30 });
export const PURCHASE_STATES = Object.freeze(['discovery', 'purchasing', 'pending', 'purchased', 'cancelled', 'unavailable', 'revoked']);

export function normalizeEntitlement(value) {
  const knownState = PURCHASE_STATES.includes(value?.state);
  const state = knownState ? value.state : 'unavailable';
  const source = ['store', 'legacy', 'none'].includes(value?.source) ? value.source : 'none';
  const owned = knownState && value?.owned === true && source !== 'none' &&
    (state === 'purchased' || state === 'unavailable' || (source === 'legacy' && state === 'discovery'));
  return Object.freeze({ state, source: owned ? source : 'none', owned,
    price: typeof value?.price === 'string' && value.price.length <= 80 ? value.price : '' });
}

export function discoveryApplies(capabilities, entitlement) {
  // A v2 native host that cannot answer stays restricted; the free browser has
  // an explicit free capability supplied by boot(), never a stored purchase.
  return capabilities?.edition !== 'free' && !normalizeEntitlement(entitlement).owned;
}

export function codeKey(item) { return JSON.stringify([item?.format || item?.symbology || 'Inconnu', item?.text ?? '']); }
export function inventorySize(store) {
  const lists = Array.isArray(store?.lists) ? store.lists : [];
  return { lists: lists.length, codes: new Set(lists.flatMap((list) => list.items.map(codeKey))).size };
}

export function checkAddition(store, listId, item, { capabilities, entitlement } = {}) {
  const list = store?.lists?.find((entry) => entry.id === listId);
  if (!list) return { allowed: false, reason: 'missing-list' };
  if (list.items.some((entry) => codeKey(entry) === codeKey(item))) return { allowed: true, repeat: true };
  if (!discoveryApplies(capabilities, entitlement)) return { allowed: true };
  const size = inventorySize(store);
  // A restored over-quota backup remains readable/exportable; only new adds stop.
  if (size.lists > DISCOVERY.lists || size.codes >= DISCOVERY.codes) return { allowed: false, reason: 'discovery-quota' };
  return { allowed: true };
}

export function checkProposedStore(current, proposed, { capabilities, entitlement, restore = false } = {}) {
  if (restore || !discoveryApplies(capabilities, entitlement)) return { allowed: true };
  const size = inventorySize(proposed);
  if (size.lists <= DISCOVERY.lists && size.codes <= DISCOVERY.codes) return { allowed: true };
  // Deletions and edits remain possible above quota, but a transfer cannot
  // smuggle a new context/list into discovery or turn an export into a paywall.
  const previous = inventorySize(current);
  const oldKeys = new Set(current.lists.flatMap((list) => list.items.map(codeKey)));
  const containsNew = proposed.lists.some((list) => list.items.some((item) => !oldKeys.has(codeKey(item))));
  const oldLists = new Set(current.lists.map((list) => list.id));
  if (!containsNew && !proposed.lists.some((list) => !oldLists.has(list.id)) && size.lists <= previous.lists && size.codes <= previous.codes) {
    return { allowed: true };
  }
  return { allowed: false, reason: 'discovery-quota' };
}
