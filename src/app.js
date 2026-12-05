import decoderSource from 'scancam:decode-worker';
import { createDecoderClient } from './decoder-client.js';
import { getScanRegion } from './scan-region.js';
import { buildVideoConstraints, createCameraController } from './camera.js';
import { parseLabelFields, safeHttpUrl, formatLabel, toCsv } from './core.js';
import { normalizeVolume, playScanBeep, primeAudio, startKeepAlive } from './sound.js';
import { createWorkspaceUI } from './ui.js';
import { historyKey, reconcileHistorySelection, selectVisibleHistory, partitionHistorySelection, paginateHistory } from './history.js';
import {
  LIMITS, activeList, addLists, addRead, appendJournal, clearList, createList, createStore, deleteList, findList,
  listStats, migrateHistory, nextListName, normalizeJournal, normalizeStore, readCodesCsv, removeItems,
  removeJournalEntry, renameList, setActive, transferItems, undoRead, editItem, setListContext, addReadBatch,
} from './lists.js';
import { createManualScanner } from './manual-scan.js';
import { normalizeScanShortcut, shortcutFromEvent, presetScanShortcut, matchesScanShortcut, restoredScanShortcut } from './scan-shortcuts.js';
import { connectHost, hardwareKeyEvent, HARDWARE_KEYS, bytesToBase64, MAX_NATIVE_FILE_BYTES } from './platform.js';
import { createPersistence, STORAGE_KEYS } from './storage.js';
import { createBackup, parseBackup, previewRestore, restoreBackup, toXlsx } from './files.js';
import { checkAddition, checkProposedStore, discoveryApplies, normalizeEntitlement, inventorySize, DISCOVERY, codeKey } from './commercial.js';
import { captureContext, captureIsCurrent } from './capture-session.js';
import { mountInventoryUI } from './inventory-ui.js';
import { getLanguage, setLanguage, t, markStaticTranslations, translateStatic } from './i18n.js';
import { cameraZoomValue, digitalCrop, digitalLevel, watchPinch, zoomBase, zoomLabel } from './pinch-zoom.js';
import { ADVICE_LIMITS, centreSample, createAdvisor, measureFrame, pictureChange } from './frame-quality.js';

const $ = (id) => document.getElementById(id);
// Keep the original storage namespace so the rename retains existing user data.
// The 1.5 history (HISTORY_KEY) moves into the first list, then goes away.
const HISTORY_KEY = 'scanlibre.history.v1';
const LISTS_KEY = 'scancam.lists.v1';
const JOURNAL_KEY = 'scancam.journal.v1';
const LISTS_BACKUP_KEY = 'scancam.lists.unreadable';
const PREFS_KEY = 'scanlibre.preferences.v1';
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_CSV_BYTES = 5 * 1024 * 1024;
const ui = Object.fromEntries([
  'cameraSelect', 'formatSelect', 'startCamera', 'cameraToggle', 'imageInput',
  'importImage', 'video', 'previewCanvas', 'overlayCanvas', 'viewport', 'zoomReset',
  'emptyState', 'scanStatus', 'engineStatus', 'resultText', 'detectedFormat',
  'resultTime', 'fieldCards', 'copyResult', 'openLink', 'autoCopy', 'copyMode',
  'beepEnabled', 'keepHistory', 'tryHarder', 'historyBody', 'emptyHistory',
  'searchHistory', 'exportCsv', 'shareCsv', 'totalCount',
  'uniqueCount', 'toggleTheme', 'helpToggle', 'helpPanel', 'toast', 'appMessage',
  'cameraSettings', 'cameraSettingsStatus', 'cameraSettingsControls',
  'resetCameraSettings', 'cameraResolution', 'cameraFrameRate', 'cameraDetails',
  'detectionProfile', 'scanRegion', 'scanGuide', 'scanMetrics',
  'beepVolume', 'beepVolumeValue', 'testSound', 'uiScale',
  'motionPreference', 'densityPreference', 'resultContent',
  'recentReads', 'emptyRecent',
  'closeHelp', 'cameraToggleLabel', 'focusRing', 'scanAdvice', 'scanAdviceText', 'scanAdviceAction', 'autoTorch',
  'historySelection', 'selectAllHistory', 'selectAllHistoryLabel', 'selectionSummary',
  'clearSelection', 'moveSelection', 'deleteSelection', 'deleteSelectionConfirm',
  'deleteSelectionTitle', 'deleteSelectionHint', 'cancelDeleteSelection', 'confirmDeleteSelection', 'historyTimezone',
  'scanMode', 'scanModeManual', 'scanModeAuto', 'manualScan', 'manualScanLabel', 'scannerHint',
  'torchToggle', 'scanGuideLabel', 'manualTimeout', 'scanShortcut',
  'shortcutLearn', 'shortcutTest', 'shortcutCancel', 'shortcutStatus',
  'historyPagePrevious', 'historyPageNext', 'historyPageStatus',
  'cameraControlPrev', 'cameraControlNext', 'cameraControlPage',
  // Result card, active list, lists, journal and dialogs (1.6).
  'scanResult', 'scanResultOpen', 'scanResultFormat', 'scanResultCount', 'scanResultTime', 'scanResultList',
  'scanResultText', 'scanResultUndo', 'scanResultEmpty', 'autoPause', 'autoPauseLabel',
  'activeListTitle', 'switchList', 'openActiveList', 'newListAside',
  'listsTitle', 'listsCount', 'listsGrid', 'newList', 'importCsv', 'exportAll', 'csvInput',
  'listsMemoryNotice', 'enableMemory', 'openJournal', 'journalCount',
  'historyTitle', 'listBack', 'listActiveBadge', 'activateList', 'listMenu',
  'journalBack', 'journalTotal', 'searchJournal', 'exportJournal', 'shareJournal', 'clearJournal', 'journalList', 'emptyJournal',
  'resultDialog', 'resultList', 'resultCount', 'resultFirst', 'deleteResult',
  'listPicker', 'listPickerTitle', 'listPickerHint', 'listPickerCopyRow', 'listPickerCopy', 'listPickerOptions',
  'listPickerForm', 'listPickerName', 'listPickerManage',
  'nameDialog', 'nameForm', 'nameDialogTitle', 'nameInput', 'nameSubmit',
  'confirmDialog', 'confirmTitle', 'confirmText', 'confirmAccept', 'listActions', 'listActionsTitle',
].map((id) => [id, $(id)]));

