/**
 * One atomic localStorage value contains lists and journal. setItem() either
 * replaces the complete value or throws. Callers must commit before announcing
 * a successful persistent change; errors are never translated into an empty DB.
 * Legacy keys are kept untouched for recovery/rollback, together with a raw copy.
 */
import { createStore, migrateHistory, validateJournal, validateStore } from './lists.js';

export const STORAGE_KEYS = Object.freeze({ workspace: 'scancam.workspace.v2', migration: 'scancam.migration.original.v1', lists: 'scancam.lists.v1', journal: 'scancam.journal.v1', history: 'scanlibre.history.v1', recovery: 'scancam.recovery.original.v1', preferences: 'scanlibre.preferences.v1' });
const FORMAT = 'scancam-workspace';
function parse(source, label) { try { return JSON.parse(source); } catch { throw new Error(`${label} illisible : la copie originale reste conservée.`); } }
function envelope(value, now, legacyEligible) { return { format: FORMAT, version: 2, savedAt: now, legacyEligible: legacyEligible === true, store: value.store, journal: value.journal }; }
export function createPersistence(storage) {
  let blocked = false, legacyEligible = false, lastSerialized = null;
  function read(key) { return storage.getItem(key); }
  function load(now) {
    let recoveredStore = null, recoveredJournal = [];
    try {
      const existing = read(STORAGE_KEYS.workspace);
      if (existing !== null) {
        const raw = parse(existing, 'L’espace de travail');
        if (raw?.format !== FORMAT || raw.version !== 2) throw new Error('Version de stockage inconnue : modification bloquée pour conserver les données.');
        const store = validateStore(raw.store, now); recoveredStore = store;
        const journal = validateJournal(raw.journal); recoveredJournal = journal;
        legacyEligible = raw.legacyEligible === true; lastSerialized = existing; blocked = false;
        return { store, journal, legacyEligible, blocked: false, error: null };
      }
      const originals = { lists: read(STORAGE_KEYS.lists), journal: read(STORAGE_KEYS.journal), history: read(STORAGE_KEYS.history), preferences: read(STORAGE_KEYS.preferences) };
      let store, journal = [];
      legacyEligible = originals.lists !== null || originals.history !== null || originals.preferences !== null;
      if (originals.lists !== null) store = validateStore(parse(originals.lists, 'Les anciennes listes'), now);
      else if (originals.history !== null) {
        const records = parse(originals.history, 'L’ancien historique');
        if (!Array.isArray(records)) throw new Error('L’ancien historique n’est pas un tableau : migration interrompue.');
        store = migrateHistory(records, now, { id: 'l_legacy_history' });
        validateStore({ version: 1, activeId: store.activeId, lists: [{ ...store.lists[0], items: records }] }, now);
        if (store.lists[0].items.length !== records.length) throw new Error('L’ancien historique contient des entrées invalides ou dupliquées : migration interrompue pour préserver l’original.');
      } else store = createStore(now);
      recoveredStore = store;
      if (originals.journal !== null) journal = validateJournal(parse(originals.journal, 'L’ancien journal'));
      recoveredStore = store; recoveredJournal = journal;
      if (legacyEligible || originals.journal !== null) {
        const prior = read(STORAGE_KEYS.migration);
        if (prior === null) storage.setItem(STORAGE_KEYS.migration, JSON.stringify({ format: 'scancam-migration-original', version: 1, savedAt: now, originals }));
        else if (parse(prior, 'La copie de migration')?.format !== 'scancam-migration-original') throw new Error('Une copie de migration non reconnue existe déjà : elle reste conservée.');
      }
      // Initial setup and migration commit only after the entire state validates.
      const serialized = JSON.stringify(envelope({ store, journal }, now, legacyEligible));
      storage.setItem(STORAGE_KEYS.workspace, serialized);
      lastSerialized = serialized; blocked = false;
      return { store, journal, legacyEligible, blocked: false, error: null };
    } catch (error) {
      blocked = true;
      return { store: recoveredStore, journal: recoveredJournal, legacyEligible, blocked: true, error: error instanceof Error ? error : new Error('Stockage inaccessible.') };
    }
  }
  function commit(value, now = new Date().toISOString()) {
    if (blocked) throw new Error('Le stockage est bloqué : exporte la copie originale avant toute réparation.');
    const store = validateStore(value.store, now), journal = validateJournal(value.journal);
    const serialized = JSON.stringify(envelope({ store, journal }, now, legacyEligible));
    // Detect another window's write before replacing it. The caller can reload
    // and reconcile rather than silently overwrite the other window's work.
    const current = read(STORAGE_KEYS.workspace);
    if (lastSerialized !== null && current !== lastSerialized) throw new Error('Les données ont changé dans une autre fenêtre. Recharge avant de continuer.');
    storage.setItem(STORAGE_KEYS.workspace, serialized);
    lastSerialized = serialized;
    return { store, journal };
  }
  function exportRaw() {
    const copies = {};
    for (const [name, key] of Object.entries(STORAGE_KEYS)) copies[name] = read(key);
    return JSON.stringify({ format: 'scancam-storage-recovery', version: 1, copies }, null, 2);
  }
  function recover(value, now = new Date().toISOString(), { previous } = {}) {
    const liveState = previous ? { store: validateStore(previous.store, now), journal: validateJournal(previous.journal) } : null;
    const store = validateStore(value.store, now), journal = validateJournal(value.journal);
    const originals = {};
    for (const [name, key] of Object.entries(STORAGE_KEYS)) if (name !== 'recovery') originals[name] = read(key);
    const priorText = read(STORAGE_KEYS.recovery);
    const prior = priorText === null ? { format: 'scancam-recovery-original', version: 1, snapshots: [] } : parse(priorText, 'La copie de récupération');
    if (prior?.format !== 'scancam-recovery-original' || prior.version !== 1 || !Array.isArray(prior.snapshots)) throw new Error('La copie de récupération existante est inconnue et reste conservée.');
    const last = prior.snapshots.at(-1);
    if (JSON.stringify(last?.originals) !== JSON.stringify(originals) || JSON.stringify(last?.liveState ?? null) !== JSON.stringify(liveState)) prior.snapshots.push({ savedAt: now, originals, ...(liveState ? { liveState } : {}) });
    storage.setItem(STORAGE_KEYS.recovery, JSON.stringify(prior));
    const serialized = JSON.stringify(envelope({ store, journal }, now, legacyEligible));
    storage.setItem(STORAGE_KEYS.workspace, serialized);
    lastSerialized = serialized; blocked = false;
    return { store, journal };
  }
  function clear() {
    // Explicit user memory opt-out only; migration recovery is intentionally kept.
    for (const key of [STORAGE_KEYS.workspace, STORAGE_KEYS.lists, STORAGE_KEYS.journal, STORAGE_KEYS.history]) storage.removeItem(key);
    lastSerialized = null;
  }
  return Object.freeze({ load, commit, recover, clear, exportRaw, get blocked() { return blocked; } });
}