const state = {
  ready: false, starting: false, running: false, importing: false,
  stream: null, cameraToken: 0, imageToken: 0, timer: 0, toastTimer: 0,
  // Lists (lists.js): every read goes to the active one; the journal logs each read.
  store: null, journal: [], viewListId: null, lastRead: null, persistTimer: 0, persistDirty: false,
  // Code shown in the details dialog, and its list.
  current: null, detailListId: null,
  dialog: null, dialogSwap: false, dialogFromHistory: false, afterDialog: null,
  picker: null, nameAction: null, confirmRun: null, actionListId: null,
  seen: new Map(), visibleCodes: new Set(), audio: null, audioKeepAlive: null, autoPaused: false,
  selectedHistory: new Set(), pendingDeleteBatch: null,
  storageWarned: false,
  storageBlocked: false, lastCommitted: null, capabilities: { edition: 'free', ocr: false, purchases: false },
  entitlement: normalizeEntitlement(null), ocrAbort: null, purchaseBusy: false,
  cameraController: null, cameraApplying: false, scanAbort: null, imageAbort: null,
  zoom: freshZoom(),
  // Light and sharpness advice under the preview. The automatic lamp: lit by itself (torchAuto,
  // torchLitAt, torchRelit after a move), put out by hand (torchUserOff), put out for lack of use
  // and waiting for a new aim (torchIdle). scanActivityAt: last code seen, press or (re)start.
  advice: '', qualityTimer: 0, focusTimer: 0, focusRingTimer: 0, focusedAt: 0, lightAdvice: null,
  torchAuto: false, torchLitAt: 0, torchRelit: false, torchUserOff: false, torchIdle: null, scanActivityAt: 0,
  detectionRevision: 0, scanCycle: 0, scanValidated: false, manualNotice: '', customShortcut: null,
  shortcutSession: null, shortcutTimer: 0, shortcutSelection: 'space', pressedKeys: new Set(),
  historyPage: 0, historyPageSize: 1, historyFitFrame: 0, cameraControlPage: 0,
};
const frameCanvas = document.createElement('canvas');
const frameContext = frameCanvas.getContext('2d', { willReadFrequently: true });
const qualityCanvas = document.createElement('canvas');
const qualityContext = qualityCanvas.getContext('2d', { willReadFrequently: true });
const advisor = createAdvisor();
let clipboardQueue = Promise.resolve();
let workspace;
let manualScanner;
// Native Android host, or null in a browser (see platform.js).
let host = null;
let persistence = null;
let inventoryUI = null;
let pendingSharedFiles = [];
let decoderQueue = Promise.resolve();
const decoder = createDecoderClient({ source: decoderSource });
const historyCheckboxKeys = new WeakMap();
const historyDateFormat = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const historyClockFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 });
const clockFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const shortDateFormat = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function plural(count, singular, pluralForm = `${singular}s`) {
  if (getLanguage() === 'en') {
    const nouns = { lecture: 'reading', lectures: 'readings', liste: 'list', listes: 'lists', 'code exporté': 'exported code', 'codes exportés': 'exported codes', 'code importé': 'imported code', 'codes importés': 'imported codes' };
    return `${count.toLocaleString('en-GB')} ${nouns[count === 1 ? singular : pluralForm] || (count === 1 ? singular : pluralForm)}`;
  }
  return `${count.toLocaleString('fr-FR')} ${count > 1 ? pluralForm : singular}`;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Messages can be closed: on a phone they lie over the top of the screen.
function message(text = '', kind = 'info') {
  text = t(text);
  ui.appMessage.replaceChildren();
  ui.appMessage.hidden = !text;
  ui.appMessage.dataset.kind = kind;
  ui.appMessage.className = `app-message ${kind}`;
  if (!text) return;
  const close = element('button', 'message-close');
  close.type = 'button';
  close.title = 'Fermer';
  close.setAttribute('aria-label', 'Fermer le message');
  close.append(icon('close'));
  close.addEventListener('click', () => message());
  ui.appMessage.append(element('span', 'message-text', text), close);
}

function messageWithAction(text, kind, label, action) {
  message(text, kind);
  const button = element('button', 'button button-secondary button-compact message-action', label);
  button.type = 'button';
  button.addEventListener('click', () => { message(); action(); });
  ui.appMessage.querySelector('.message-text').append(' ', button);
}

const ICONS = {
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  more: '<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  rename: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<path d="M3 6.5 4.5 8 7 5.5M3 12.5 4.5 14 7 11.5M3 18.5 4.5 20 7 17.5M11 7h10M11 13h10M11 19h10"/>',
};

/** Constant markup only: icons never carry scanned content. */
function icon(name) {
  const template = document.createElement('template');
  template.innerHTML = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${ICONS[name]}</svg>`;
  return template.content.firstElementChild;
}

function toast(text, duration = 2800) {
  clearTimeout(state.toastTimer);
  ui.toast.textContent = t(text);
  ui.toast.hidden = false;
  ui.toast.classList.add('visible');
  state.toastTimer = setTimeout(() => {
    ui.toast.classList.remove('visible');
    ui.toast.hidden = true;
  }, duration);
}

function status(text, kind = 'idle') {
  text = t(text);
  // Automatic scanning repeats the same status: unchanged text costs no layout.
  if (ui.scanStatus.textContent !== text) ui.scanStatus.textContent = text;
  if (ui.scanStatus.dataset.state !== kind) ui.scanStatus.dataset.state = kind;
  if (ui.viewport.dataset.state !== kind) ui.viewport.dataset.state = kind;
}

/** The camera is opening or running, or images are being imported: the camera button stops or cancels. */
function captureActive() {
  return state.starting || state.running || state.importing;
}

/** The camera button never leaves its place: it starts the camera, or stops and cancels what is under way. */
function toggleCamera() {
  if (captureActive()) stopAll();
  else ui.startCamera.click();
}

function setControls() {
  const focused = document.activeElement;
  const active = captureActive();
  ui.startCamera.disabled = !state.ready || state.starting || state.running || state.importing;
  ui.startCamera.hidden = active;
  // Always shown, so the top row never shifts: play while the camera is off.
  ui.cameraToggle.dataset.camera = active ? 'on' : 'off';
  ui.cameraToggle.disabled = !active && ui.startCamera.disabled;
  ui.cameraToggleLabel.textContent = !active ? 'Activer' : state.running ? 'Arrêter' : 'Annuler';
  const toggleLabel = !active ? 'Activer la caméra' : state.importing ? 'Annuler l’import d’images'
    : state.starting ? 'Annuler l’ouverture de la caméra' : 'Arrêter la caméra';
  ui.cameraToggle.setAttribute('aria-label', t(toggleLabel));
  ui.cameraToggle.title = t(toggleLabel);
  ui.importImage.disabled = !state.ready || state.importing || state.starting;
  ui.cameraSelect.disabled = state.starting || state.importing;
  ui.formatSelect.disabled = state.importing;
  ui.cameraResolution.disabled = state.starting || state.importing;
  ui.cameraFrameRate.disabled = state.starting || state.importing;
  ui.detectionProfile.disabled = state.importing;
  ui.tryHarder.disabled = state.importing;
  ui.scanRegion.disabled = state.importing;
  const manual = ui.scanMode.value !== 'auto';
  const reading = Boolean(manualScanner?.isBusy);
  document.documentElement.dataset.scanMode = manual ? 'manual' : 'auto';
  document.documentElement.dataset.scanState = !state.running ? 'idle'
    : manual ? (reading ? 'scanning' : 'aiming') : state.autoPaused ? 'paused' : 'scanning';
  ui.scanModeManual.setAttribute('aria-pressed', String(manual));
  ui.scanModeAuto.setAttribute('aria-pressed', String(!manual));
  ui.scanMode.disabled = ui.scanModeManual.disabled = ui.scanModeAuto.disabled = state.starting || state.importing;
  ui.manualScan.hidden = !state.running || !manual;
  ui.autoPause.hidden = !state.running || manual;
  ui.autoPause.setAttribute('aria-pressed', String(state.autoPaused));
  ui.autoPauseLabel.textContent = state.autoPaused ? 'Reprendre' : 'Pause';
  ui.autoPause.classList.toggle('is-paused', state.autoPaused);
  ui.autoPause.setAttribute('aria-label', t(state.autoPaused ? 'Reprendre la lecture automatique' : 'Mettre la lecture automatique en pause'));
  ui.manualScan.disabled = !state.running || !manual || reading || state.cameraApplying || ui.video.readyState < 2;
  if (state.storageBlocked || state.ocrAbort) ui.manualScan.disabled = true;
  ui.manualScan.setAttribute('aria-busy', String(reading));
  ui.manualScanLabel.textContent = reading ? 'Analyse…' : 'Scanner';
  ui.manualTimeout.disabled = reading;
  ui.scannerHint.textContent = state.importing ? 'Analyse des images…'
    : state.starting ? 'Ouverture de la caméra…'
      : !state.running ? (manual ? 'Active la caméra, puis vise un code.' : 'Active la caméra pour la lecture automatique.')
        : !manual ? (state.autoPaused ? 'Lecture en pause : Reprendre pour continuer.' : 'Lecture automatique tant que la caméra est active.')
          : reading ? 'Recherche d’un code dans le cadre…'
            : state.manualNotice || 'Un appui lit un seul code dans le cadre.';
  renderTorchButton();
  for (const id of ['manualScanLabel', 'autoPauseLabel', 'cameraToggleLabel', 'scannerHint']) ui[id].textContent = t(ui[id].textContent);
  ui.viewport.toggleAttribute('data-zoomable', state.running);
  syncCameraZoom();
  for (const button of document.querySelectorAll('[data-action]')) {
    const disabled = { 'start-camera': ui.startCamera.disabled, 'stop-camera': !active, 'import-image': ui.importImage.disabled }[button.dataset.action];
    if (disabled !== undefined) button.disabled = disabled;
  }
  workspace?.setActivity({ running: state.running, starting: state.starting, importing: state.importing });
  // The big button hides once the camera opens: keep the focus nearby.
  const nextFocus = focused === ui.startCamera && active ? (state.running && manual ? ui.manualScan : ui.cameraToggle) : null;
  if (nextFocus && !nextFocus.disabled && nextFocus.getClientRects().length) nextFocus.focus({ preventScroll: true });
  syncHost();
}

/**
 * Tell the Android app what it needs to decide on its own: whether its
 * hardware buttons belong to the scanner right now, whether to keep the
 * screen awake, and which colours to show behind the system bars.
 */
function syncHost() {
  if (!host || !workspace) return;
  const binding = currentShortcut();
  const triggerKeys = (binding?.any || (binding ? [binding.key] : [])).filter((key) => HARDWARE_KEYS.includes(key));
  // Learning or testing a button: every hardware key is shown to the page.
  const learning = Boolean(state.shortcutSession) && workspace.screen === 'settings' && workspace.settingsPage === 'trigger';
  const aiming = triggerKeys.length > 0 && state.running && ui.scanMode.value !== 'auto' && isScannerSurface() &&
    !document.hidden && ui.helpPanel.hidden;
  const keys = learning ? [...HARDWARE_KEYS] : aiming ? triggerKeys : [];
  const page = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  host.setState({
    // Only these keys leave their system role (volume, camera app).
    armed: keys.length > 0,
    keys,
    camera: state.running || state.starting,
    light: document.documentElement.dataset.theme === 'light',
    // The header is see-through and the mobile tab bar floats above the
    // bottom edge: the page colour fills the system bar bands on both sides.
    colors: { page, top: page, bottom: page },
  });
}

function prepareHost() {
  document.documentElement.dataset.platform = host.platform;
  // The Android app receives the volume buttons that a browser keeps for the
  // system. iOS gives them to no app: the big button is the trigger there.
  const help = $('shortcutHelp');
  if (host.platform === 'android') {
    if (!ui.scanShortcut.querySelector('option[value="volume"]')) {
      ui.scanShortcut.insertBefore(new Option('Boutons de volume', 'volume'), ui.scanShortcut.options[1] || null);
    }
    if (help) help.textContent = 'Dans l’app, les boutons Volume lancent la lecture quand la caméra est active en mode manuel ; ailleurs, ils règlent le volume.';
  } else if (host.platform === 'ios') {
    // Nothing to choose there: the setting and its buttons are not shown.
    ui.scanShortcut.value = 'none';
    ui.scanShortcut.closest('.form-field').hidden = true;
    ui.shortcutLearn.closest('.shortcut-actions').hidden = true;
    ui.shortcutStatus.hidden = true;
  }
  // Exporter becomes « Enregistrer » (a file on the phone); Partager sends it.
  ui.shareCsv.hidden = host.platform === 'windows';
  ui.shareJournal.hidden = host.platform === 'windows';
  ui.exportAll.querySelector('span').textContent = 'Tout enregistrer';
  ui.exportJournal.querySelector('span').textContent = 'Enregistrer CSV';
  host.onMessage(handleHostMessage);
}

function handleHostMessage(event) {
  if (event.type === 'key') {
    // Dispatched on the body: a focused button must not block a hardware key.
    const keyEvent = hardwareKeyEvent(window, event);
    if (keyEvent) document.body.dispatchEvent(keyEvent);
  } else if (event.type === 'lifecycle') {
    if (event.state === 'hidden') {
      state.ocrAbort?.abort();
      if (state.importing) stopAll();
      state.pressedKeys.clear();
      if (state.shortcutSession) stopShortcutSession('Association interrompue.');
      if (state.running || state.starting) {
        releaseCamera();
        status('Caméra arrêtée — application en arrière-plan');
      }
    }
    syncHost();
  } else if (event.type === 'shared-files') {
    if (event.files?.length) {
      pendingSharedFiles = event.files;
      flushSharedFiles();
    }
    if (event.rejected) message(`${event.rejected} fichier${event.rejected > 1 ? 's partagés ignorés' : ' partagé ignoré'} : image trop volumineuse ou illisible.`, 'warning');
  } else if (event.type === 'entitlement') {
    state.entitlement = normalizeEntitlement(event);
    inventoryUI?.render();
  } else if (event.type === 'save-result') {
    // Cancelled in Android's « Enregistrer sous » : nothing to say.
    if (event.status === 'saved') {
      const name = typeof event.name === 'string' && event.name.trim() ? event.name.trim().slice(0, 120) : 'fichier CSV';
      toast(`Enregistré : ${name}`);
    } else if (event.status === 'failed') {
      // A toast, not the banner: on a phone the banner would cover Partager.
      toast('Enregistrement impossible à cet endroit. Choisis un autre dossier, ou utilise Partager.', 6000);
    }
  }
}

/** Images shared to the app wait until the reader is ready and idle. */
function flushSharedFiles() {
  if (!pendingSharedFiles.length || !state.ready || state.importing) return;
  const files = pendingSharedFiles;
  pendingSharedFiles = [];
  void importFiles(files);
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function storageSet(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    if (!state.storageWarned) {
      state.storageWarned = true;
      message('Le navigateur ne permet pas de mémoriser les données ici. Les listes restent disponibles pendant cette session ; exporte-les en CSV pour les conserver.', 'warning');
    }
    return false;
  }
}

function savePreferences() {
  storageSet(PREFS_KEY, JSON.stringify({
    theme: document.documentElement.dataset.theme,
    mode: ui.formatSelect.value,
    autoCopy: ui.autoCopy.checked,
    copyMode: ui.copyMode?.value || 'raw',
    beep: ui.beepEnabled.checked,
    keepHistory: ui.keepHistory.checked,
    tryHarder: ui.tryHarder.checked,
    autoLamp: ui.autoTorch.checked,
    volume: normalizeVolume(ui.beepVolume.value),
    resolution: ui.cameraResolution.value,
    frameRate: ui.cameraFrameRate.value,
    detectionProfile: ui.detectionProfile.value,
    scanRegion: ui.scanRegion.value,
    uiScale: ui.uiScale.value,
    motion: ui.motionPreference.value,
    density: ui.densityPreference.value,
    scanMode: ui.scanMode.value,
    manualTimeout: Number(ui.manualTimeout.value),
    scanShortcut: ui.scanShortcut.value,
    customShortcut: state.customShortcut,
    language: getLanguage(),
  }));
}

/** A single synchronous envelope commits capture, counter and journal together.
 * Announce success only after this returns true. Failure restores the last view. */
function persistNow() {
  clearTimeout(state.persistTimer);
  state.persistTimer = 0;
  if (!state.persistDirty) return true;
  try {
    if (state.storageBlocked) throw new Error('Données en lecture seule : sauvegarde la copie de récupération avant de restaurer.');
    if (ui.keepHistory.checked) persistence.commit({ store: state.store, journal: state.journal });
    state.persistDirty = false;
    state.lastCommitted = { store: state.store, journal: state.journal };
    inventoryUI?.render();
    return true;
  } catch (error) {
    if (state.lastCommitted) {
      state.store = state.lastCommitted.store;
      state.journal = state.lastCommitted.journal;
    }
    state.lastRead = null;
    state.persistDirty = false;
    state.seen.clear();
    state.visibleCodes.clear();
    renderScanResult();
    renderActiveList();
    refreshVisibleLists();
    message(`Modification non enregistrée. ${error?.message || 'Stockage indisponible.'} Les données précédentes restent disponibles à l’export.`, 'error');
    return false;
  }
}

function persist() {
  state.persistDirty = true;
  return persistNow();
}

/** « Mémoriser les listes » switched: save everything now, or erase the saved copy. */
function applyMemorySetting() {
  if (ui.keepHistory.checked) {
    state.persistDirty = true;
    persistNow();
  } else {
    clearTimeout(state.persistTimer);
    state.persistTimer = 0;
    state.persistDirty = false;
    let erased = false;
    try { if (!state.storageBlocked) { persistence.clear(); erased = true; } } catch { /* Reported below. */ }
    if (!erased) {
      message('Les listes sont limitées à cette session, mais le navigateur n’a pas permis d’effacer une ancienne copie enregistrée. Utilise les réglages de données du navigateur pour la supprimer.', 'warning');
    }
  }
  renderLists();
}

function loadLists() {
  const now = new Date().toISOString();
  const loaded = persistence.load(now);
  state.store = loaded.store || createStore(now);
  state.journal = loaded.journal || [];
  state.storageBlocked = loaded.blocked;
  if (loaded.blocked) message(`Données non modifiables. ${loaded.error?.message || 'Stockage inaccessible.'} Ouvre Fichiers pour exporter la copie de récupération ou restaurer une sauvegarde.`, 'error');
}

function loadPreferences() {
  try {
    const prefs = JSON.parse(storageGet(PREFS_KEY) || '{}');
    setLanguage(prefs.language);
    document.documentElement.dataset.theme = prefs.theme === 'light' ? 'light' : 'dark';
    if (['all', 'DataMatrix', 'QRCode', 'linear'].includes(prefs.mode)) ui.formatSelect.value = prefs.mode;
    ui.autoCopy.checked = prefs.autoCopy === true;
    // On unless turned off (the 1.7.3 test builds saved « autoTorch: false »).
    ui.autoTorch.checked = prefs.autoLamp !== false;
    if (ui.copyMode && ['raw', 'serial', 'product'].includes(prefs.copyMode)) ui.copyMode.value = prefs.copyMode;
    ui.beepEnabled.checked = prefs.beep !== false;
    // An installed app keeps its history by default: Android may close it in
    // the background at any time. The browser keeps the session-only default.
    ui.keepHistory.checked = prefs.keepHistory === true || (Boolean(host) && prefs.keepHistory === undefined);
    ui.tryHarder.checked = prefs.tryHarder !== false;
    ui.beepVolume.value = normalizeVolume(prefs.volume);
    if (['auto', 'hd', 'fullhd', 'uhd'].includes(prefs.resolution)) ui.cameraResolution.value = prefs.resolution;
    if (['15', '30'].includes(String(prefs.frameRate))) ui.cameraFrameRate.value = String(prefs.frameRate);
    if (['fast', 'balanced', 'precision'].includes(prefs.detectionProfile)) ui.detectionProfile.value = prefs.detectionProfile;
    if (['full', 'center'].includes(prefs.scanRegion)) ui.scanRegion.value = prefs.scanRegion;
    if (['100', '125', '150', '200'].includes(String(prefs.uiScale))) ui.uiScale.value = String(prefs.uiScale);
    if (['auto', 'full', 'reduced'].includes(prefs.motion)) ui.motionPreference.value = prefs.motion;
    if (['comfortable', 'compact'].includes(prefs.density)) ui.densityPreference.value = prefs.density;
    ui.scanMode.value = prefs.scanMode === 'auto' ? 'auto' : 'manual';
    if ([1500, 3000, 5000].includes(Number(prefs.manualTimeout))) ui.manualTimeout.value = String(prefs.manualTimeout);
    state.customShortcut = normalizeScanShortcut(prefs.customShortcut);
    ui.scanShortcut.value = restoredScanShortcut(prefs.scanShortcut, host?.platform ?? null);
    if (ui.scanShortcut.value === 'custom' && !state.customShortcut) ui.scanShortcut.value = 'none';
    // A preference read must never delete stored inventory. The memory opt-out
    // is acted on only when the user explicitly changes the setting.
  } catch {
    message('Les préférences sont illisibles ; les données d’inventaire sont chargées séparément.', 'warning');
  }
  let savedInventory = false, storageInaccessible = false;
  try { savedInventory = [STORAGE_KEYS.workspace, LISTS_KEY, HISTORY_KEY].some((key) => window.localStorage.getItem(key) !== null); }
  catch { storageInaccessible = true; }
  if (ui.keepHistory.checked || savedInventory || storageInaccessible) loadLists();
  state.store ??= createStore(new Date().toISOString());
  state.lastCommitted = { store: state.store, journal: state.journal };
  updateThemeLabel();
  updateVolumeLabel();
  updateUiScale();
}

function updateThemeLabel() {
  const light = document.documentElement.dataset.theme === 'light';
  ui.toggleTheme.setAttribute('aria-label', t(light ? 'Passer au thème sombre' : 'Passer au thème clair'));
  ui.toggleTheme.setAttribute('aria-pressed', String(light));
  ui.toggleTheme.title = t(light ? 'Thème sombre' : 'Thème clair');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || (light ? '#f4f6fb' : '#101523');
  syncHost();
}

function displayTime(iso) {
  return new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'short', timeStyle: 'medium' }).format(new Date(iso));
}

function selectedCopyText(record) {
  const parsedFields = parseLabelFields(record.text) || {};
  const fields = { serial: record.serial ?? parsedFields.serial, product: record.product ?? parsedFields.product };
  const mode = ui.copyMode?.value || 'raw';
  return fields && mode !== 'raw' ? fields[mode] || record.text : record.text;
}

function copyText(text, quiet = false) {
  const operation = clipboardQueue.then(() => performCopy(text, quiet));
  clipboardQueue = operation.catch(() => false);
  return operation;
}

async function performCopy(text, quiet = false) {
  if (quiet && !ui.autoCopy.checked) return false;
  if (host?.copy(text)) {
    if (!quiet) toast('Copié dans le presse-papiers');
    return true;
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard-unavailable');
    await navigator.clipboard.writeText(text);
  } catch {
    const previous = document.activeElement;
    const temporary = document.createElement('textarea');
    temporary.value = text;
    temporary.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0';
    temporary.setAttribute('aria-hidden', 'true');
    document.body.append(temporary);
    temporary.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { /* Show manual fallback. */ }
    temporary.remove();
    previous?.focus({ preventScroll: true });
    if (!copied) {
      if (quiet) {
        ui.autoCopy.checked = false;
        savePreferences();
        message('Le navigateur a refusé la copie automatique ; elle a été désactivée. Utilise le bouton Copier pour récupérer le résultat.', 'warning');
        return false;
      }
      message('Le navigateur a refusé la copie. Le contenu demandé est sélectionné ci-dessous : utilise Ctrl+C.', 'warning');
      const fallback = document.createElement('textarea');
      fallback.className = 'copy-fallback';
      fallback.value = text;
      fallback.readOnly = true;
      fallback.setAttribute('aria-label', 'Contenu à copier manuellement');
      ui.appMessage.append(fallback);
      fallback.focus();
      fallback.select();
      return false;
    }
  }
  if (!quiet) toast('Copié dans le presse-papiers');
  return true;
}

/**
 * Sound must be started inside a tap. iPhones also leave a context « suspended »
 * or « interrupted » (screen off, a call, a long silence) and power their output
 * down between sounds, which cut the first beep: each tap resumes the context
 * and wakes the output, and a far-from-audible note keeps it awake while the
 * camera runs.
 */
async function prepareSound(force = false) {
  if (!force && !ui.beepEnabled.checked) return false;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    state.audio ??= new Audio();
    const context = state.audio;
    const resumed = context.state === 'running' ? null : context.resume();
    primeAudio(context);
    if (resumed) await resumed;
    if (context.state === 'running' && state.running) keepAudioAwake(true);
    return context.state === 'running';
  } catch { return false; }
}

function keepAudioAwake(on) {
  if (on && !state.audioKeepAlive && state.audio?.state === 'running' && ui.beepEnabled.checked) {
    state.audioKeepAlive = startKeepAlive(state.audio);
  } else if (!on && state.audioKeepAlive) {
    state.audioKeepAlive.stop();
    state.audioKeepAlive = null;
  }
}

function beep(force = false, kind = 'new') {
  if (!force && !ui.beepEnabled.checked) return false;
  try {
    return playScanBeep(state.audio, ui.beepVolume.value, kind);
  } catch { return false; }
}

// Felt without looking: one pulse for a new code, two for a code already in
// the list, a long one when nothing was read.
const VIBRATIONS = { new: [45], repeat: [30, 70, 30], miss: [220] };

function signal(kind) {
  beep(false, kind);
  if (host) host.haptic(kind);
  else {
    try { navigator.vibrate?.(VIBRATIONS[kind] || VIBRATIONS.new); } catch { /* No vibration in this browser. */ }
  }
}

function updateVolumeLabel() {
  const volume = normalizeVolume(ui.beepVolume.value);
  ui.beepVolumeValue.textContent = `${volume} %`;
  ui.beepVolume.setAttribute('aria-valuetext', volume ? `${volume} pour cent` : 'Muet');
  ui.beepVolume.style.setProperty('--range-progress', `${volume}%`);
}

function updateUiScale() {
  document.documentElement.style.setProperty('--ui-scale', String(Number(ui.uiScale.value) / 100));
  document.documentElement.dataset.scale = ui.uiScale.value;
  requestAnimationFrame(updateScanGuide);
}

/** Fill the details dialog with one code of a list (or a code read but not kept). */
function showResult(record, listId = null) {
  state.current = record;
  state.detailListId = listId;
  const list = listId ? findList(state.store, listId) : null;
  ui.resultText.value = record.text;
  ui.detectedFormat.textContent = formatLabel(record.format);
  ui.resultTime.textContent = displayTime(record.timestamp);
  ui.resultFirst.textContent = displayTime(record.firstAt || record.timestamp);
  ui.resultCount.textContent = (record.count || 1).toLocaleString('fr-FR');
  ui.resultList.textContent = list?.name || 'Aucune';
  ui.deleteResult.hidden = !list;
  ui.copyResult.disabled = false;
  ui.fieldCards.replaceChildren();
  const parsed = parseLabelFields(record.text) || {};
  const fields = { serial: record.serial ?? parsed.serial, product: record.product ?? parsed.product };
  if (fields) {
    for (const [key, label] of [['serial', 'Numéro de série'], ['product', 'Référence produit']]) {
      if (!fields[key]) continue;
      const card = element('div', 'field-card');
      const button = element('button', 'field-copy', t('Copier'));
      button.type = 'button';
      button.setAttribute('aria-label', `Copier : ${label}`);
      button.addEventListener('click', () => copyText(fields[key]));
      card.append(element('span', 'field-label', t(label)), element('span', 'field-value', fields[key]), button);
      ui.fieldCards.append(card);
    }
  }
  const url = safeHttpUrl(record.text);
  ui.openLink.hidden = !url;
  if (url) ui.openLink.title = url;
  else ui.openLink.removeAttribute('title');
  workspace?.notifyResult(record, { announce: false });
  inventoryUI?.setDetail(record, listId);
}

function revealResult(record, listId) {
  showResult(record, listId);
  openDialog(ui.resultDialog, { focus: ui.resultDialog.querySelector('[data-close-dialog]') });
}

/** The code the last read refers to, as it is now in its list. */
function lastReadItem() {
  const read = state.lastRead;
  const list = read && findList(state.store, read.listId);
  const item = list?.items.find((entry) => entry.format === read.format && entry.text === read.text);
  return item ? { list, item } : null;
}

function animate(target, keyframes, duration) {
  if (document.documentElement.dataset.motion !== 'full' || typeof target.animate !== 'function') return;
  target.animate(keyframes, { duration, easing: 'cubic-bezier(.2, .75, .25, 1)' });
}

/** The last code read, next to the active list, without leaving the scanner. */
function renderScanResult({ fresh = false, bumped = false } = {}) {
  const found = lastReadItem();
  ui.scanResult.hidden = !found;
  ui.scanResultEmpty.hidden = Boolean(found);
  if (!found) return;
  const { list, item } = found;
  ui.scanResultFormat.textContent = formatLabel(item.format);
  ui.scanResultCount.hidden = item.count < 2;
  ui.scanResultCount.textContent = `×${item.count.toLocaleString('fr-FR')}`;
  ui.scanResultCount.title = `${plural(item.count, 'lecture')} dans cette liste`;
  ui.scanResultTime.dateTime = item.timestamp;
  ui.scanResultTime.textContent = clockFormat.format(new Date(item.timestamp));
  ui.scanResultList.textContent = list.name;
  ui.scanResultText.textContent = item.text;
  ui.scanResultOpen.setAttribute('aria-label', `Détails : ${formatLabel(item.format)}, ${item.text.slice(0, 80)}, liste ${list.name}`);
  ui.scanResultUndo.hidden = !state.lastRead.undo;
  if (fresh) animate(ui.scanResult, [{ opacity: .35, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 320);
  if (bumped) animate(ui.scanResultCount, [{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], 420);
}

/** Active list in the side panel (desktop) and on the Listes tab. */
function renderActiveList() {
  const list = activeList(state.store);
  const stats = listStats(list);
  ui.activeListTitle.textContent = list.name;
  workspace?.syncHistory({ total: stats.total, unique: stats.unique });
  const fragment = document.createDocumentFragment();
  for (const record of list.items.slice(0, 6)) {
    const button = element('button', 'recent-read');
    button.type = 'button';
    const copy = element('span', 'recent-read-copy');
    copy.append(element('span', 'recent-read-format', `${formatLabel(record.format)}${record.count > 1 ? ` · ×${record.count}` : ''}`),
      element('span', 'recent-read-text', record.text));
    button.append(copy, element('span', 'recent-read-time', new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(record.timestamp))));
    button.title = record.text;
    button.addEventListener('click', () => revealResult(record, list.id));
    fragment.append(button);
  }
  ui.recentReads.replaceChildren(fragment);
  ui.emptyRecent.hidden = list.items.length > 0;
}

/** The list shown by Listes → one list (the active one if none was chosen). */
function viewedList() {
  return findList(state.store, state.viewListId) || activeList(state.store);
}

/** Only the screen in view is rebuilt after a read or a change. */
function refreshVisibleLists() {
  if (workspace?.screen !== 'lists') return;
  const page = workspace.listsPage;
  if (page === 'home') renderLists();
  else if (page === 'journal') renderJournal();
  else renderHistory();
}

function renderLists() {
  const { store } = state;
  const active = activeList(store);
  ui.listsCount.textContent = String(store.lists.length);
  ui.listsMemoryNotice.hidden = ui.keepHistory.checked;
  ui.newList.disabled = store.lists.length >= LIMITS.lists;
  ui.exportAll.disabled = !store.lists.some((list) => list.items.length);
  ui.journalCount.textContent = state.journal.length.toLocaleString('fr-FR');
  const fragment = document.createDocumentFragment();
  for (const list of [active, ...store.lists.filter((entry) => entry !== active)]) {
    const stats = listStats(list);
    const card = element('div', `list-card${list === active ? ' is-active' : ''}`);
    card.setAttribute('role', 'listitem');
    const open = element('button', 'list-card-open');
    open.type = 'button';
    const counts = `${plural(stats.unique, 'code')} · ${plural(stats.total, 'lecture')}`;
    const last = stats.lastAt ? `${t('Dernière lecture')} ${shortDateFormat.format(new Date(stats.lastAt))}` : t('Aucune lecture');
    open.append(element('span', 'list-card-name', list.name), element('span', 'list-card-stats', counts), element('span', 'list-card-last', last));
    open.setAttribute('aria-label', `${list.name}${list === active ? `, ${t('Liste active')}` : ''} : ${counts}. ${last}`);
    open.addEventListener('click', () => openList(list.id));
    const side = element('div', 'list-card-side');
    if (list === active) side.append(element('span', 'badge active-badge', 'Active'));
    const menu = element('button', 'icon-button list-card-menu');
    menu.type = 'button';
    menu.title = 'Actions';
    menu.setAttribute('aria-label', getLanguage() === 'en' ? `Actions for list ${list.name}` : `Actions pour la liste ${list.name}`);
    menu.setAttribute('aria-haspopup', 'dialog');
    menu.append(icon('more'));
    menu.addEventListener('click', () => openListActions(list.id));
    side.append(menu);
    card.append(open, side);
    fragment.append(card);
  }
  ui.listsGrid.replaceChildren(fragment);
}

// The journal draws its rows a hundred at a time, as the list scrolls: a full
// journal (1 000 rows) at once kept a phone busy for about a second.
const JOURNAL_BATCH = 100;
const journalView = { entries: [], shown: 0, more: null, observer: null };

function journalRow(entry) {
  const row = element('li', 'journal-entry');
  const date = new Date(entry.timestamp);
  const time = element('time', 'journal-time');
  time.dateTime = entry.timestamp;
  time.append(element('span', 'history-date', historyDateFormat.format(date)), document.createTextNode(' '),
    element('span', 'history-clock', clockFormat.format(date)));
  const format = element('span', 'badge', formatLabel(entry.format));
  const value = element('span', 'journal-text', entry.text);
  value.title = entry.text;
  row.append(time, element('span', 'journal-list-name', entry.list || '—'), format, value);
  return row;
}

function appendJournalRows() {
  const { entries } = journalView;
  const hadFocus = journalView.more?.contains(document.activeElement);
  const next = entries.slice(journalView.shown, journalView.shown + JOURNAL_BATCH);
  const fragment = document.createDocumentFragment();
  for (const entry of next) fragment.append(journalRow(entry));
  journalView.shown += next.length;
  journalView.more?.remove();
  journalView.more = null;
  const left = entries.length - journalView.shown;
  if (left > 0) {
    const more = element('li', 'journal-more');
    const count = Math.min(JOURNAL_BATCH, left);
    const button = element('button', 'button button-ghost button-compact', getLanguage() === 'en'
      ? `Show ${count.toLocaleString('en-GB')} more ${t(count === 1 ? 'lecture' : 'lectures')}` : `Afficher ${plural(count, 'lecture')} de plus`);
    button.type = 'button';
    button.addEventListener('click', appendJournalRows);
    more.append(button);
    fragment.append(more);
    journalView.more = more;
  }
  ui.journalList.append(fragment);
  if (hadFocus) journalView.more?.querySelector('button')?.focus({ preventScroll: true });
  if (journalView.more) journalView.observer?.observe(journalView.more);
}

function renderJournal() {
  const needle = ui.searchJournal.value.trim().toLocaleLowerCase('fr');
  const entries = !needle ? state.journal : state.journal.filter((entry) =>
    `${entry.text} ${formatLabel(entry.format)} ${entry.list}`.toLocaleLowerCase('fr').includes(needle));
  ui.journalTotal.textContent = state.journal.length.toLocaleString('fr-FR');
  ui.exportJournal.disabled = ui.shareJournal.disabled = ui.clearJournal.disabled = state.journal.length === 0;
  ui.emptyJournal.hidden = entries.length > 0;
  ui.emptyJournal.textContent = t(state.journal.length ? 'Aucune lecture pour cette recherche.' : 'Aucune lecture dans le journal.');
  if (!journalView.observer && typeof IntersectionObserver === 'function') {
    journalView.observer = new IntersectionObserver((records) => {
      if (journalView.more && records.some((record) => record.isIntersecting && record.target === journalView.more)) appendJournalRows();
    }, { root: ui.journalList, rootMargin: '0px 0px 400px 0px' });
  }
  journalView.observer?.disconnect();
  journalView.entries = entries;
  journalView.shown = 0;
  journalView.more = null;
  ui.journalList.replaceChildren();
  ui.journalList.scrollTop = 0;
  appendJournalRows();
}

function filteredHistory() {
  const { items } = viewedList();
  const needle = ui.searchHistory.value.trim().toLocaleLowerCase('fr');
  return !needle ? items : items.filter((record) =>
    `${record.text} ${record.serial} ${record.product} ${record.state} ${record.location} ${record.equipmentType} ${record.note} ${formatLabel(record.format)}`.toLocaleLowerCase('fr').includes(needle));
}

function currentHistoryPage() {
  return paginateHistory(filteredHistory(), state.historyPage, state.historyPageSize);
}

function scheduleHistoryFit() {
  cancelAnimationFrame(state.historyFitFrame);
  state.historyFitFrame = requestAnimationFrame(() => {
    if (workspace?.screen !== 'lists' || ['home', 'journal'].includes(workspace.listsPage)) return;
    const wrapper = ui.historyBody.closest('.history-table-wrap');
    const row = ui.historyBody.querySelector('tr');
    if (!wrapper || !row || wrapper.clientHeight < 1) return;
    const css = getComputedStyle(wrapper);
    const rowHeight = parseFloat(css.getPropertyValue('--history-row-height')) || row.getBoundingClientRect().height;
    const gap = parseFloat(css.getPropertyValue('--history-row-gap')) || 0;
    const head = wrapper.querySelector('thead');
    const headerHeight = head && getComputedStyle(head).position !== 'absolute' ? head.getBoundingClientRect().height : 0;
    const capacity = Math.max(1, Math.min(100, Math.floor((wrapper.clientHeight - headerHeight + gap) / (rowHeight + gap))));
    if (capacity !== state.historyPageSize) {
      const first = state.historyPage * state.historyPageSize;
      state.historyPageSize = capacity;
      state.historyPage = Math.floor(first / capacity);
      renderHistory();
    }
  });
}

function changeHistoryPage(delta) {
  state.pendingDeleteBatch = null;
  state.historyPage = Math.max(0, state.historyPage + delta);
  renderHistory();
}

function sameCode(left, right) {
  return !!left && !!right && left.format === right.format && left.text === right.text;
}


function forgetSeen(records) {
  for (const record of records) {
    const key = `${record.format}\0${record.text}`;
    state.seen.delete(key);
    state.visibleCodes.delete(key);
  }
}

function removeHistoryRecords(keys) {
  const list = viewedList();
  const { removed } = partitionHistorySelection(list.items, keys);
  const result = removeItems(state.store, list.id, keys);
  state.store = result.store;
  forgetSeen(removed);
  if (result.removed) {
    if (!persist()) return;
    renderScanResult();
    renderActiveList();
  }
  renderHistory();
  return result.removed;
}


function cancelDeleteSelection(restoreFocus = true) {
  state.pendingDeleteBatch = null;
  renderHistory();
  if (restoreFocus) (ui.deleteSelection.disabled ? ui.searchHistory : ui.deleteSelection).focus({ preventScroll: true });
}

function deleteSelectedScans() {
  const keys = state.pendingDeleteBatch;
  if (!keys?.size) return;
  state.pendingDeleteBatch = null;
  const removed = removeHistoryRecords(keys);
  ui.searchHistory.focus({ preventScroll: true });
  if (removed) toast(getLanguage() === 'en' ? `${removed} scan${removed === 1 ? '' : 's'} deleted` : `${removed} scan${removed > 1 ? 's supprimés' : ' supprimé'}`);
}

function updateHistorySelection(visible, displayed = visible) {
  const english = getLanguage() === 'en';
  const { items } = viewedList();
  state.selectedHistory = reconcileHistorySelection(items, state.selectedHistory);
  const selectedCount = state.selectedHistory.size;
  const visibleSelected = visible.filter((record) => state.selectedHistory.has(historyKey(record))).length;
  const hiddenCount = selectedCount - displayed.filter((record) => state.selectedHistory.has(historyKey(record))).length;
  ui.historySelection.hidden = items.length === 0;
  ui.selectAllHistory.disabled = visible.length === 0;
  ui.selectAllHistory.checked = visible.length > 0 && visibleSelected === visible.length;
  ui.selectAllHistory.indeterminate = visibleSelected > 0 && visibleSelected < visible.length;
  ui.selectAllHistoryLabel.textContent = t(ui.searchHistory.value.trim() ? 'Sélectionner les résultats' : 'Tout sélectionner');
  ui.selectionSummary.textContent = selectedCount
    ? `${selectedCount} sélectionné${selectedCount > 1 ? 's' : ''}${hiddenCount ? ` · ${hiddenCount} non affiché${hiddenCount > 1 ? 's' : ''}` : ''}`
    : 'Aucune sélection';
  if (english) ui.selectionSummary.textContent = selectedCount ? `${selectedCount} selected${hiddenCount ? ` · ${hiddenCount} not shown` : ''}` : 'No selection';
  ui.clearSelection.hidden = selectedCount === 0;
  ui.deleteSelection.disabled = selectedCount === 0;
  ui.moveSelection.disabled = selectedCount === 0;
  const exportTarget = selectedCount
    ? (selectedCount === 1 ? 'le scan sélectionné' : `les ${selectedCount} scans sélectionnés`) : 'toute la liste';
  const exportVerb = host ? 'Enregistrer' : 'Exporter';
  ui.exportCsv.querySelector('span').textContent = t(selectedCount ? `${exportVerb} la sélection` : `${exportVerb} CSV`);
  const englishTarget = selectedCount ? `${selectedCount} selected scan${selectedCount === 1 ? '' : 's'}` : 'the entire list';
  ui.exportCsv.setAttribute('aria-label', english ? `${host ? 'Save' : 'Export'} ${englishTarget} as CSV` : `${exportVerb} ${exportTarget} en CSV${host ? ' sur le téléphone' : ''}`);
  ui.shareCsv.setAttribute('aria-label', english ? `Share ${englishTarget} as CSV` : `Partager ${exportTarget} en CSV`);
  ui.historyTimezone.textContent = historyClockFormat.resolvedOptions().timeZone;
  if (state.pendingDeleteBatch) {
    state.pendingDeleteBatch = reconcileHistorySelection(items, state.pendingDeleteBatch);
    if (!state.pendingDeleteBatch.size) state.pendingDeleteBatch = null;
  }
  const deleting = state.pendingDeleteBatch?.size || 0;
  ui.deleteSelectionConfirm.hidden = !deleting;
  ui.deleteSelection.setAttribute('aria-expanded', String(!!deleting));
  if (deleting) {
    ui.deleteSelectionTitle.textContent = english ? `Delete ${deleting} selected scan${deleting === 1 ? '' : 's'}?` : `Supprimer ${deleting} scan${deleting > 1 ? 's sélectionnés' : ' sélectionné'} ?`;
    const hiddenDeleting = deleting - displayed.filter((record) => state.pendingDeleteBatch.has(historyKey(record))).length;
    ui.deleteSelectionHint.textContent = hiddenDeleting
      ? english ? `${hiddenDeleting} of these scans ${hiddenDeleting === 1 ? 'is' : 'are'} not shown on this page.`
        : `${hiddenDeleting} ${hiddenDeleting === 1 ? 'de ces scans n’est pas affiché' : 'de ces scans ne sont pas affichés'} sur cette page.`
      : t('Seules les lignes sélectionnées seront supprimées.');
  }
}

function renderHistory() {
  const focusedSelection = historyCheckboxKeys.get(document.activeElement);
  const english = getLanguage() === 'en';
  const locale = english ? 'en-GB' : 'fr-FR';
  const list = viewedList();
  const stats = listStats(list);
  ui.historyTitle.textContent = list.name;
  ui.listActiveBadge.hidden = list.id !== state.store.activeId;
  ui.activateList.hidden = !ui.listActiveBadge.hidden;
  const visible = filteredHistory();
  const page = paginateHistory(visible, state.historyPage, state.historyPageSize);
  state.historyPage = page.page;
  ui.historyPagePrevious.disabled = page.page === 0;
  ui.historyPageNext.disabled = page.page >= page.pageCount - 1;
  ui.historyPageStatus.textContent = `${page.page + 1} / ${page.pageCount}`;
  ui.historyPageStatus.setAttribute('aria-label', english
    ? `Page ${page.page + 1} of ${page.pageCount} · ${page.total ? page.start + 1 : 0} to ${page.end} of ${page.total} codes`
    : `Page ${page.page + 1} sur ${page.pageCount} · ${page.total ? page.start + 1 : 0} à ${page.end} sur ${page.total} codes`);
  updateHistorySelection(visible, page.rows);
  const fragment = document.createDocumentFragment();
  const selecting = state.selectedHistory.size > 0;
  for (const record of page.rows) {
    const row = document.createElement('tr');
    const key = historyKey(record);
    const selected = state.selectedHistory.has(key);
    row.classList.toggle('is-selected', selected);
    const toggle = (checked) => {
      if (checked) state.selectedHistory.add(key);
      else state.selectedHistory.delete(key);
      state.pendingDeleteBatch = null;
      renderHistory();
    };
    const selection = document.createElement('td');
    selection.className = 'history-select-cell';
    const selectionControl = document.createElement('label');
    selectionControl.className = 'history-select-control';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'history-select';
    checkbox.checked = selected;
    checkbox.setAttribute('aria-label', `${t('Sélectionner')} : ${formatLabel(record.format)}, ${record.text.slice(0, 80)}`);
    historyCheckboxKeys.set(checkbox, key);
    checkbox.addEventListener('change', () => toggle(checkbox.checked));
    selectionControl.append(checkbox);
    selection.append(selectionControl);
    const time = document.createElement('td');
    time.className = 'history-time';
    const timestamp = document.createElement('time');
    const date = new Date(record.timestamp);
    timestamp.dateTime = record.timestamp;
    timestamp.title = `${displayTime(record.timestamp)} · ${historyClockFormat.resolvedOptions().timeZone}\n${record.timestamp}`;
    const clock = element('span', 'history-clock', clockFormat.format(date));
    // Milliseconds stay on wide screens; a phone row keeps the second.
    clock.append(element('span', 'history-ms', `,${String(date.getMilliseconds()).padStart(3, '0')}`));
    timestamp.append(clock, document.createTextNode(' '), element('span', 'history-date', historyDateFormat.format(date)));
    time.append(timestamp);
    const format = document.createElement('td');
    format.className = 'history-format';
    format.append(element('span', 'history-format-name', formatLabel(record.format)));
    if (record.count > 1) {
      const reads = element('span', 'read-count', `×${record.count.toLocaleString(locale)}`);
      reads.title = plural(record.count, 'lecture');
      format.append(reads);
    }
    const value = document.createElement('td');
    value.className = 'history-value';
    // The content is the row's button: details, or one more tick once a selection has begun.
    const open = element('button', 'history-open', record.text);
    open.type = 'button';
    open.title = record.text;
    open.setAttribute('aria-label', `${t(selecting ? (selected ? 'Désélectionner' : 'Sélectionner') : 'Afficher')} : ${formatLabel(record.format)}, ${record.text.slice(0, 80)}`);
    value.append(open);
    row.append(selection, value, format, time);
    row.addEventListener('click', (event) => {
      if (event.target.closest('.history-select-control')) return;
      if (state.selectedHistory.size) toggle(!state.selectedHistory.has(key));
      else revealResult(record, list.id);
    });
    fragment.append(row);
  }
  ui.historyBody.replaceChildren(fragment);
  ui.emptyHistory.hidden = visible.length > 0;
  ui.emptyHistory.textContent = t(list.items.length ? 'Aucun résultat pour cette recherche.'
    : list.id === state.store.activeId ? 'Aucun code dans cette liste : les prochaines lectures arriveront ici.' : 'Aucun code dans cette liste.');
  ui.uniqueCount.textContent = stats.unique.toLocaleString(locale);
  ui.totalCount.textContent = stats.total.toLocaleString(locale);
  $('uniqueLabel').textContent = (english ? stats.unique !== 1 : stats.unique > 1) ? 'codes' : 'code';
  $('totalLabel').textContent = t((english ? stats.total !== 1 : stats.total > 1) ? 'lectures' : 'lecture');
  ui.exportCsv.disabled = ui.shareCsv.disabled = list.items.length === 0;
  scheduleHistoryFit();
  if (focusedSelection) {
    const control = [...ui.historyBody.querySelectorAll('.history-select')].find((checkbox) => historyCheckboxKeys.get(checkbox) === focusedSelection);
    (control || ui.searchHistory).focus({ preventScroll: true });
  }
}

function acceptResult(result, source = 'image', context = captureContext(state), { manualEntry = false } = {}) {
  if (typeof result.text !== 'string') return false;
  if (state.storageBlocked || !captureIsCurrent(state, context, manualEntry ? 'text' : source === 'image' ? 'image' : 'camera')) return false;
  const format = result.symbology || result.format || 'Inconnu';
  if (!checkAddition(state.store, context.listId, { ...result, format }, state).allowed) { explainQuota(); return false; }
  const key = `${format}\0${result.text}`;
  const now = Date.now();
  if (source === 'camera') {
    const lastSeen = state.seen.get(key);
    state.seen.set(key, now);
    if (lastSeen !== undefined && (state.visibleCodes.has(key) || now - lastSeen < 1800)) return false;
    if (state.seen.size > 1000) {
      for (const [oldKey, seenAt] of state.seen) if (now - seenAt > 60000) state.seen.delete(oldKey);
    }
  }
  const timestamp = new Date(now).toISOString();
  const step = addRead(state.store, { ...result, format, text: result.text }, timestamp, { listId: context.listId, captureMethod: source });
  if (!step.added) {
    // A full list keeps its codes: the read is refused, never an old code dropped.
    if (step.reason === 'full') {
      messageWithAction(`La liste « ${step.list.name} » est pleine (${LIMITS.items.toLocaleString('fr-FR')} codes). Crée une autre liste pour continuer.`,
        'warning', 'Nouvelle liste', () => openNameDialog('create'));
    }
    return false;
  }
  state.store = step.store;
  const logged = appendJournal(state.journal, { format, text: result.text, list: step.list, item: step.item }, timestamp);
  state.journal = logged.journal;
  state.lastRead = { listId: step.list.id, format, text: result.text, undo: step.undo, journalId: logged.entry.id };
  if (!persist()) return false;
  if (step.list.id === viewedList().id) state.historyPage = 0;
  renderScanResult({ fresh: true, bumped: !step.isNew });
  renderActiveList();
  refreshVisibleLists();
  if (step.warnings?.length) message('Certaines informations diffèrent ou cette série existe dans un autre contexte. Les fiches sont conservées ; vérifie-les et utilise Modifier la fiche pour corriger.', 'warning');
  workspace.notifyResult({ ...step.item, format: formatLabel(format) });
  signal(step.isNew ? 'new' : 'repeat');
  if (ui.autoCopy.checked) void copyText(selectedCopyText(step.item), true);
  return true;
}

/** « Annuler » on the card: as if the code had not been read. */
function undoLastRead() {
  const read = state.lastRead;
  if (!read?.undo) return;
  const result = undoRead(state.store, read.undo);
  if (!result.undone) {
    toast(result.reason === 'changed-since-read' ? 'La fiche a été modifiée depuis cette lecture. Annulation refusée pour conserver les corrections.' : 'Cette lecture ne peut plus être annulée.');
    return;
  }
  state.store = result.store;
  state.journal = removeJournalEntry(state.journal, read.journalId);
  forgetSeen([read]);
  state.lastRead = null;
  renderScanResult();
  renderActiveList();
  refreshVisibleLists();
  if (!persist()) return;
  toast(result.undone ? 'Lecture annulée' : 'Ce code n’est plus dans la liste');
  (ui.manualScan.hidden ? ui.startCamera.hidden ? ui.cameraToggle : ui.startCamera : ui.manualScan).focus({ preventScroll: true });
}

function confirmCameraScan() {
  state.scanValidated = true;
  advisor.reset();
  renderAdvice(null);
  ui.overlayCanvas.hidden = true;
  workspace.confirmScan();
  updateScanGuide();
}

function drawBoxes(results, width, height) {
  const canvas = ui.overlayCanvas;
  canvas.width = width;
  canvas.height = height;
  canvas.hidden = !results.length;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);
  context.strokeStyle = '#56e6b5';
  context.fillStyle = 'rgba(64, 216, 159, .12)';
  context.lineWidth = Math.max(3, width / 280);
  for (const result of results) {
    const position = result.position;
    if (!position) continue;
    const points = [position.topLeft, position.topRight, position.bottomRight, position.bottomLeft];
    if (points.some((point) => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y))) continue;
    context.beginPath();
    points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
    context.closePath();
    context.fill();
    context.stroke();
  }
}

function updateScanGuide() {
  const width = ui.video.videoWidth;
  const height = ui.video.videoHeight;
  const manual = ui.scanMode.value !== 'auto';
  ui.scanGuide.hidden = !state.running || state.scanValidated || workspace?.isScanConfirming ||
    (!manual && ui.scanRegion.value !== 'center') || !width || !height;
  ui.scanGuideLabel.textContent = t(manual ? 'Code à viser' : 'Zone de recherche');
  if (ui.scanGuide.hidden) return;
  // The camera may expose more pixels than the analysis budget (e.g. 8K).
  // Compute the same crop on the bounded analysis frame, then map it to video.
  // When the picture is enlarged on screen, only its visible part is analysed.
  const source = videoCrop();
  const frame = cameraFrameSize(source.width, source.height);
  const crop = getScanRegion(frame.width, frame.height, 'center');
  const region = { x: source.x + crop.x * source.width / frame.width, y: source.y + crop.y * source.height / frame.height,
    width: crop.width * source.width / frame.width, height: crop.height * source.height / frame.height };
  const scale = Math.min(ui.viewport.clientWidth / width, ui.viewport.clientHeight / height) * state.zoom.level;
  const left = (ui.viewport.clientWidth - width * scale) / 2;
  const top = (ui.viewport.clientHeight - height * scale) / 2;
  const box = {
    left: `${left + region.x * scale}px`, top: `${top + region.y * scale}px`,
    width: `${region.width * scale}px`, height: `${region.height * scale}px`,
  };
  // Called after every analysis: rewriting an unchanged guide would repaint it.
  for (const [key, value] of Object.entries(box)) if (ui.scanGuide.style[key] !== value) ui.scanGuide.style[key] = value;
}

/**
 * iPhone (and Chrome on Android) draw the keyboard over the page instead of
 * shrinking it: lift the bottom sheets by the hidden height while a field
 * has the focus, so the field being typed in stays visible.
 */
function followKeyboard() {
  const view = window.visualViewport;
  if (!view) return;
  const root = document.documentElement.style;
  let frame = 0;
  const update = () => {
    frame = 0;
    const typing = document.activeElement?.matches?.('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, [contenteditable="true"]');
    const hidden = Math.round(window.innerHeight - view.height - view.offsetTop);
    // A pinch-zoomed page also shrinks the visual viewport: only a keyboard-sized gap counts.
    const keyboard = typing && Math.abs(view.scale - 1) < 0.01 && hidden > 80 ? hidden : 0;
    root.setProperty('--keyboard-inset', `${keyboard}px`);
    if (keyboard) root.setProperty('--visible-height', `${Math.round(view.height)}px`);
    else root.removeProperty('--visible-height');
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  view.addEventListener('resize', schedule);
  view.addEventListener('scroll', schedule);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', () => setTimeout(schedule, 50));
  update();
}

function freshZoom() {
  // level: on-screen enlargement (×1 when the camera zooms by itself);
  // shown: zoom displayed on the badge; cameraOff: the camera refused it.
  return { level: 1, shown: 1, cameraOff: false, pending: null, applying: false, gesture: null };
}

/** The camera's own zoom when the browser exposes a usable one. */
function cameraZoomControl(description = state.cameraController?.describe()) {
  if (state.zoom.cameraOff || !description?.active) return null;
  const control = description.controls.find((entry) => entry.key === 'zoom');
  return control && !control.disabled && control.min > 0 ? control : null;
}

/** Part of the video frame shown in the preview, and analysed. */
function videoCrop() {
  return digitalCrop(ui.video.videoWidth, ui.video.videoHeight,
    ui.viewport.clientWidth, ui.viewport.clientHeight, state.zoom.level);
}

/** Geometry of the visible frame, independent of text-entry and file dialogs. */
function videoGeometry() {
  return [ui.video.videoWidth, ui.video.videoHeight, ui.viewport.clientWidth,
    ui.viewport.clientHeight, state.zoom.level, state.zoom.shown].join(':');
}

function renderZoomBadge() {
  const zoomed = state.running && !ui.video.hidden && Math.abs(state.zoom.shown - 1) > 0.001;
  ui.zoomReset.hidden = !zoomed;
  if (!zoomed) return;
  const label = zoomLabel(state.zoom.shown);
  if (ui.zoomReset.textContent !== label) ui.zoomReset.textContent = label;
  ui.zoomReset.setAttribute('aria-label', `Zoom ${label} : revenir à ×1`);
}

/** Follow a zoom changed elsewhere (Réglages → Commandes) when no gesture is under way. */
function syncCameraZoom(description) {
  if (!state.zoom.gesture && state.zoom.pending === null && state.zoom.level === 1) {
    const control = cameraZoomControl(description);
    state.zoom.shown = control && Number.isFinite(control.value) ? control.value / zoomBase(control) : 1;
  }
  renderZoomBadge();
}

function setScreenZoom(level) {
  state.zoom.level = digitalLevel(level);
  state.zoom.shown = state.zoom.level;
  ui.video.style.transform = state.zoom.level > 1 ? `scale(${state.zoom.level})` : '';
  updateScanGuide();
  renderZoomBadge();
}

/**
 * WebKit (iPhone) can keep drawing the camera picture at a stale size after
 * the stream changes size (camera zoom, rotation, a new camera) or the preview
 * is resized: the picture then sits small in the middle until the app is
 * relaunched. A one-frame width change makes it lay the video out again.
 */
function relayoutVideo() {
  const video = ui.video;
  if (video.hidden || video.dataset.relayout) return;
  video.dataset.relayout = '1';
  video.style.width = 'calc(100% - 1px)';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    video.style.width = '';
    delete video.dataset.relayout;
  }));
}

function clearZoom() {
  state.zoom = freshZoom();
  ui.video.style.transform = '';
  renderZoomBadge();
}

/** Apply the latest requested camera zoom; requests made meanwhile collapse into one. */
async function requestCameraZoom(value) {
  const zoom = state.zoom;
  zoom.pending = value;
  if (zoom.applying) return;
  zoom.applying = true;
  const token = state.cameraToken;
  try {
    while (zoom.pending !== null && token === state.cameraToken && state.cameraController) {
      const next = zoom.pending;
      zoom.pending = null;
      try {
        await state.cameraController.set('zoom', next);
      } catch (error) {
        if (token !== state.cameraToken || error?.name === 'AbortError') return;
        // Refused or ignored: the next pinch enlarges the picture on screen instead.
        zoom.cameraOff = true;
        zoom.pending = null;
        zoom.gesture = null;
        return;
      }
    }
  } finally {
    zoom.applying = false;
    if (token === state.cameraToken && state.zoom === zoom && !zoom.gesture) renderCameraSettings();
  }
}

function beginZoom() {
  if (!state.running || ui.video.hidden || !ui.video.videoWidth) return false;
  const control = state.zoom.level === 1 ? cameraZoomControl() : null;
  state.zoom.gesture = control
    ? { control, start: Number.isFinite(control.value) ? control.value : zoomBase(control) }
    : { control: null, start: state.zoom.level };
  return true;
}

function changeZoom(ratio) {
  const gesture = state.zoom.gesture;
  if (!gesture || !state.running) return;
  if (!gesture.control) {
    setScreenZoom(gesture.start * ratio);
    return;
  }
  // A pinch stops at ×1: the ultra wide lens (×0,5) stays a choice made in Réglages.
  const base = zoomBase(gesture.control);
  const value = cameraZoomValue(gesture.control, Math.max(Math.min(base, gesture.start), gesture.start * ratio));
  state.zoom.shown = value / base;
  renderZoomBadge();
  requestCameraZoom(value);
}

function endZoom() {
  const camera = Boolean(state.zoom.gesture?.control);
  state.zoom.gesture = null;
  if (camera && !state.zoom.applying) renderCameraSettings();
}

/** Keyboard focus to the main scanner button, when the control that held it goes away. */
function focusScannerButton() {
  ui.startCamera.closest('.scanner-actions')?.querySelector('button:not([hidden]):not(:disabled)')?.focus({ preventScroll: true });
}

function resetZoom() {
  // The badge hides itself: keep the keyboard focus on the main scanner button.
  const focused = document.activeElement === ui.zoomReset;
  if (state.zoom.level > 1) setScreenZoom(1);
  const control = cameraZoomControl();
  const base = control ? zoomBase(control) : 1;
  if (control && Number.isFinite(control.value) && Math.abs(control.value - base) > 0.001) {
    state.zoom.shown = 1;
    renderZoomBadge();
    requestCameraZoom(base);
  }
  if (focused && ui.zoomReset.hidden && isScannerSurface()) focusScannerButton();
}

/** Twice a second, judge the light and the sharpness at the centre of the picture. */
function scheduleQualityCheck() {
  clearTimeout(state.qualityTimer);
  state.qualityTimer = setTimeout(checkQuality, 500);
}

function checkQuality() {
  state.qualityTimer = 0;
  if (!state.running) return;
  if (document.hidden || !isScannerSurface() || ui.video.hidden || ui.video.readyState < 2 || !ui.video.videoWidth) {
    // Nothing judged out of sight: the lamp's idle time starts again on return.
    state.scanActivityAt = performance.now();
    state.lightAdvice = null;
    advisor.reset();
    renderAdvice(null);
  } else {
    try {
      const area = centreSample(videoCrop());
      if (qualityCanvas.width !== area.width) qualityCanvas.width = area.width;
      if (qualityCanvas.height !== area.height) qualityCanvas.height = area.height;
      qualityContext.drawImage(ui.video, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
      const now = performance.now();
      const measure = measureFrame(qualityContext.getImageData(0, 0, area.width, area.height));
      state.lightAdvice = advisor.update(measure, now);
      updateAutoLamp(measure, now);
      renderAdvice(state.lightAdvice);
    } catch {
      state.lightAdvice = null;
      renderAdvice(null);
    }
  }
  scheduleQualityCheck();
}

const ADVICE_TEXT = Object.freeze({
  lamp: 'Peu de lumière', dark: 'Peu de lumière : approche une lampe',
  refocus: 'Image floue', blur: 'Image floue : recule un peu',
});
// Still blurry this soon after a focus: the code is too close, refocusing again won't help.
const REFOCUS_MEMORY_MS = 20000;

/** One short advice at the bottom of the preview: light first, then sharpness. */
function renderAdvice(advice) {
  let kind = '';
  const paused = ui.scanMode.value === 'auto' && state.autoPaused;
  if (advice && state.running && !state.scanValidated && !paused) {
    const description = state.cameraController?.describe();
    const torch = description?.controls.find((entry) => entry.key === 'torch');
    const lamp = torch && !torch.disabled ? torch : null;
    if (advice.dark && lamp?.value !== true && !state.torchAuto) kind = lamp ? 'lamp' : 'dark';
    else if (advice.blurry) {
      const refocused = state.focusedAt && performance.now() - state.focusedAt < REFOCUS_MEMORY_MS;
      kind = description?.pointFocus && !refocused ? 'refocus' : 'blur';
    }
  }
  if (state.advice === kind) return;
  const focused = ui.scanAdvice.contains(document.activeElement);
  state.advice = kind;
  ui.scanAdvice.hidden = !kind;
  if (kind) {
    const action = kind === 'lamp' ? 'Allumer la lampe' : kind === 'refocus' ? 'Mise au point' : '';
    ui.scanAdviceText.textContent = ADVICE_TEXT[kind];
    ui.scanAdviceAction.textContent = action;
    ui.scanAdviceAction.hidden = !action;
    ui.scanAdvice.classList.toggle('has-action', Boolean(action));
  }
  // The pill, or its button, goes away: the keyboard is not left on a hidden button.
  if (focused && (ui.scanAdvice.hidden || ui.scanAdviceAction.hidden)) focusScannerButton();
}

function followAdvice() {
  // With « Lampe automatique », the lamp lit from the advice also goes out once unused, and the
  // automatic lamp works again even if it had been put out by hand.
  if (state.advice === 'lamp' && ui.autoTorch.checked) {
    state.torchUserOff = false;
    void lightAutoLamp();
  } else if (state.advice === 'lamp') void applyCameraSetting('torch', true);
  else if (state.advice === 'refocus') {
    const box = ui.video.getBoundingClientRect();
    focusPicture({ x: 0.5, y: 0.5 }, box.left + box.width / 2, box.top + box.height / 2);
  }
  advisor.reset();
  renderAdvice(null);
}

// « Lampe automatique »: how long it stays lit with nothing read, and how long
// the camera takes to settle once it is out.
const AUTO_LAMP_IDLE_MS = 15000;
const AUTO_LAMP_SETTLE_MS = 1500;

/** The lamp of the running camera, or null without one. */
function lampControl(description = state.cameraController?.describe()) {
  const torch = description?.active && description.controls.find((entry) => entry.key === 'torch');
  return torch && !torch.disabled ? torch : null;
}

/** Should the automatic lamp light now? A dark picture, the reading on, nothing against it. */
function autoLampWanted(advice) {
  const lamp = lampControl();
  return Boolean(advice?.dark && lamp && lamp.value !== true && ui.autoTorch.checked && state.running &&
    !state.torchUserOff && !state.torchIdle && !state.cameraApplying && !(ui.scanMode.value === 'auto' && state.autoPaused));
}

function lightAutoLamp(relit = false) {
  state.torchAuto = true;
  state.torchRelit = relit;
  state.torchLitAt = performance.now();
  state.torchIdle = null;
  return applyCameraSetting('torch', true, 'auto');
}

/**
 * The automatic lamp lights when the picture stays dark. It goes out at a
 * pause, or when nothing has been read for a while (no code seen in Auto, no
 * press in Manuel). It lights again at the next reading activity, or once the
 * picture clearly changes (aiming elsewhere), but after such a move only once
 * without a reading. A lamp lit or put out by hand is never touched.
 */
function updateAutoLamp(measure, now) {
  const lamp = lampControl();
  // Never during a reading or another camera change: either would be cancelled.
  if (!lamp || state.cameraApplying || manualScanner?.isBusy) return;
  if (state.torchAuto) {
    if (lamp.value !== true) state.torchAuto = false;
    else if ((ui.scanMode.value === 'auto' && state.autoPaused) ||
        now - Math.max(state.scanActivityAt, state.torchLitAt) >= AUTO_LAMP_IDLE_MS) {
      state.torchAuto = false;
      // Relit by a move and still unused: only a reading will light it again.
      const motion = !state.torchRelit || state.scanActivityAt > state.torchLitAt;
      state.torchIdle = { since: now, grid: null, moves: 0, motion };
      void applyCameraSetting('torch', false, 'auto');
    }
    return;
  }
  const idle = state.torchIdle;
  let relit = false;
  if (idle) {
    if (state.scanActivityAt > idle.since) state.torchIdle = null;
    else if (!idle.motion || now - idle.since < AUTO_LAMP_SETTLE_MS) return;
    else if (!idle.grid) { idle.grid = measure.grid; return; }
    else {
      // Compared with the picture settled without the lamp; a change must hold for a second.
      const change = pictureChange(idle.grid, measure.grid);
      idle.moves = change !== null && change >= ADVICE_LIMITS.moved ? idle.moves + 1 : 0;
      if (idle.moves < 2) return;
      state.torchIdle = null;
      relit = true;
    }
  }
  if (autoLampWanted(state.lightAdvice)) void lightAutoLamp(relit);
}

/** Point of the camera picture under a screen position (0–1 from its top left), or null outside it. */
function pictureAt(clientX, clientY) {
  const box = ui.video.getBoundingClientRect();
  const { videoWidth: width, videoHeight: height } = ui.video;
  const scale = Math.min(box.width / width, box.height / height);
  if (!(scale > 0)) return null;
  const left = box.left + (box.width - width * scale) / 2;
  const top = box.top + (box.height - height * scale) / 2;
  const x = (clientX - left) / (width * scale);
  const y = (clientY - top) / (height * scale);
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}

function showFocusRing(clientX, clientY) {
  const ring = ui.focusRing;
  const box = ui.viewport.getBoundingClientRect();
  ring.style.left = `${Math.round(clientX - box.left)}px`;
  ring.style.top = `${Math.round(clientY - box.top)}px`;
  ring.hidden = false;
  ring.classList.remove('is-active');
  void ring.offsetWidth; // Restart the animation on a new tap.
  ring.classList.add('is-active');
  clearTimeout(state.focusRingTimer);
  state.focusRingTimer = setTimeout(() => {
    ring.hidden = true;
    ring.classList.remove('is-active');
  }, 1200);
}

/** Focus there now, then go back to continuous focus at the centre, as a camera app does. */
function focusPicture(point, clientX, clientY) {
  const controller = state.cameraController;
  if (!state.running || !controller?.describe().pointFocus) return;
  showFocusRing(clientX, clientY);
  state.focusedAt = performance.now();
  advisor.reset();
  renderAdvice(null);
  const token = state.cameraToken;
  controller.focusAt(point.x, point.y).catch(() => { /* A refused point leaves the focus as it was. */ });
  clearTimeout(state.focusTimer);
  state.focusTimer = setTimeout(() => {
    if (token === state.cameraToken && state.cameraController === controller) {
      controller.focusAt(0.5, 0.5, { mode: 'continuous' }).catch(() => {});
    }
  }, 4000);
}

/** A short single touch (or click) on the picture focuses there, where the camera allows it. */
function watchTapFocus() {
  let tap = null;
  ui.viewport.addEventListener('pointerdown', (event) => {
    // A second finger turns the gesture into a pinch.
    const second = tap && event.timeStamp - tap.time < 1000;
    tap = null;
    if (second || (event.pointerType === 'mouse' && event.button !== 0) || event.target.closest?.('button')) return;
    tap = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
  });
  ui.viewport.addEventListener('pointermove', (event) => {
    if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 12) tap = null;
  });
  ui.viewport.addEventListener('pointerup', (event) => {
    const done = tap?.id === event.pointerId && event.timeStamp - tap.time < 500;
    tap = null;
    if (!done || !state.running || ui.video.hidden || !ui.video.videoWidth) return;
    const point = pictureAt(event.clientX, event.clientY);
    if (point) focusPicture(point, event.clientX, event.clientY);
  });
  ui.viewport.addEventListener('pointercancel', () => { tap = null; });
}

function cameraFrameSize(width, height) {
  const limit = { fast: 1280, balanced: 1920, precision: 2560 }[ui.detectionProfile.value] || 1920;
  const scale = Math.min(1, limit / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function isScannerSurface() {
  return workspace?.screen === 'scanner' && !state.dialog;
}

// One decoder pipeline for camera and imported images. An aborted older request
// must settle before the next one enters the shared WASM reader. The analysis
// runs in a worker (decoder-client.js): the page stays responsive meanwhile.
function decodeImage(image, options) {
  const pending = decoderQueue.then(() => {
    if (options.signal?.aborted) throw new DOMException('Lecture interrompue.', 'AbortError');
    return decoder.decode(image, options);
  });
  decoderQueue = pending.catch(() => {});
  return pending;
}

function cancelCameraReading() {
  state.scanCycle += 1;
  clearTimeout(state.timer);
  state.scanAbort?.abort();
  state.scanAbort = null;
  manualScanner?.cancel();
}

function beginCameraReading() {
  cancelCameraReading();
  state.scanValidated = false;
  // Start, mode change, Pause or Reprendre: a new aim for the automatic lamp.
  state.scanActivityAt = performance.now();
  state.torchIdle = null;
  workspace?.clearScanConfirmation();
  state.manualNotice = '';
  ui.overlayCanvas.hidden = true;
  if (!state.running) { setControls(); return; }
  if (ui.scanMode.value === 'auto' && state.autoPaused) {
    status('Lecture en pause', 'aiming');
  } else if (ui.scanMode.value === 'auto') {
    state.scanAbort = new AbortController();
    status('Recherche d’un code…', 'scanning');
    void scanFrame(state.cameraToken, state.scanCycle);
  } else {
    status('Visée manuelle', 'aiming');
  }
  updateScanGuide();
  setControls();
  if (ui.scanMode.value !== 'auto' && isScannerSurface() &&
      [ui.startCamera, ui.cameraToggle, ui.scanModeManual, ui.scanModeAuto].includes(document.activeElement) && !ui.manualScan.disabled) {
    ui.manualScan.focus({ preventScroll: true });
  }
}

/** Auto: the big button pauses the reading without closing the camera, then resumes it. */
function toggleAutoPause() {
  if (!state.running || ui.scanMode.value !== 'auto') return;
  void prepareSound();
  state.autoPaused = !state.autoPaused;
  beginCameraReading();
}

function changeScanMode(value) {
  ui.scanMode.value = value === 'auto' ? 'auto' : 'manual';
  state.autoPaused = false;
  state.detectionRevision += 1;
  state.seen.clear();
  state.visibleCodes.clear();
  beginCameraReading();
  savePreferences();
}

/**
 * One camera frame at analysis size. With a worker decoder the page only
 * snapshots the video (ImageBitmap); scaling and reading the pixels happen in
 * the worker. Otherwise the pixels are read here, as before.
 */
async function captureVideoFrame(size, source = videoCrop()) {
  const geometry = videoGeometry();
  const whole = source.x === 0 && source.y === 0 && source.width === ui.video.videoWidth && source.height === ui.video.videoHeight;
  if (decoder.supportsBitmaps && typeof createImageBitmap === 'function') {
    try {
      const bitmap = whole ? await createImageBitmap(ui.video)
        : await createImageBitmap(ui.video, source.x, source.y, source.width, source.height);
      if (geometry !== videoGeometry()) { bitmap.close(); return null; }
      return { bitmap, width: size.width, height: size.height };
    } catch {
      // A browser that cannot snapshot this video falls back to the canvas.
    }
  }
  // An asynchronous bitmap failure may coincide with rotation or a new crop.
  // Retry a fresh frame instead of drawing stale coordinates on the new video.
  if (geometry !== videoGeometry()) return null;
  if (frameCanvas.width !== size.width) frameCanvas.width = size.width;
  if (frameCanvas.height !== size.height) frameCanvas.height = size.height;
  frameContext.drawImage(ui.video, source.x, source.y, source.width, source.height, 0, 0, size.width, size.height);
  return frameContext.getImageData(0, 0, size.width, size.height);
}

async function captureManualFrame() {
  if (!state.running || ui.scanMode.value === 'auto' || !isScannerSurface() ||
      document.hidden || ui.video.readyState < 2 || !ui.video.videoWidth) return null;
  const source = videoCrop();
  const size = cameraFrameSize(source.width, source.height);
  const context = captureContext(state);
  const geometry = videoGeometry();
  const image = await captureVideoFrame(size, source);
  if (!image) return null;
  return {
    image, geometry,
    ...size, region: getScanRegion(size.width, size.height, 'center'),
    ...context,
    mode: ui.formatSelect.value, profile: ui.detectionProfile.value, tryHarder: ui.tryHarder.checked,
  };
}

function manualStateChanged(event) {
  state.scanActivityAt = performance.now();
  if (state.running && ui.scanMode.value !== 'auto' && isScannerSurface()) {
    if (event.status === 'scanning') {
      state.scanValidated = false;
      workspace.clearScanConfirmation();
      state.manualNotice = '';
      ui.overlayCanvas.hidden = true;
      updateScanGuide();
      status('Lecture en cours…', 'scanning');
    } else if (event.status === 'success') {
      state.manualNotice = 'Code lu. Prêt pour le prochain appui.';
      status('Code lu', 'success');
    } else if (event.status === 'not-found') {
      state.manualNotice = 'Aucun code lu. Ajuste la visée puis réessaie.';
      status('Aucun code dans le cadre', 'warning');
      signal('miss');
    } else if (event.status === 'error') {
      state.manualNotice = 'Lecture interrompue. Tu peux réessayer.';
      status('Lecture interrompue', 'warning');
      message('La lecture ponctuelle n’a pas abouti. Ajuste la visée puis réessaie, ou importe une image.', 'warning');
    } else if (event.status === 'cancelled') {
      state.manualNotice = '';
      status('Visée manuelle', 'aiming');
    }
  }
  setControls();
}

function triggerManualScan() {
  if (!state.ready || !state.running || state.cameraApplying || manualScanner.isBusy ||
      state.importing || document.hidden || !isScannerSurface() ||
      ui.scanMode.value === 'auto' || ui.video.readyState < 2 || !ui.helpPanel.hidden) return false;
  message();
  prepareSound();
  // A press is a new aim: in the dark, the automatic lamp lights first, then the reading starts.
  state.torchIdle = null;
  state.scanActivityAt = performance.now();
  if (autoLampWanted(state.lightAdvice)) {
    void lightAutoLamp().then(triggerManualScan);
    return true;
  }
  void manualScanner.trigger({ timeoutMs: Number(ui.manualTimeout.value) });
  return true;
}

function renderTorchButton(description = state.cameraController?.describe()) {
  const control = description?.active && description.controls.find((entry) => entry.key === 'torch');
  const on = control?.value === true;
  const available = Boolean(control && !control.disabled);
  ui.torchToggle.disabled = !available || state.cameraApplying || Boolean(manualScanner?.isBusy);
  ui.torchToggle.setAttribute('aria-pressed', String(on));
  const label = !description?.active ? 'Active la caméra pour utiliser la lampe'
    : !available ? 'Lampe indisponible pour cette caméra ou ce navigateur'
      : on ? 'Éteindre la lampe' : 'Allumer la lampe';
  ui.torchToggle.title = t(label);
  ui.torchToggle.setAttribute('aria-label', t(label));
}

function currentShortcut() {
  return presetScanShortcut(ui.scanShortcut.value, state.customShortcut);
}

function updateShortcutControls(text) {
  const binding = currentShortcut();
  if (ui.scanShortcut.value !== 'custom' || state.customShortcut) state.shortcutSelection = ui.scanShortcut.value;
  const customOption = ui.scanShortcut.querySelector('option[value="custom"]');
  customOption.textContent = state.customShortcut ? `Touche associée : ${state.customShortcut.label}` : 'Touche associée';
  ui.shortcutCancel.hidden = !state.shortcutSession;
  ui.shortcutTest.disabled = !binding || Boolean(state.shortcutSession);
  ui.scanShortcut.disabled = Boolean(state.shortcutSession);
  ui.shortcutLearn.setAttribute('aria-pressed', String(state.shortcutSession === 'learn'));
  ui.shortcutLearn.textContent = state.shortcutSession === 'learn' ? 'En attente d’un bouton…' : 'Associer un bouton';
  if (text !== undefined) ui.shortcutStatus.textContent = text;
  else ui.shortcutStatus.textContent = binding ? `Bouton configuré : ${binding.label}. Utilisable dans Scanner, caméra active, en mode manuel.` : 'Déclenchement avec le bouton Scanner à l’écran.';
  ui.manualScan.title = binding ? `${t('Scanner')} · ${binding.label}` : t('Scanner le code visé');
  syncHost();
}

function stopShortcutSession(text) {
  clearTimeout(state.shortcutTimer);
  state.shortcutSession = null;
  state.pressedKeys.clear();
  updateShortcutControls(text);
}

function startShortcutSession(kind) {
  if (kind === 'test' && !currentShortcut()) return;
  stopShortcutSession();
  state.shortcutSession = kind;
  updateShortcutControls(kind === 'learn' ? 'Appuie sur le bouton à associer. Échap pour annuler.'
    : `Appuie sur ${currentShortcut().label} pour vérifier sa réception. Aucun scan ne sera enregistré.`);
  (kind === 'learn' ? ui.shortcutLearn : ui.shortcutTest).focus({ preventScroll: true });
  state.shortcutTimer = setTimeout(() => stopShortcutSession('Aucune touche compatible reçue. Ce bouton n’est peut-être pas transmis par le navigateur ; essaie une touche de clavier.'), 8000);
}

function handleScanShortcut(event) {
  if (event.defaultPrevented || event.isComposing) return false;
  const target = event.target;
  const key = event.code || event.key;
  const manualButton = target?.closest?.('#manualScan');
  const buttonKey = ['Enter', ' ', 'Spacebar'].includes(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
  // Consume native Enter/Space as well as configured keys. Holding Enter on a
  // focused button must never generate repeated click-driven scans.
  if (manualButton && buttonKey) {
    if (event.repeat || state.pressedKeys.has(key) || manualScanner.isBusy) {
      event.preventDefault(); state.pressedKeys.add(key); return true;
    }
    if (triggerManualScan()) {
      event.preventDefault(); state.pressedKeys.add(key); return true;
    }
  }
  if (event.repeat) {
    if (state.pressedKeys.has(key) || (state.shortcutSession && target?.closest?.('#shortcutLearn, #shortcutTest'))) {
      event.preventDefault(); return true;
    }
    return false;
  }
  const editing = target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]');
  if (state.shortcutSession && workspace?.screen === 'settings' && workspace.settingsPage === 'trigger') {
    if (event.key === 'Escape') { event.preventDefault(); stopShortcutSession('Association annulée.'); return true; }
    if (editing || target?.closest?.('#shortcutCancel')) return false;
    const candidate = shortcutFromEvent(event);
    if (!candidate) return false;
    if (state.shortcutSession === 'test') {
      if (!matchesScanShortcut(event, currentShortcut())) {
        ui.shortcutStatus.textContent = `${candidate.label} reçu ; le bouton attendu est ${currentShortcut().label}.`;
        return false;
      }
      event.preventDefault();
      stopShortcutSession(`${candidate.label} reçu. Le déclencheur est prêt dans Scanner.`);
      return true;
    }
    event.preventDefault();
    state.customShortcut = candidate;
    ui.scanShortcut.value = 'custom';
    stopShortcutSession(`${candidate.label} associé. Utilise « Tester le bouton » pour le vérifier.`);
    savePreferences();
    return true;
  }
  const interactive = target?.closest?.('button, a, summary, [role="button"], [role="switch"], [role="checkbox"], [role="slider"]');
  if (editing || (interactive && interactive !== ui.manualScan) || document.hidden || !isScannerSurface() ||
      !state.running || ui.scanMode.value === 'auto' || !ui.helpPanel.hidden || !matchesScanShortcut(event, currentShortcut())) return false;
  if (state.pressedKeys.has(key)) { event.preventDefault(); return true; }
  if (manualScanner.isBusy || state.cameraApplying) { event.preventDefault(); state.pressedKeys.add(key); return true; }
  if (!triggerManualScan()) return false;
  event.preventDefault();
  state.pressedKeys.add(key);
  return true;
}

function cameraValueText(value, control) {
  if (value == null) return '—';
  if (control.type === 'checkbox') return value ? 'Activé' : 'Désactivé';
  const number = Number(value);
  return Number.isFinite(number) && control.type === 'range'
    ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(number)}${control.unit ? ` ${control.unit}` : ''}`
    : String(value ?? '');
}

function renderCameraSettings(description = state.cameraController?.describe()) {
  renderTorchButton(description);
  syncCameraZoom(description);
  ui.cameraSettingsControls.replaceChildren();
  ui.resetCameraSettings.disabled = !description?.active || !description?.adjustable || state.cameraApplying;
  const controls = description?.active ? description.controls : [];
  const page = paginateHistory(controls, state.cameraControlPage, workspace?.isMobile ? 1 : 2);
  state.cameraControlPage = page.page;
  ui.cameraControlPrev.disabled = page.page === 0 || state.cameraApplying;
  ui.cameraControlNext.disabled = page.page >= page.pageCount - 1 || state.cameraApplying;
  ui.cameraControlPage.textContent = controls.length ? `${page.page + 1} / ${page.pageCount}` : 'Aucune commande';
  if (!description?.active) {
    ui.cameraSettingsStatus.textContent = 'Active la webcam pour afficher ses réglages disponibles.';
    ui.cameraDetails.textContent = 'Aucune caméra active';
    return;
  }
  ui.cameraDetails.textContent = description.summary;
  ui.cameraSettingsStatus.textContent = state.cameraApplying ? 'Application du réglage…'
    : description.adjustable ? 'Réglages proposés par cette caméra. Les valeurs affichées sont celles du matériel.'
      : 'Cette caméra ou ce navigateur n’expose pas de réglage manuel. Essaie une autre résolution, un éclairage plus diffus ou le mode Précision.';
  for (const control of page.rows) {
    const wrapper = document.createElement('div');
    wrapper.className = 'camera-control';
    const heading = document.createElement('div');
    heading.className = 'control-heading';
    const label = document.createElement('label');
    const id = `camera-${control.key}`;
    label.htmlFor = id;
    label.textContent = control.label;
    heading.append(label);
    let input;
    if (control.type === 'select') {
      input = document.createElement('select');
      if (control.value == null) input.append(new Option('Non communiqué', ''));
      for (const option of control.options || []) input.append(new Option(option.label, option.value));
      input.value = String(control.value ?? '');
    } else {
      input = document.createElement('input');
      input.type = control.type;
      if (control.type === 'checkbox') input.checked = Boolean(control.value);
      else {
        input.min = control.min; input.max = control.max; input.step = control.step;
        input.value = control.value ?? control.min;
        const output = document.createElement('output');
        output.htmlFor = id;
        output.textContent = cameraValueText(control.value, control);
        heading.append(output);
        input.addEventListener('input', () => { output.textContent = cameraValueText(input.value, control); });
      }
    }
    input.id = id;
    input.disabled = state.cameraApplying || Boolean(control.disabled);
    input.addEventListener('change', () => {
      const value = control.type === 'checkbox' ? input.checked : input.value;
      void applyCameraSetting(control.key, value);
    });
    wrapper.append(heading);
    if (control.type === 'select') {
      const selectWrapper = document.createElement('div');
      selectWrapper.className = 'select-control'; selectWrapper.append(input); wrapper.append(selectWrapper);
    } else wrapper.append(input);
    if (control.help) {
      const help = document.createElement('p');
      help.className = 'control-help'; help.id = `${id}-help`; help.textContent = control.help;
      input.setAttribute('aria-describedby', help.id); wrapper.append(help);
    }
    ui.cameraSettingsControls.append(wrapper);
  }
}

/** source « auto »: the automatic lamp. Anything else comes from the user. */
async function applyCameraSetting(key, value, source = 'user') {
  const controller = state.cameraController;
  if (!controller || state.cameraApplying) return;
  if (source !== 'auto' && (key === 'torch' || key === 'reset')) {
    // A lamp lit by hand stays lit; put out by hand, the automatic lamp leaves
    // it out for this session. « Réglages de départ » rearms it, as at the start.
    state.torchAuto = false;
    state.torchIdle = null;
    state.torchUserOff = key === 'torch' && value === false;
  }
  if (source !== 'auto' && (key === 'focusMode' || key === 'focusDistance' || key === 'reset')) {
    // A focus chosen by hand is not undone by the return to continuous focus after a tap.
    clearTimeout(state.focusTimer);
    state.focusTimer = 0;
  }
  const focused = document.activeElement;
  state.cameraApplying = true;
  manualScanner?.cancel();
  setControls();
  renderCameraSettings();
  try {
    if (key === 'reset') await controller.reset();
    else await controller.set(key, value);
    if (controller === state.cameraController) toast(key === 'reset' ? 'Réglages de départ restaurés'
      : key !== 'torch' ? 'Réglage caméra appliqué'
        : source === 'auto' ? (value ? 'Lampe allumée : image sombre' : 'Lampe éteinte : rien à lire')
          : value ? 'Lampe allumée' : 'Lampe éteinte');
  } catch (error) {
    if (controller === state.cameraController) {
      // Refused: the automatic lamp stops trying for this session; the advice still offers it.
      if (source === 'auto') { state.torchAuto = false; state.torchUserOff = true; }
      message(error?.message || 'La caméra a refusé ce réglage ; ses valeurs actuelles ont été conservées.', 'warning');
    }
  } finally {
    if (controller === state.cameraController) {
      state.cameraApplying = false;
      renderCameraSettings();
      setControls();
      const target = $(key === 'reset' ? 'resetCameraSettings' : `camera-${key}`);
      if (workspace?.screen === 'settings') target?.focus({ preventScroll: true });
      else if (focused === ui.torchToggle && !ui.manualScan.hidden && !ui.manualScan.disabled) ui.manualScan.focus({ preventScroll: true });
    }
  }
}

function releaseCamera(update = true) {
  state.cameraToken += 1;
  state.running = false;
  state.autoPaused = false;
  keepAudioAwake(false);
  state.starting = false;
  state.scanValidated = false;
  workspace?.clearScanConfirmation();
  state.manualNotice = '';
  cancelCameraReading();
  state.cameraController?.destroy();
  state.cameraController = null;
  state.cameraApplying = false;
  state.cameraControlPage = 0;
  clearTimeout(state.qualityTimer);
  clearTimeout(state.focusTimer);
  state.qualityTimer = 0;
  state.torchAuto = false;
  state.torchRelit = false;
  state.torchLitAt = 0;
  state.torchUserOff = false;
  state.torchIdle = null;
  state.scanActivityAt = 0;
  state.lightAdvice = null;
  state.focusedAt = 0;
  advisor.reset();
  renderAdvice(null);
  clearZoom();
  state.visibleCodes.clear();
  if (state.stream) for (const track of state.stream.getTracks()) track.stop();
  state.stream = null;
  ui.video.pause();
  ui.video.srcObject = null;
  ui.video.hidden = true;
  if (!state.importing) {
    ui.overlayCanvas.hidden = true;
    ui.emptyState.hidden = !ui.previewCanvas.hidden;
  }
  if (update) status('Caméra arrêtée');
  renderCameraSettings();
  updateScanGuide();
  setControls();
}

function stopAll() {
  state.ocrAbort?.abort();
  state.pressedKeys.clear();
  state.imageToken += 1;
  state.imageAbort?.abort();
  state.imageAbort = null;
  state.importing = false;
  releaseCamera();
  status('Lecture arrêtée');
}

function cameraError(error) {
  const messages = {
    NotAllowedError: 'L’accès à la caméra a été refusé. Autorise la caméra dans les réglages de ce site ou fichier, puis réessaie. Vérifie aussi les autorisations du navigateur dans les réglages de ton appareil.',
    NotFoundError: 'Aucune caméra disponible. Vérifie qu’elle est connectée ou utilise « Ouvrir une image ».',
    NotReadableError: 'La caméra est indisponible. Ferme l’application qui l’utilise, puis réessaie.',
    OverconstrainedError: 'Cette webcam ne prend pas en charge les réglages demandés. Sélectionne une autre caméra et réessaie.',
    SecurityError: 'Le navigateur ou une règle de ton organisation bloque la caméra. Tu peux toujours lire une image enregistrée.',
    AbortError: 'Le démarrage de la webcam a été interrompu. Réessaie.',
  };
  return messages[error?.name] || 'Impossible de démarrer la caméra. Vérifie les autorisations de ton navigateur, puis réessaie ou importe une image.';
}

async function listCameras() {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  try {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput');
    const previous = state.stream?.getVideoTracks()[0]?.getSettings().deviceId || ui.cameraSelect.value;
    ui.cameraSelect.replaceChildren();
    const defaultOption = new Option('Caméra par défaut', '');
    ui.cameraSelect.append(defaultOption);
    devices.forEach((device, index) => {
      if (device.deviceId) ui.cameraSelect.append(new Option(device.label || `Caméra ${index + 1}`, device.deviceId));
    });
    if (devices.some((device) => device.deviceId === previous)) ui.cameraSelect.value = previous;
  } catch { /* Camera selection is optional before permission. */ }
}

async function startCamera() {
  if (!state.ready || state.importing || state.starting) return;
  if (!['scanner', 'settings'].includes(workspace.screen)) workspace.navigate('scanner', { focus: false });
  message();
  prepareSound();
  releaseCamera(false);
  if (!navigator.mediaDevices?.getUserMedia) {
    message('L’accès caméra est indisponible dans cette fenêtre. Ouvre ScanCam directement dans ton navigateur, depuis son lien HTTPS ou le fichier HTML téléchargé. L’import d’image reste disponible.', 'warning');
    return;
  }
  state.starting = true;
  ui.previewCanvas.hidden = true;
  ui.emptyState.hidden = false;
  status('Autorise l’accès à la caméra…', 'loading');
  setControls();
  const token = state.cameraToken;
  let stream;
  try {
    const constraints = buildVideoConstraints({
      deviceId: ui.cameraSelect.value, resolution: ui.cameraResolution.value,
      frameRate: Number(ui.cameraFrameRate.value),
    });
    stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
    if (token !== state.cameraToken) { stream.getTracks().forEach((track) => track.stop()); return; }
    state.stream = stream;
    // Show the video before it starts: WebKit sizes a video that starts
    // playing while hidden from a stale box, and keeps it small afterwards.
    ui.video.hidden = false;
    ui.video.srcObject = stream;
    await ui.video.play();
    if (token !== state.cameraToken) { stream.getTracks().forEach((track) => track.stop()); return; }
    state.starting = false;
    state.running = true;
    state.seen.clear();
    ui.emptyState.hidden = true;
    relayoutVideo();
    status('Préparation de la caméra…', 'loading');
    const track = stream.getVideoTracks()[0];
    const controller = createCameraController(track);
    state.cameraController = controller;
    state.cameraApplying = true;
    setControls();
    track.addEventListener('ended', () => {
      if (token === state.cameraToken) {
        releaseCamera();
        message('La webcam a été déconnectée ou son accès a été interrompu.', 'warning');
      }
    });
    try {
      const focus = controller.describe().controls.find((control) => control.key === 'focusMode');
      if (focus?.options?.some((option) => option.value === 'continuous') && focus.value !== 'continuous') {
        await controller.set('focusMode', 'continuous');
      }
    } catch { /* Autofocus support varies; preserve an otherwise valid stream. */ }
    await listCameras();
    if (token === state.cameraToken) {
      state.cameraApplying = false;
      renderCameraSettings();
      beginCameraReading();
      scheduleQualityCheck();
    }
  } catch (error) {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    if (token !== state.cameraToken) return;
    releaseCamera();
    status('Caméra indisponible', 'error');
    if (host && error?.name === 'NotAllowedError') {
      messageWithAction('L’accès à la caméra est refusé pour ScanCam. Autorise-le dans les réglages Android de l’application, puis réessaie. L’import d’image reste disponible.',
        'error', 'Ouvrir les réglages', () => host.openSettings());
    } else message(cameraError(error), 'error');
  }
}

async function scanFrame(token, cycle) {
  const current = () => token === state.cameraToken && cycle === state.scanCycle && state.running && ui.scanMode.value === 'auto';
  if (!current()) return;
  const started = performance.now();
  try {
    if (ui.video.readyState >= 2 && ui.video.videoWidth > 0) {
      const context = captureContext(state);
      const geometry = videoGeometry();
      const source = videoCrop();
      const size = cameraFrameSize(source.width, source.height);
      const image = await captureVideoFrame(size, source);
      if (!image) {
        if (current()) state.timer = setTimeout(() => void scanFrame(token, cycle), 80);
        return;
      }
      if (!current()) {
        image.bitmap?.close?.();
        return;
      }
      const revision = state.detectionRevision;
      const results = await decodeImage(image, {
        mode: ui.formatSelect.value, tryHarder: ui.tryHarder.checked,
        profile: ui.detectionProfile.value, region: ui.scanRegion.value, signal: state.scanAbort?.signal,
        budgetMs: ui.detectionProfile.value === 'precision' ? 700 : 350,
      });
      if (!current()) return;
      if (revision === state.detectionRevision && geometry === videoGeometry()) {
        ui.overlayCanvas.hidden = true;
        ui.scanMetrics.textContent = `${size.width} × ${size.height} · analyse ${Math.round(performance.now() - started)} ms`;
        let accepted = false;
        for (const result of results) accepted = acceptResult(result, 'camera', context) || accepted;
        // Only a reading keeps the automatic lamp lit: a code left in view, already read, does not.
        if (accepted) {
          state.scanActivityAt = performance.now();
          confirmCameraScan();
        }
        // In automatic mode a new empty view rearms the guide. A code still in
        // view must neither redraw its old outline nor repeat the confirmation.
        else if (!results.length) state.scanValidated = false;
        updateScanGuide();
        state.visibleCodes = new Set(results.map((result) => `${result.symbology || result.format || 'Inconnu'}\0${result.text}`));
        status(results.length ? `${results.length} code${results.length > 1 ? 's' : ''} détecté${results.length > 1 ? 's' : ''}` : 'Recherche d’un code…', results.length ? 'success' : 'scanning');
      }
    }
  } catch {
    if (!current()) return;
    releaseCamera();
    message('La lecture vidéo a rencontré une erreur. Réessaie la caméra ou importe une photo nette.', 'error');
    return;
  }
  if (current()) {
    state.timer = setTimeout(() => void scanFrame(token, cycle), Math.max(80, 300 - (performance.now() - started)));
  }
}

async function openBitmap(file) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve; image.onerror = reject; image.src = url;
    });
    return image;
  } finally { URL.revokeObjectURL(url); }
}

async function importFiles(input) {
  if (!state.ready || state.importing || state.storageBlocked) return;
  const files = Array.from(input).filter((file) => file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif|avif)$/i.test(file.name));
  if (!files.length) { message('Choisis une image PNG, JPEG, WebP ou BMP contenant un code.', 'warning'); return; }
  if (files.length > 50) { message('Sélectionne au maximum 50 images à la fois.', 'warning'); return; }
  workspace.navigate('scanner', { focus: false });
  releaseCamera(false);
  prepareSound();
  state.importing = true;
  const token = ++state.imageToken;
  const context = captureContext(state);
  const original = state.store;
  state.imageAbort?.abort();
  state.imageAbort = new AbortController();
  setControls(); message();
  const reads = [], failures = [];
  let fatal = false;
  for (const [index, file] of files.entries()) {
    if (token !== state.imageToken || !captureIsCurrent(state, context, 'image')) return;
    let bitmap;
    try {
      status(`Lecture de l’image ${index + 1}/${files.length}…`, 'loading');
      if (file.size > MAX_IMAGE_BYTES) throw new Error('Image trop volumineuse (maximum 30 Mo).');
      bitmap = await openBitmap(file);
      if (token !== state.imageToken) return;
      if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 60000000) throw new Error('Image trop grande (maximum 60 mégapixels).');
      const scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
      const canvas = ui.previewCanvas;
      canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      canvas.hidden = false; ui.video.hidden = true; ui.emptyState.hidden = true; ui.overlayCanvas.hidden = true;
      const started = performance.now();
      const results = await decodeImage(ctx.getImageData(0, 0, canvas.width, canvas.height), {
        mode: ui.formatSelect.value, tryHarder: ui.tryHarder.checked, profile: ui.detectionProfile.value,
        region: 'full', budgetMs: 1500, signal: state.imageAbort.signal,
      });
      if (token !== state.imageToken) return;
      drawBoxes(results, canvas.width, canvas.height);
      ui.scanMetrics.textContent = `${canvas.width} × ${canvas.height} · analyse ${Math.round(performance.now() - started)} ms`;
      reads.push(...results.map((result) => ({ text: result.text, format: result.symbology || result.format || 'Inconnu' })));
      if (!results.length) failures.push(`${file.name || 'Image collée'} : aucun code reconnu.`);
    } catch (error) {
      fatal = true; failures.push(`${file.name || 'Image collée'} : ${error?.message || 'Image illisible.'}`);
    } finally { bitmap?.close?.(); }
  }
  if (token !== state.imageToken || !captureIsCurrent(state, context, 'image')) return;
  state.importing = false; state.imageAbort = null; setControls();
  if (fatal || state.store !== original) {
    message(`${failures.join(' ')} Aucun code du lot ajouté. Recommence après correction.`, 'warning');
    status('Import non enregistré', 'warning'); return;
  }
  if (!reads.length) { message(failures.join(' '), 'warning'); status('Aucun code reconnu', 'warning'); return; }
  const existing = new Set(activeList(state.store).items.map(codeKey));
  const newKeys = new Set(reads.filter((read) => !existing.has(codeKey(read))).map(codeKey));
  if (discoveryApplies(state.capabilities, state.entitlement) && (newKeys.size && (state.store.lists.length > 1 || inventorySize(state.store).codes + newKeys.size > DISCOVERY.codes))) {
    explainQuota(); status('Import non enregistré', 'warning'); return;
  }
  const batch = addReadBatch(state.store, state.journal, reads, new Date().toISOString(), { listId: context.listId, captureMethod: 'image' });
  if (!batch.added) { message('Le lot ne tient pas dans la liste ou contient une donnée invalide. Aucun code ajouté.', 'warning'); return; }
  state.store = batch.store; state.journal = batch.journal;
  if (!persist()) return;
  const last = batch.steps.at(-1);
  state.lastRead = { listId: last.listId, format: last.item.format, text: last.item.text, undo: last.undo, journalId: last.journalId };
  renderScanResult({ fresh: true }); renderActiveList(); refreshVisibleLists();
  signal(batch.steps.some((step) => step.isNew) ? 'new' : 'repeat');
  status(`${batch.steps.length} ${getLanguage() === 'en' ? 'readings saved' : 'lectures enregistrées'}`, 'success');
  if (failures.length) message(failures.join(' '), 'warning');
  if (batch.warnings?.length) message('Certaines séries ou métadonnées diffèrent. Les fiches existantes sont conservées ; vérifie les informations.', 'warning');
  flushSharedFiles();
}

function fileSlug(name) {
  return name.normalize('NFD').replace(/\p{M}+/gu, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'liste';
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

/** CSV of one list, or of its selected codes. */
function listCsv(list, { selection = false } = {}) {
  const items = selection ? partitionHistorySelection(list.items, state.selectedHistory).removed
    : list.id === viewedList().id && ui.searchHistory.value.trim() ? filteredHistory() : list.items;
  if (!items.length) return null;
  return {
    name: `ScanCam-${fileSlug(list.name)}-${today()}${selection ? '-selection' : ''}.csv`,
    text: toCsv(items.map((item) => ({ ...item, list: list.name })), { list: true, count: true }),
    done: selection ? `${plural(items.length, 'code exporté', 'codes exportés')} en CSV` : `« ${list.name} » exportée en CSV`,
  };
}

/** In the app: « Enregistrer sous » or the share sheet. In a browser: a download. */
function deliverCsv(csv, { share = false } = {}) {
  if (!csv) return;
  if (host?.supportsRequests) { void deliverFile(csv.name, 'text/csv', new TextEncoder().encode(csv.text), share); return; }
  if (share) { host?.shareFile({ name: csv.name, mime: 'text/csv', text: csv.text }); return; }
  if (host?.saveFile({ name: csv.name, mime: 'text/csv', text: csv.text })) return;
  const url = URL.createObjectURL(new Blob([csv.text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = csv.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(getLanguage() === 'en' ? 'Download handed to the browser.' : 'Téléchargement remis au navigateur.');
}

/** A successful native reply confirms write/handoff; browsers acknowledge only
 * the download handoff, since a page cannot observe the final filesystem write. */
async function deliverFile(name, mime, bytes, share = false) {
  try {
    if (host?.supportsRequests) {
      const max = Math.min(MAX_NATIVE_FILE_BYTES, state.capabilities.limits?.maxFileBytes || MAX_NATIVE_FILE_BYTES);
      if (bytes.byteLength > max) throw new Error('Fichier trop volumineux pour cet hôte (16 Mo maximum). Exporte les listes séparément.');
      const response = await host.request(share ? 'share-file' : 'save-file', { name, mime, base64: bytesToBase64(bytes) }, { timeoutMs: 120000 });
      if (response.status === 'cancelled') return false;
      if (response.status !== 'ok') throw new Error(response.status === 'unavailable' ? 'Ce format de fichier n’est pas disponible dans cet hôte.' : 'L’écriture ou le partage n’a pas été confirmé.');
      toast(`${getLanguage() === 'en' ? 'File handed to the system' : 'Fichier remis au système'} : ${name}`);
      return true;
    }
    if (host) throw new Error('Mets à jour l’application native pour enregistrer Excel ou JSON. Le CSV reste disponible.');
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const link = document.createElement('a'); link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast(getLanguage() === 'en' ? 'Download handed to the browser.' : 'Téléchargement remis au navigateur.');
    return true;
  } catch (error) { message(error.message, 'error'); return false; }
}

function exportRows(scope) {
  if (scope === 'all') return state.store.lists.flatMap((list) => list.items.map((item) => ({ ...item, list: list.name })));
  if (scope === 'journal') return state.journal.map((entry) => ({ ...entry.snapshot, ...entry, count: entry.snapshot?.count ?? 1 }));
  const list = viewedList();
  const items = scope === 'selection' ? partitionHistorySelection(list.items, state.selectedHistory).removed
    : scope === 'filtered' ? filteredHistory() : list.items;
  return items.map((item) => ({ ...item, list: list.name }));
}

async function exportInventory(kind, scope) {
  const rows = exportRows(scope);
  if (!rows.length) { message(getLanguage() === 'en' ? 'No data in this export scope.' : 'Aucune donnée dans ce périmètre d’export.', 'warning'); return; }
  try {
    const bytes = kind === 'xlsx' ? toXlsx(rows, { list: true, count: true }) : new TextEncoder().encode(toCsv(rows, { list: true, count: true }));
    const mime = kind === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv';
    await deliverFile(`ScanCam-${scope}-${today()}.${kind}`, mime, bytes);
  } catch (error) { message(error.message, 'error'); }
}

function explainQuota() {
  if (state.running && ui.scanMode.value === 'auto' && !state.autoPaused) toggleAutoPause();
  messageWithAction(getLanguage() === 'en' ? 'Discovery holds one list and 30 distinct codes. Delete a code to free space, or unlock the app. Your data remains readable and exportable.'
    : 'La découverte conserve une liste de 30 codes distincts. Supprime un code pour libérer une place, ou débloque l’application. Tes données restent consultables et exportables.',
  'warning', t('Édition et achat'), () => inventoryUI?.showCommerce());
}

function invalidateCaptures() {
  state.detectionRevision += 1;
  manualScanner?.cancel();
  state.imageToken += 1;
  state.imageAbort?.abort(); state.imageAbort = null; state.importing = false;
  state.ocrAbort?.abort();
  state.seen.clear(); state.visibleCodes.clear();
}

async function refreshCapabilities() {
  if (!host?.supportsRequests) {
    state.capabilities = { edition: 'free', ocr: false, purchases: false };
  } else {
    state.capabilities = { edition: 'store', ocr: false, purchases: false };
    const response = await host.request('capabilities', {}, { timeoutMs: 5000 });
    if (response.status === 'ok' && ['store', 'free'].includes(response.edition) && response.platform === host.platform) {
      state.capabilities = { ...response, ocr: response.ocr === true, purchases: response.purchases === true };
      if (response.edition === 'store') {
        const entitlement = await host.request('entitlement', {}, { timeoutMs: 10000 });
        if (entitlement.status === 'ok') state.entitlement = normalizeEntitlement(entitlement);
      }
    } else message(getLanguage() === 'en' ? 'Native services are unavailable. Discovery and data export remain available.' : 'Les services natifs ne répondent pas. La découverte et l’accès aux données restent disponibles.', 'warning');
  }
  inventoryUI?.render();
}

async function purchaseAction(action) {
  if (!host?.supportsRequests || state.purchaseBusy) return;
  state.purchaseBusy = true; inventoryUI?.render();
  try {
    const response = await host.request(action, {}, { timeoutMs: 120000 });
    if (response.status === 'ok') state.entitlement = normalizeEntitlement(response);
    else if (response.status !== 'cancelled') message(getLanguage() === 'en' ? 'The Store could not confirm the operation. Retry Restore purchases when connected.' : 'Le magasin n’a pas confirmé l’opération. Réessaie Restaurer les achats avec une connexion.', 'warning');
    // A cancelled or failed request does not revoke a previously confirmed right.
  } finally { state.purchaseBusy = false; inventoryUI?.render(); }
}

/** OCR shares the current video and central guide; no second camera is opened. */
async function readPrintedText(file, context) {
  const contextType = file ? 'text' : 'camera';
  if (!state.capabilities.ocr || !host?.supportsRequests || !captureIsCurrent(state, context, contextType)) return null;
  state.ocrAbort?.abort(); const abort = new AbortController(); state.ocrAbort = abort;
  inventoryUI?.render();
  let bitmap;
  try {
    let source, crop;
    if (file) {
      if (file.size > MAX_IMAGE_BYTES) throw new Error('Image trop volumineuse (30 Mo maximum).');
      bitmap = await openBitmap(file); source = bitmap;
      if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 60000000) throw new Error('Image trop grande.');
      crop = { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
    } else {
      if (!state.running || ui.video.readyState < 2 || !ui.video.videoWidth) throw new Error(getLanguage() === 'en' ? 'Start the camera before reading text.' : 'Active la caméra avant de lire le texte.');
      source = ui.video; const visible = videoCrop();
      const center = getScanRegion(Math.round(visible.width), Math.round(visible.height), 'center');
      crop = { x: visible.x + center.x, y: visible.y + center.y, width: center.width, height: center.height };
    }
    const scale = Math.min(1, 2000 / Math.max(crop.width, crop.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(crop.width * scale)); canvas.height = Math.max(1, Math.round(crop.height * scale));
    canvas.getContext('2d').drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9)); canvas.width = canvas.height = 1;
    if (!blob || blob.size > 4 * 1024 * 1024) throw new Error('Image OCR trop volumineuse (4 Mo maximum).');
    if (abort.signal.aborted || !captureIsCurrent(state, context, contextType)) return null;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const response = await host.request('ocr', { mime: 'image/jpeg', base64: bytesToBase64(bytes) }, { signal: abort.signal, timeoutMs: 20000 });
    bytes.fill(0);
    if (abort.signal.aborted || !captureIsCurrent(state, context, contextType) || response.status === 'cancelled') return null;
    if (response.status !== 'ok') throw new Error(getLanguage() === 'en' ? 'Text recognition did not complete. You can enter the identifier manually.' : 'La reconnaissance n’a pas abouti. Tu peux saisir l’identifiant manuellement.');
    const text = typeof response.text === 'string' ? response.text : '';
    if (text.length > 100000) throw new Error('Texte OCR trop long.');
    const candidates = [...new Set((Array.isArray(response.lines) ? response.lines.map((line) => line.text) : text.split(/\r?\n/)).filter((line) => typeof line === 'string' && line.length > 0 && line.length <= 160))].slice(0, 100);
    if (!text) throw new Error(getLanguage() === 'en' ? 'No text recognised. Try better lighting or enter it manually.' : 'Aucun texte reconnu. Améliore l’éclairage ou utilise la saisie manuelle.');
    return { text, candidates };
  } finally {
    bitmap?.close?.();
    if (state.ocrAbort === abort) state.ocrAbort = null;
    inventoryUI?.render(); setControls();
  }
}

function mountInventory() {
  inventoryUI = mountInventoryUI({
    openDialog, closeDialog, notify: message,
    getState: () => state, getActiveList: () => activeList(state.store),
    defaultExportScope: () => state.selectedHistory.size ? 'selection' : ui.searchHistory.value.trim() ? 'filtered' : 'current',
    onLanguage(language) { setLanguage(language); savePreferences(); translateStatic(); inventoryUI.render(); setControls(); updateThemeLabel(); updateScanGuide(); },
    beginTextCapture() {
      if (state.storageBlocked) return null;
      manualScanner.cancel();
      if (state.running && ui.scanMode.value === 'auto' && !state.autoPaused) toggleAutoPause();
      return captureContext(state);
    },
    cancelOcr() { state.ocrAbort?.abort(); }, onOcr: readPrintedText,
    onCapture(data, context) {
      if (!data.text || !context || !captureIsCurrent(state, context, 'text')) { message(getLanguage() === 'en' ? 'This capture was cancelled. Open text entry again.' : 'Cette capture a été interrompue. Rouvre la saisie.', 'warning'); return false; }
      return acceptResult({ ...data, format: 'Text', corrections: { serial: data.serial, product: data.product } }, data.ocrText ? 'ocr' : 'manual', context, { manualEntry: true });
    },
    onEdit({ item, listId }, patch) {
      if (state.storageBlocked) return false;
      const result = editItem(state.store, listId, item.id, patch, new Date().toISOString());
      if (!result.updated) { message(result.reason || 'Modification impossible.', 'warning'); return false; }
      state.store = result.store;
      if (!persist()) return false;
      renderScanResult(); renderActiveList(); refreshVisibleLists(); toast(getLanguage() === 'en' ? 'Equipment saved.' : 'Fiche enregistrée.');
      if (result.warnings?.length) message('Cette série figure dans plusieurs contextes. Vérifie les fiches ; leurs données restent séparées.', 'warning');
      return true;
    },
    onContext(listId, context) {
      if (state.storageBlocked) return false;
      invalidateCaptures();
      state.store = setListContext(state.store, listId, context, new Date().toISOString());
      return persist();
    },
    onExport: exportInventory,
    async onBackup() {
      try {
        if (state.storageBlocked) throw new Error('Une sauvegarde complète ne peut pas être garantie : utilise Copie de récupération pour conserver les données originales.');
        const text = createBackup({ store: state.store, journal: state.journal, preferences: JSON.parse(storageGet(PREFS_KEY) || '{}') });
        await deliverFile(`ScanCam-sauvegarde-${today()}.json`, 'application/json', new TextEncoder().encode(text));
      } catch (error) { message(error.message, 'error'); }
    },
    async onRecovery() {
      try { await deliverFile(`ScanCam-recuperation-${today()}.json`, 'application/json', new TextEncoder().encode(persistence.exportRaw())); }
      catch (error) { message(error.message, 'error'); }
    },
    async onPrepareRestore(file) {
      if (file.size > 32 * 1024 * 1024) throw new Error('Sauvegarde trop volumineuse (32 Mo maximum).');
      return parseBackup(await file.text(), new Date().toISOString());
    },
    restoreSummary(backup, mode) {
      const preview = previewRestore({ store: state.store, journal: state.journal }, backup, { mode });
      return getLanguage() === 'en' ? `${preview.incomingLists} lists, ${preview.incomingCodes} codes, ${preview.incomingJournal} log entries. ${mode === 'replace' ? `${preview.replacedCodes} current codes will be replaced; an original recovery copy is saved first.` : 'Lists will be added with their metadata.'}`
        : `${preview.incomingLists} listes, ${preview.incomingCodes} codes, ${preview.incomingJournal} lectures. ${mode === 'replace' ? `${preview.replacedCodes} codes actuels seront remplacés ; une copie de récupération est conservée avant le remplacement.` : 'Les listes seront ajoutées avec leurs métadonnées.'}`;
    },
    onRestore(backup, mode) {
      try {
        const restored = restoreBackup({ store: state.store, journal: state.journal }, backup, { mode });
        // Recovery copies the original storage before the user's confirmed replacement.
        persistence.recover(restored, new Date().toISOString(), { previous: { store: state.store, journal: state.journal } });
        invalidateCaptures(); state.store = restored.store; state.journal = restored.journal; state.storageBlocked = false;
        ui.keepHistory.checked = true; state.lastCommitted = { store: state.store, journal: state.journal };
        state.lastRead = null; state.viewListId = state.store.activeId; state.selectedHistory.clear();
        if (mode === 'replace' && restored.preferences) {
          if (storageSet(PREFS_KEY, JSON.stringify({ ...restored.preferences, keepHistory: true }))) {
            loadPreferences(); workspace.applyMotion(ui.motionPreference.value); workspace.applyDensity(ui.densityPreference.value);
            translateStatic(); inventoryUI.languageSelect.value = getLanguage();
          } else message('Les données sont restaurées, mais les préférences n’ont pas pu être mémorisées.', 'warning');
        }
        renderScanResult(); renderActiveList(); refreshVisibleLists(); inventoryUI.render(); setControls();
        toast(getLanguage() === 'en' ? 'Backup restored.' : 'Sauvegarde restaurée.');
        if (discoveryApplies(state.capabilities, state.entitlement) && (inventorySize(state.store).codes > 30 || state.store.lists.length > 1)) explainQuota();
        return true;
      } catch (error) { message(error.message, 'error'); return false; }
    },
    onPurchase: purchaseAction,
  });
  inventoryUI.languageSelect.value = getLanguage();
}

function exportHistory() {
  deliverCsv(listCsv(viewedList(), { selection: state.selectedHistory.size > 0 }));
}

/** App only: Android's share sheet sends the file (mail, Drive, Bluetooth…). */
function shareHistory() {
  deliverCsv(listCsv(viewedList(), { selection: state.selectedHistory.size > 0 }), { share: true });
}

function allListsCsv() {
  const rows = state.store.lists.flatMap((list) => list.items.map((item) => ({ ...item, list: list.name })));
  return rows.length ? {
    name: `ScanCam-listes-${today()}.csv`, text: toCsv(rows, { list: true, count: true }),
    done: `${plural(state.store.lists.length, 'liste exportée', 'listes exportées')} en CSV`,
  } : null;
}

function journalCsv() {
  if (!state.journal.length) return null;
  return { name: `ScanCam-journal-${today()}.csv`, text: toCsv(exportRows('journal'), { list: true, count: true }), done: 'Journal exporté en CSV' };
}

/** A ScanCam CSV (any version) becomes one or more new lists. */
async function importCsvFile(file) {
  if (!file) return;
  if (file.size > MAX_CSV_BYTES) { message('Fichier trop volumineux pour un import (5 Mo au plus).', 'warning'); return; }
  let text;
  try { text = await file.text(); }
  catch { message('Le fichier n’a pas pu être lu.', 'warning'); return; }
  const now = new Date().toISOString();
  let read;
  try { read = readCodesCsv(text, now, { fileName: file.name }); }
  catch (error) { message(error?.message || 'Fichier CSV non reconnu.', 'warning'); return; }
  if (!read.drafts.length) { message('Aucun code à importer dans ce fichier.', 'warning'); return; }
  if (read.skipped) { message(`${read.skipped} ligne(s) invalide(s) ou contradictoire(s). Aucun import effectué ; corrige le fichier pour importer l’ensemble.`, 'warning'); return; }
  const before = state.store;
  // Discovery can import into its empty starter list after explicit preview.
  const replacingEmpty = discoveryApplies(state.capabilities, state.entitlement) && before.lists.length === 1 && before.lists[0].items.length === 0 && read.drafts.length === 1;
  const base = replacingEmpty ? { ...before, lists: [], activeId: null } : before;
  const added = addLists(base, read.drafts, now);
  if (!added.created.length || added.skipped) { message('Import impossible dans les capacités disponibles. Aucun code ajouté.', 'warning'); return; }
  if (!checkProposedStore(before, added.store, state).allowed) { explainQuota(); return; }
  const codes = added.created.reduce((sum, list) => sum + list.items.length, 0);
  confirmThen({ title: getLanguage() === 'en' ? 'Import preview' : 'Aperçu de l’import',
    text: getLanguage() === 'en' ? `${codes} codes in ${added.created.length} list(s). Confirm to import the whole file.` : `${codes} codes dans ${added.created.length} liste(s). Confirme pour importer le fichier entier.`,
    accept: t('Importer'), run: () => {
      if (state.store !== before) { message('Les listes ont changé depuis l’aperçu. Recommence l’import.', 'warning'); return; }
      invalidateCaptures(); state.store = added.store;
      if (!persist()) return;
      renderActiveList(); refreshVisibleLists(); toast(`${codes} ${getLanguage() === 'en' ? 'codes imported.' : 'codes importés.'}`);
    } });
}

function openList(id) {
  state.viewListId = id;
  state.selectedHistory.clear();
  state.pendingDeleteBatch = null;
  state.historyPage = 0;
  ui.searchHistory.value = '';
  workspace.navigateLists(id);
}

function activateList(id) {
  const list = findList(state.store, id);
  if (!list) return;
  invalidateCaptures();
  state.store = setActive(state.store, id);
  if (!persist()) return;
  renderActiveList();
  refreshVisibleLists();
  toast(`Les lectures vont dans « ${list.name} »`);
}

/**
 * Dialogs: one at a time. Each adds a history entry, so Android's Back button
 * (and the browser's) closes the dialog instead of leaving the screen.
 */
function openDialog(dialog, { focus } = {}) {
  if (dialog.open) return;
  const previous = state.dialog;
  if (previous) {
    state.dialogSwap = true;
    previous.close();
    state.dialogSwap = false;
  }
  manualScanner?.cancel();
  message();
  dialog.showModal();
  state.dialog = dialog;
  try {
    const current = window.history.state && typeof window.history.state === 'object' ? window.history.state : {};
    const entry = { ...current, scancamDialog: dialog.id };
    if (previous) window.history.replaceState(entry, '', window.location.href);
    else window.history.pushState(entry, '', window.location.href);
  } catch { /* Dialogs still work without a history entry. */ }
  (focus || dialog.querySelector('input:not([hidden]), button'))?.focus({ preventScroll: true });
  syncHost();
}

/** Close the open dialog, then run next once Back has taken its history entry away. */
function closeDialog(next) {
  const dialog = state.dialog;
  if (!dialog) { next?.(); return; }
  state.afterDialog = window.history.state?.scancamDialog === dialog.id ? next || null : null;
  dialog.close();
  if (!state.afterDialog) next?.();
}

function dialogClosed(dialog) {
  if (state.dialogSwap) return;
  if (state.dialog === dialog) state.dialog = null;
  if (dialog === ui.resultDialog) state.current = null;
  if (!state.dialogFromHistory && window.history.state?.scancamDialog === dialog.id) {
    try { window.history.back(); } catch { state.afterDialog?.(); state.afterDialog = null; }
  }
  syncHost();
}

function dialogPopState() {
  if (state.dialog && window.history.state?.scancamDialog !== state.dialog.id) {
    state.dialogFromHistory = true;
    state.dialog.close();
    state.dialogFromHistory = false;
  }
  const next = state.afterDialog;
  state.afterDialog = null;
  next?.();
}

function openListPicker(mode = 'activate') {
  const transfer = mode === 'transfer';
  state.picker = { mode, fromId: viewedList().id, renameId: null };
  const count = state.selectedHistory.size;
  ui.listPickerTitle.textContent = transfer ? `${plural(count, 'code')} ${getLanguage() === 'en' ? 'to a list' : 'vers une liste'}` : t('Liste active');
  ui.listPickerHint.textContent = t(transfer ? 'Choisis la liste qui recevra les codes sélectionnés.' : 'Les prochaines lectures iront dans la liste choisie.');
  ui.listPickerCopyRow.hidden = !transfer;
  ui.listPickerCopy.checked = false;
  ui.listPickerManage.hidden = transfer;
  renderPickerOptions();
  updatePickerForm();
  const current = ui.listPickerOptions.querySelector('[aria-current="true"]');
  openDialog(ui.listPicker, { focus: current || ui.listPickerOptions.querySelector('button') || ui.listPickerName });
}

function renderPickerOptions() {
  const transfer = state.picker.mode === 'transfer';
  const fragment = document.createDocumentFragment();
  for (const list of state.store.lists) {
    if (transfer && list.id === state.picker.fromId) continue;
    const stats = listStats(list);
    const row = element('div', 'picker-row');
    row.setAttribute('role', 'listitem');
    const option = element('button', 'picker-option');
    option.type = 'button';
    if (!transfer && list.id === state.store.activeId) option.setAttribute('aria-current', 'true');
    const mark = element('span', 'picker-option-mark');
    mark.append(icon(!transfer && list.id === state.store.activeId ? 'check' : 'list'));
    option.append(mark, element('span', 'picker-option-name', list.name), element('span', 'picker-option-count', plural(stats.unique, 'code')));
    option.addEventListener('click', () => pickList(list.id));
    row.append(option);
    if (!transfer) {
      const rename = element('button', 'icon-button picker-rename');
      rename.type = 'button';
      rename.title = t('Renommer');
      rename.setAttribute('aria-label', `${t('Renommer')} « ${list.name} »`);
      rename.append(icon('rename'));
      rename.dataset.renameList = list.id;
      rename.setAttribute('aria-pressed', 'false');
      rename.addEventListener('click', () => renameFromPicker(state.picker.renameId === list.id ? null : list.id));
      row.append(rename);
    }
    fragment.append(row);
  }
  ui.listPickerOptions.replaceChildren(fragment);
}

/** One field for both: the name of a new list, or of the list whose pencil is on. */
function updatePickerForm() {
  const list = state.picker.renameId ? findList(state.store, state.picker.renameId) : null;
  ui.listPickerName.value = list ? list.name : '';
  ui.listPickerName.placeholder = list ? list.name : `${t('Nouvelle liste')} (${nextListName(state.store)})`;
  ui.listPickerForm.querySelector('label').textContent = list ? `${getLanguage() === 'en' ? 'New name for' : 'Nouveau nom de'} « ${list.name} »` : t('Nom de la nouvelle liste');
  $('listPickerCreate').replaceChildren(icon(list ? 'check' : 'plus'), element('span', '', t(list ? 'Renommer' : 'Créer')));
  for (const button of ui.listPickerOptions.querySelectorAll('[data-rename-list]')) {
    button.setAttribute('aria-pressed', String(button.dataset.renameList === list?.id));
  }
}

/** The pencil: rename this list in the field; a second tap goes back to « Créer ». */
function renameFromPicker(id) {
  state.picker.renameId = id;
  updatePickerForm();
  if (!id) return;
  ui.listPickerName.focus({ preventScroll: true });
  ui.listPickerName.select();
}

function pickList(id) {
  const picker = state.picker;
  const target = findList(state.store, id);
  if (!picker || !target) return;
  if (picker.mode === 'transfer') {
    const move = !ui.listPickerCopy.checked;
    const result = transferItems(state.store, picker.fromId, id, state.selectedHistory, { move });
    if (!checkProposedStore(state.store, result.store, state).allowed) { explainQuota(); return; }
    state.store = result.store;
    if (move && result.transferred) state.selectedHistory.clear();
    closeDialog();
    if (!persist()) return;
    renderScanResult();
    renderActiveList();
    refreshVisibleLists();
    if (result.transferred) toast(getLanguage() === 'en' ? `${plural(result.transferred, 'code')} ${move ? 'moved' : 'copied'} to « ${target.name} »` : `${plural(result.transferred, 'code')} ${move ? (result.transferred > 1 ? 'déplacés' : 'déplacé') : (result.transferred > 1 ? 'copiés' : 'copié')} vers « ${target.name} »`);
    if (result.skipped) message(getLanguage() === 'en' ? `« ${target.name} »: ${plural(result.skipped, 'code')} remained in the original list (capacity or different information).` : `« ${target.name} » : ${plural(result.skipped, 'code est resté', 'codes sont restés')} dans la liste d’origine (capacité ou informations différentes).`, 'warning');
    if (result.warnings?.length) message('Des fiches ont des informations différentes. Elles sont conservées dans leurs listes d’origine pour éviter une fusion destructive.', 'warning');
    return;
  }
  closeDialog();
  if (id !== state.store.activeId) activateList(id);
}

/** Rename the list whose pencil is on, or create: the new list receives the reads, or the selected codes. */
function submitPicker(event) {
  event.preventDefault();
  const picker = state.picker;
  if (picker?.renameId) {
    const id = picker.renameId;
    state.store = renameList(state.store, id, ui.listPickerName.value);
    picker.renameId = null;
    if (!persist()) return;
    renderActiveList();
    renderScanResult();
    refreshVisibleLists();
    // The sheet stays open on the renamed list; the keyboard goes away.
    renderPickerOptions();
    updatePickerForm();
    ui.listPickerOptions.querySelector(`[data-rename-list="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (discoveryApplies(state.capabilities, state.entitlement)) { explainQuota(); return; }
  invalidateCaptures();
  const created = createList(state.store, ui.listPickerName.value, new Date().toISOString(), { activate: picker?.mode !== 'transfer' });
  if (!created.list) { message(`Nombre maximal de listes atteint (${LIMITS.lists}).`, 'warning'); return; }
  state.store = created.store;
  if (picker?.mode === 'transfer') { pickList(created.list.id); return; }
  closeDialog();
  if (!persist()) return;
  renderActiveList();
  refreshVisibleLists();
  toast(getLanguage() === 'en' ? `« ${created.list.name} » created: new readings will go there` : `« ${created.list.name} » créée : les lectures y vont désormais`);
}

function openNameDialog(action, listId = null) {
  const list = listId ? findList(state.store, listId) : null;
  if (action === 'create' && discoveryApplies(state.capabilities, state.entitlement)) { explainQuota(); return; }
  if (action === 'create' && state.store.lists.length >= LIMITS.lists) {
    message(`Nombre maximal de listes atteint (${LIMITS.lists}) : supprime une liste pour en créer une autre.`, 'warning');
    return;
  }
  state.nameAction = { action, listId };
  ui.nameDialogTitle.textContent = t(list ? 'Renommer la liste' : 'Nouvelle liste');
  ui.nameSubmit.textContent = t(list ? 'Renommer' : 'Créer');
  ui.nameInput.value = list ? list.name : nextListName(state.store);
  openDialog(ui.nameDialog, { focus: ui.nameInput });
  ui.nameInput.select();
}

function submitName(event) {
  event.preventDefault();
  const action = state.nameAction;
  const now = new Date().toISOString();
  if (action?.action === 'rename') {
    state.store = renameList(state.store, action.listId, ui.nameInput.value);
    closeDialog();
  } else {
    if (discoveryApplies(state.capabilities, state.entitlement)) { explainQuota(); return; }
    invalidateCaptures();
    const created = createList(state.store, ui.nameInput.value, now);
    if (!created.list) { closeDialog(); message(`Nombre maximal de listes atteint (${LIMITS.lists}).`, 'warning'); return; }
    state.store = created.store;
    closeDialog();
  }
  if (!persist()) return;
  renderActiveList();
  renderScanResult();
  refreshVisibleLists();
  toast(action?.action === 'rename' ? (getLanguage() === 'en' ? 'List renamed.' : 'Liste renommée.') : (getLanguage() === 'en' ? 'List created.' : 'Liste créée.'));
}

function confirmThen({ title, text, accept, run }) {
  ui.confirmTitle.textContent = t(title);
  ui.confirmText.textContent = t(text);
  ui.confirmAccept.textContent = t(accept);
  state.confirmRun = run;
  openDialog(ui.confirmDialog, { focus: ui.confirmDialog.querySelector('[data-close-dialog]') });
}

function openListActions(id) {
  const list = findList(state.store, id);
  if (!list) return;
  state.actionListId = id;
  const action = (name) => ui.listActions.querySelector(`[data-list-action="${name}"]`);
  ui.listActionsTitle.textContent = list.name;
  action('open').hidden = workspace.screen === 'lists' && workspace.listsPage === id;
  action('activate').hidden = id === state.store.activeId;
  action('export').querySelector('span').textContent = t(host ? 'Enregistrer en CSV' : 'Exporter en CSV');
  action('share').hidden = !host || host.platform === 'windows';
  for (const name of ['export', 'share', 'clear']) action(name).disabled = list.items.length === 0;
  action('delete').disabled = state.store.lists.length <= 1;
  action('delete').title = state.store.lists.length <= 1 ? t('Il reste toujours au moins une liste.') : '';
  openDialog(ui.listActions);
}

function runListAction(name) {
  const id = state.actionListId;
  const list = findList(state.store, id);
  if (!list) { closeDialog(); return; }
  const stats = listStats(list);
  if (name === 'open') closeDialog(() => openList(id));
  else if (name === 'activate') { closeDialog(); activateList(id); }
  else if (name === 'rename') openNameDialog('rename', id);
  else if (name === 'export' || name === 'share') { closeDialog(); deliverCsv(listCsv(list), { share: name === 'share' }); }
  else if (name === 'clear') {
    confirmThen({
      title: getLanguage() === 'en' ? `Clear « ${list.name} »?` : `Vider « ${list.name} » ?`,
      text: getLanguage() === 'en' ? `${plural(stats.unique, 'code')} will be removed from the list. The reading log keeps its history.` : `${plural(stats.unique, 'code sera retiré', 'codes seront retirés')} de la liste. Le journal garde la trace des lectures.`,
      accept: 'Vider la liste',
      run: () => {
        forgetSeen(list.items);
        state.store = clearList(state.store, id).store;
        state.selectedHistory.clear();
        if (!persist()) return;
        renderScanResult();
        renderActiveList();
        refreshVisibleLists();
        toast(getLanguage() === 'en' ? `« ${list.name} » cleared` : `« ${list.name} » vidée`);
      },
    });
  } else if (name === 'delete') {
    const active = id === state.store.activeId;
    confirmThen({
      title: getLanguage() === 'en' ? `Delete « ${list.name} »?` : `Supprimer « ${list.name} » ?`,
      text: getLanguage() === 'en' ? `The list and ${plural(stats.unique, 'code')} will be deleted from this device.${active ? ' Another list will receive readings.' : ''} The reading log keeps its history.` : `La liste et ${plural(stats.unique, 'code', 'codes')} seront supprimés de cet appareil.${active ? ' Une autre liste recevra les lectures.' : ''} Le journal garde la trace des lectures.`,
      accept: 'Supprimer la liste',
      run: () => {
        const result = deleteList(state.store, id);
        if (!result.deleted) return;
        forgetSeen(list.items);
        state.store = result.store;
        if (!persist()) return;
        renderScanResult();
        renderActiveList();
        if (workspace.screen === 'lists' && workspace.listsPage === id) workspace.navigateLists('home', { replace: true });
        else refreshVisibleLists();
        toast(getLanguage() === 'en' ? `« ${list.name} » deleted${active ? ` · readings in « ${activeList(state.store).name} »` : ''}` : `« ${list.name} » supprimée${active ? ` · lectures dans « ${activeList(state.store).name} »` : ''}`);
      },
    });
  }
}

function deleteCurrentResult() {
  const record = state.current;
  const list = findList(state.store, state.detailListId);
  if (!record || !list) return;
  confirmThen({
    title: 'Retirer ce code de la liste ?',
    text: getLanguage() === 'en' ? `It will be removed from « ${list.name} » (${plural(record.count || 1, 'lecture')}). The reading log keeps its history.` : `Il sera retiré de « ${list.name} » (${plural(record.count || 1, 'lecture')}). Le journal garde la trace des lectures.`,
    accept: 'Retirer',
    run: () => {
      state.store = removeItems(state.store, list.id, new Set([historyKey(record)])).store;
      forgetSeen([record]);
      if (!persist()) return;
      renderScanResult();
      renderActiveList();
      refreshVisibleLists();
      toast('Code retiré de la liste');
    },
  });
}

/** Show the requested part of Listes; an unknown list goes back to the overview. */
function showListsPage(page) {
  if (page === 'home') renderLists();
  else if (page === 'journal') renderJournal();
  else if (findList(state.store, page)) {
    if (state.viewListId !== page) {
      state.viewListId = page;
      state.selectedHistory.clear();
      state.historyPage = 0;
      ui.searchHistory.value = '';
    }
    renderHistory();
  } else workspace.navigateLists('home', { replace: true });
}

function toggleHelp(open = ui.helpPanel.hidden) {
  ui.helpPanel.hidden = !open;
  ui.helpToggle.setAttribute('aria-expanded', String(open));
  if (open) {
    manualScanner?.cancel();
    ui.helpPanel.scrollIntoView({ block: 'start', behavior: 'instant' });
    $('helpTitle')?.focus({ preventScroll: true });
  } else ui.helpToggle.focus({ preventScroll: true });
  syncHost();
}

function bindEvents() {
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    if (button.dataset.action === 'stop-camera') {
      if (captureActive()) stopAll();
      return;
    }
    const control = { 'start-camera': ui.startCamera, 'import-image': ui.importImage }[button.dataset.action];
    if (control && !control.disabled) control.click();
  });
  ui.startCamera.addEventListener('click', () => { void prepareSound(); void startCamera(); });
  ui.autoPause.addEventListener('click', toggleAutoPause);
  ui.cameraToggle.addEventListener('click', toggleCamera);
  ui.manualScan.addEventListener('click', triggerManualScan);
  ui.scanModeManual.addEventListener('click', () => changeScanMode('manual'));
  ui.scanModeAuto.addEventListener('click', () => changeScanMode('auto'));
  ui.scanMode.addEventListener('change', () => changeScanMode(ui.scanMode.value));
  ui.manualTimeout.addEventListener('change', savePreferences);
  ui.torchToggle.addEventListener('click', () => {
    const control = state.cameraController?.describe().controls.find((entry) => entry.key === 'torch');
    if (!control || control.disabled || ui.torchToggle.disabled) return;
    void applyCameraSetting('torch', !control.value);
  });
  ui.scanAdviceAction.addEventListener('click', followAdvice);
  ui.scanShortcut.addEventListener('change', () => {
    if (ui.scanShortcut.value === 'custom' && !state.customShortcut) {
      ui.scanShortcut.value = state.shortcutSelection;
      startShortcutSession('learn');
    }
    else { stopShortcutSession(); savePreferences(); }
  });
  ui.shortcutLearn.addEventListener('click', () => startShortcutSession('learn'));
  ui.shortcutTest.addEventListener('click', () => startShortcutSession('test'));
  ui.shortcutCancel.addEventListener('click', () => stopShortcutSession('Association annulée.'));
  ui.cameraSelect.addEventListener('change', () => { if (state.running) void startCamera(); });
  for (const control of [ui.cameraResolution, ui.cameraFrameRate]) {
    control.addEventListener('change', () => {
      savePreferences();
      if (state.running) void startCamera();
    });
  }
  ui.resetCameraSettings.addEventListener('click', () => void applyCameraSetting('reset'));
  ui.cameraControlPrev.addEventListener('click', () => { state.cameraControlPage -= 1; renderCameraSettings(); });
  ui.cameraControlNext.addEventListener('click', () => { state.cameraControlPage += 1; renderCameraSettings(); });
  for (const control of [ui.scanRegion, ui.detectionProfile]) {
    control.addEventListener('change', () => {
      manualScanner.cancel();
      state.detectionRevision += 1; ui.overlayCanvas.hidden = true;
      updateScanGuide(); savePreferences();
    });
  }
  ui.uiScale.addEventListener('change', () => { updateUiScale(); savePreferences(); });
  ui.motionPreference.addEventListener('change', () => { workspace.applyMotion(ui.motionPreference.value); savePreferences(); });
  ui.densityPreference.addEventListener('change', () => { workspace.applyDensity(ui.densityPreference.value); savePreferences(); });
  ui.video.addEventListener('resize', updateScanGuide);
  watchPinch(ui.viewport, { start: beginZoom, change: changeZoom, end: endZoom });
  watchTapFocus();
  for (const type of ['loadedmetadata', 'resize', 'playing']) ui.video.addEventListener(type, relayoutVideo);
  // Watch the preview, not the video: the nudge resizes the video, and would call itself forever.
  if ('ResizeObserver' in window) new ResizeObserver(relayoutVideo).observe(ui.viewport);
  followKeyboard();
  ui.zoomReset.addEventListener('click', resetZoom);
  if (typeof ResizeObserver === 'function') new ResizeObserver(updateScanGuide).observe(ui.viewport);
  else window.addEventListener('resize', updateScanGuide);
  const historyWrap = ui.historyBody.closest('.history-table-wrap');
  if (typeof ResizeObserver === 'function') new ResizeObserver(scheduleHistoryFit).observe(historyWrap);
  else window.addEventListener('resize', scheduleHistoryFit);
  ui.beepVolume.addEventListener('input', updateVolumeLabel);
  ui.beepVolume.addEventListener('change', savePreferences);
  ui.testSound.addEventListener('click', async () => {
    const volume = normalizeVolume(ui.beepVolume.value);
    if (!volume) { toast('Volume à 0 % : augmente le curseur pour entendre le bip.'); return; }
    if (await prepareSound(true) && beep(true)) toast(`Test du son · ${volume} %`);
    else message('Le navigateur n’a pas pu jouer le son. Vérifie que l’onglet est autorisé à émettre du son et que la sortie audio est active.', 'warning');
  });
  ui.importImage.addEventListener('click', () => { prepareSound(); ui.imageInput.click(); });
  ui.imageInput.addEventListener('change', () => {
    const files = Array.from(ui.imageInput.files || []);
    ui.imageInput.value = '';
    if (files.length) void importFiles(files);
  });
  ui.copyResult.addEventListener('click', () => { if (state.current) void copyText(selectedCopyText(state.current)); });
  ui.deleteResult.addEventListener('click', deleteCurrentResult);
  // Result card on the scanner.
  ui.scanResultOpen.addEventListener('click', () => {
    const found = lastReadItem();
    if (found) revealResult(found.item, found.list.id);
  });
  ui.scanResultUndo.addEventListener('click', undoLastRead);
  // Active list: pill on the viewfinder, side panel on wide screens.
  ui.switchList.addEventListener('click', () => openListPicker('activate'));
  ui.openActiveList.addEventListener('click', () => openList(state.store.activeId));
  ui.newListAside.addEventListener('click', () => openNameDialog('create'));
  // Listes: overview, one list, journal.
  ui.newList.addEventListener('click', () => openNameDialog('create'));
  ui.importCsv.addEventListener('click', () => ui.csvInput.click());
  ui.csvInput.addEventListener('change', () => {
    const [file] = Array.from(ui.csvInput.files || []);
    ui.csvInput.value = '';
    void importCsvFile(file);
  });
  ui.exportAll.addEventListener('click', () => deliverCsv(allListsCsv()));
  ui.enableMemory.addEventListener('click', () => {
    ui.keepHistory.checked = true;
    savePreferences();
    applyMemorySetting();
    toast('Listes mémorisées sur cet appareil');
  });
  ui.openJournal.addEventListener('click', () => workspace.navigateLists('journal'));
  for (const back of [ui.listBack, ui.journalBack]) back.addEventListener('click', () => workspace.navigateLists('home'));
  ui.activateList.addEventListener('click', () => activateList(viewedList().id));
  ui.listMenu.addEventListener('click', () => openListActions(viewedList().id));
  ui.moveSelection.addEventListener('click', () => { if (state.selectedHistory.size) openListPicker('transfer'); });
  ui.searchJournal.addEventListener('input', renderJournal);
  ui.exportJournal.addEventListener('click', () => deliverCsv(journalCsv()));
  ui.shareJournal.addEventListener('click', () => deliverCsv(journalCsv(), { share: true }));
  ui.clearJournal.addEventListener('click', () => confirmThen({
    title: 'Effacer le journal ?',
    text: `${plural(state.journal.length, 'lecture sera effacée', 'lectures seront effacées')} du journal. Les listes ne changent pas.`,
    accept: 'Effacer le journal',
    run: () => {
      state.journal = [];
      if (state.lastRead) state.lastRead = { ...state.lastRead, journalId: null };
      if (!persist()) return;
      refreshVisibleLists();
      toast('Journal effacé');
    },
  }));
  // Dialogs.
  for (const dialog of [ui.resultDialog, ui.listPicker, ui.nameDialog, ui.confirmDialog, ui.listActions, ...(inventoryUI?.dialogs || [])]) {
    dialog.addEventListener('close', () => dialogClosed(dialog));
    dialog.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab' || !dialog.open) return;
      const controls = [...dialog.querySelectorAll('button,input,textarea,select,a[href],summary,[tabindex]')]
        .filter((element) => !element.disabled && element.tabIndex >= 0 && element.getClientRects().length > 0);
      if (!controls.length) { event.preventDefault(); return; }
      const current = document.activeElement, first = controls[0], last = controls.at(-1);
      if (!dialog.contains(current) || (event.shiftKey ? current === first : current === last)) {
        event.preventDefault(); (event.shiftKey ? last : first).focus();
      }
    });
    // A tap on the dimmed backdrop closes the dialog.
    dialog.addEventListener('click', (event) => { if (event.target === dialog) closeDialog(); });
  }
  document.addEventListener('click', (event) => {
    if (event.target.closest?.('[data-close-dialog]')) closeDialog();
  });
  window.addEventListener('popstate', dialogPopState);
  ui.listPickerForm.addEventListener('submit', submitPicker);
  ui.listPickerManage.addEventListener('click', () => closeDialog(() => workspace.navigate('lists')));
  ui.nameForm.addEventListener('submit', submitName);
  ui.confirmAccept.addEventListener('click', () => {
    const run = state.confirmRun;
    state.confirmRun = null;
    closeDialog(run);
  });
  ui.listActions.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-list-action]');
    if (button && !button.disabled) runListAction(button.dataset.listAction);
  });
  ui.openLink.addEventListener('click', () => {
    const url = state.current && safeHttpUrl(state.current.text);
    if (url && !host?.openUrl(url)) window.open(url, '_blank', 'noopener,noreferrer');
  });
  ui.searchHistory.addEventListener('input', () => {
    state.historyPage = 0;
    state.pendingDeleteBatch = null;
    renderHistory();
  });
  ui.historyPagePrevious.addEventListener('click', () => changeHistoryPage(-1));
  ui.historyPageNext.addEventListener('click', () => changeHistoryPage(1));
  ui.selectAllHistory.addEventListener('change', () => {
    state.selectedHistory = selectVisibleHistory(viewedList().items, state.selectedHistory, filteredHistory(), ui.selectAllHistory.checked);
    state.pendingDeleteBatch = null;
    renderHistory();
  });
  ui.clearSelection.addEventListener('click', () => {
    state.selectedHistory.clear();
    state.pendingDeleteBatch = null;
    renderHistory();
    (ui.selectAllHistory.disabled ? ui.searchHistory : ui.selectAllHistory).focus({ preventScroll: true });
  });
  ui.deleteSelection.addEventListener('click', () => {
    if (!state.selectedHistory.size) return;
    state.pendingDeleteBatch = new Set(state.selectedHistory);
    renderHistory();
    ui.cancelDeleteSelection.focus({ preventScroll: true });
    ui.deleteSelectionConfirm.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });
  ui.cancelDeleteSelection.addEventListener('click', () => cancelDeleteSelection());
  ui.confirmDeleteSelection.addEventListener('click', deleteSelectedScans);
  ui.exportCsv.addEventListener('click', exportHistory);
  ui.shareCsv.addEventListener('click', shareHistory);
  ui.toggleTheme.addEventListener('click', () => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    updateThemeLabel(); savePreferences();
  });
  ui.helpToggle.addEventListener('click', () => toggleHelp());
  ui.closeHelp?.addEventListener('click', () => toggleHelp(false));
  for (const control of [ui.formatSelect, ui.autoCopy, ui.copyMode, ui.beepEnabled, ui.keepHistory, ui.tryHarder, ui.autoTorch].filter(Boolean)) {
    control.addEventListener('change', () => {
      savePreferences();
      if (control === ui.keepHistory) applyMemorySetting();
      if (control === ui.beepEnabled) { if (ui.beepEnabled.checked) void prepareSound(); else keepAudioAwake(false); }
      if (control === ui.formatSelect || control === ui.tryHarder) {
        manualScanner.cancel();
        state.detectionRevision += 1; ui.overlayCanvas.hidden = true;
      }
      if (control === ui.formatSelect) { state.seen.clear(); state.visibleCodes.clear(); }
      if (control === ui.autoTorch) {
        // Unticked, the option leaves a lit lamp lit, now in the user's hands; ticked again, it starts afresh.
        state.torchAuto = false;
        state.torchIdle = null;
        state.torchUserOff = false;
      }
    });
  }
  document.addEventListener('keydown', (event) => {
    if (handleScanShortcut(event)) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
      event.preventDefault();
      if (!ui.importImage.disabled) ui.importImage.click();
    }
    // An open dialog closes itself on Escape.
    if (event.key === 'Escape' && !state.dialog) {
      if (state.pendingDeleteBatch) cancelDeleteSelection();
      else if (!ui.helpPanel.hidden) toggleHelp(false);
      else if (manualScanner.isBusy) manualScanner.cancel();
      else stopAll();
    }
  });
  document.addEventListener('keyup', (event) => state.pressedKeys.delete(event.code || event.key));
  window.addEventListener('blur', () => {
    state.pressedKeys.clear();
    if (state.shortcutSession) stopShortcutSession('Association interrompue. Relance-la pour réessayer.');
  });
  document.addEventListener('paste', (event) => {
    const files = Array.from(event.clipboardData?.files || []);
    if (files.some((file) => file.type.startsWith('image/'))) {
      event.preventDefault(); void importFiles(files);
    }
  });
  document.addEventListener('dragover', (event) => {
    if (Array.from(event.dataTransfer?.types || []).includes('Files')) {
      event.preventDefault();
      ui.viewport.classList.add('is-dragging');
    }
  });
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) ui.viewport.classList.remove('is-dragging');
  });
  document.addEventListener('drop', (event) => {
    event.preventDefault();
    ui.viewport.classList.remove('is-dragging');
    const files = Array.from(event.dataTransfer?.files || []);
    // A dropped CSV becomes a list; images are read.
    const csv = files.find((file) => /\.csv$/i.test(file.name) || file.type === 'text/csv');
    if (csv) void importCsvFile(csv);
    else if (files.length) void importFiles(files);
  });
  for (const type of ['touchend', 'click', 'keydown']) {
    document.addEventListener(type, () => {
      if (state.audio && state.audio.state !== 'running' && ui.beepEnabled.checked) void prepareSound();
    }, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { state.ocrAbort?.abort(); if (state.importing) stopAll(); }
    if (document.hidden) { persistNow(); keepAudioAwake(false); }
    if (document.hidden && state.shortcutSession) stopShortcutSession('Association interrompue.');
    if (document.hidden && (state.running || state.starting)) {
      releaseCamera();
      status('Caméra arrêtée — fenêtre en arrière-plan');
    }
    syncHost();
  });
  // The system bar colours follow the layout (mobile bar or desktop sidebar).
  if (host) window.addEventListener('resize', () => requestAnimationFrame(syncHost));
  window.addEventListener('pagehide', () => { persistNow(); stopAll(); });
  navigator.mediaDevices?.addEventListener?.('devicechange', () => void listCameras());
}

async function boot() {
  // Start the decoder worker first: its WebAssembly compiles while the
  // interface is being built.
  const decoderReady = decoder.init();
  decoderReady.catch(() => {});
  host = connectHost(window);
  if (host?.supportsRequests) state.capabilities = { edition: 'store', ocr: false, purchases: false };
  let localStorageAccess;
  try { localStorageAccess = window.localStorage; }
  catch { localStorageAccess = { getItem() { throw new Error('Stockage local inaccessible.'); } }; }
  persistence = createPersistence(localStorageAccess);
  if (host) prepareHost();
  manualScanner = createManualScanner({
    capture: captureManualFrame,
    decode: async (frame, { signal, budgetMs }) => {
      const started = performance.now();
      const results = await decodeImage(frame.image, {
        mode: frame.mode, profile: frame.profile, tryHarder: frame.tryHarder,
        region: 'center', signal, budgetMs: Math.min(budgetMs, frame.profile === 'precision' ? 700 : 350),
      });
      if (!signal.aborted && frame.cameraToken === state.cameraToken && frame.revision === state.detectionRevision) {
        ui.scanMetrics.textContent = `${frame.width} × ${frame.height} · analyse ${Math.round(performance.now() - started)} ms`;
      }
      return results;
    },
    accept: (result, frame) => {
      if (!state.running || frame.cameraToken !== state.cameraToken || frame.revision !== state.detectionRevision || frame.geometry !== videoGeometry() ||
          ui.scanMode.value === 'auto' || !isScannerSurface() || document.hidden) return false;
      const accepted = acceptResult(result, 'manual', frame);
      if (accepted) confirmCameraScan();
      return accepted;
    },
    onState: manualStateChanged,
  });
  loadPreferences();
  // Mark the original template before route initialization can render records.
  markStaticTranslations();
  workspace = createWorkspaceUI({
    onScreenChange: ({ screen, reason, settingsPage, listsPage }) => {
      state.pressedKeys.clear();
      if (screen !== 'scanner') manualScanner.cancel();
      if ((screen !== 'settings' || (settingsPage && settingsPage !== 'trigger')) && state.shortcutSession) stopShortcutSession('Association interrompue.');
      // Settings retain the same live preview so hardware adjustments stay visible.
      // Leaving it for the lists also invalidates a pending prompt.
      if (screen === 'lists' && (state.running || state.starting)) releaseCamera();
      if (screen === 'scanner' && state.running && ui.scanMode.value !== 'auto') status('Visée manuelle', 'aiming');
      if (reason !== 'init') {
        state.pendingDeleteBatch = null;
        ui.helpPanel.hidden = true;
        ui.helpToggle.setAttribute('aria-expanded', 'false');
      }
      if (screen === 'lists') showListsPage(listsPage);
      const cameraToken = state.cameraToken;
      requestAnimationFrame(() => {
        setControls();
        scheduleHistoryFit();
        if (screen === 'settings') renderCameraSettings();
        updateScanGuide();
        // Some mobile browsers pause media when its DOM container changes.
        // Resume only this still-active session, never a stopped/replaced stream.
        if (state.running && cameraToken === state.cameraToken && ui.video.paused) {
          void ui.video.play().catch(() => {
            if (state.running && cameraToken === state.cameraToken) {
              releaseCamera();
              message('La caméra a été mise en pause par le navigateur. Relance-la pour continuer.', 'warning');
            }
          });
        }
      });
    },
  });
  workspace.applyMotion(ui.motionPreference.value);
  workspace.applyDensity(ui.densityPreference.value);
  mountInventory();
  translateStatic();
  bindEvents();
  // The app sends its state and any shared images once the page answers.
  host?.hello({ app: 'ScanCam', version: __SCANCAM_VERSION__ });
  await refreshCapabilities();
  updateShortcutControls();
  // A reload never reopens a dialog: drop the entry it may have left behind.
  if (window.history.state?.scancamDialog) {
    try {
      const { scancamDialog, ...entry } = window.history.state;
      window.history.replaceState(entry, '', window.location.href);
    } catch { /* Optional. */ }
  }
  renderActiveList();
  renderScanResult();
  if (workspace.screen === 'lists') showListsPage(workspace.listsPage);
  setControls();
  renderCameraSettings();
  status('Chargement du lecteur…', 'loading');
  ui.engineStatus.textContent = 'Chargement…';
  try {
    const decoderMode = await decoderReady;
    document.documentElement.dataset.decoder = decoderMode;
    console.info(`ScanCam ${__SCANCAM_VERSION__} : moteur de lecture prêt (${decoderMode === 'worker' ? 'fil séparé' : 'dans la page'}).`);
    ui.engineStatus.title = decoderMode === 'worker' ? 'Analyse dans un fil séparé : l’interface reste fluide.'
      : 'Analyse dans la page : ce navigateur n’a pas pu démarrer de fil séparé.';
    state.ready = true;
    ui.engineStatus.textContent = 'Prêt · hors ligne';
    ui.engineStatus.dataset.state = 'success';
    status('Prêt à lire');
    setControls();
    void listCameras();
    flushSharedFiles();
  } catch (error) {
    console.error(`ScanCam ${__SCANCAM_VERSION__} : moteur de lecture indisponible (${error?.cause?.message || error?.message || error}).`);
    ui.engineStatus.textContent = 'Lecteur indisponible';
    status('Erreur de chargement', 'error');
    message('Le moteur de lecture n’a pas pu démarrer. Recharge ScanCam dans une version récente de ton navigateur. Pour le fichier téléchargé, vérifie que ScanCam.html est complet.', 'error');
  }
}

void boot();
