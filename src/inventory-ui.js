import { t, markStaticTranslations } from './i18n.js';
import { discoveryApplies, inventorySize } from './commercial.js';

function node(tag, text, className = '') { const el = document.createElement(tag); if (text) el.textContent = text; el.className = className; return el; }
function button(text, id, action) { const el = node('button', text, 'button button-secondary button-compact'); el.type = 'button'; if (id) el.id = id; el.addEventListener('click', action); return el; }
function field(form, label, name, { multiline = false, required = false, max = 160 } = {}) {
  const wrap = node('label', '', 'inventory-field'); wrap.append(node('span', label));
  const input = document.createElement(multiline ? 'textarea' : 'input'); input.name = name; input.id = `${form.id}-${name}`;
  input.maxLength = max; input.required = required; input.spellcheck = false; input.autocomplete = 'off';
  if (!multiline) input.type = 'text';
  wrap.append(input); form.append(wrap); return input;
}
function dialog(id, title) {
  const el = node('dialog', '', 'sheet inventory-sheet'); el.id = id; el.setAttribute('aria-labelledby', `${id}-title`);
  const body = node('div', '', 'sheet-inner'); const h = node('h2', title); h.id = `${id}-title`;
  body.append(h); el.append(body); document.body.append(el); return { el, body, title: h };
}
const FIELDS = [['serial', 'Numéro de série'], ['product', 'Référence produit'], ['state', 'État du matériel'], ['location', 'Emplacement'], ['equipmentType', 'Type de matériel'], ['note', 'Note']];

export function mountInventoryUI(api) {
  let detail = null, editing = null, contextList = null, captureSession = null, restoring = null;
  let restoreSelection = 0, restoreName = '';
  const textButton = button('Aa', 'inventoryCapture', () => showCapture());
  textButton.title = textButton.ariaLabel = 'Saisir / lire du texte';
  document.querySelector('.scan-context').append(textButton);
  const filesButton = button('Fichiers', 'inventoryFiles', () => showFiles());
  document.querySelector('.lists-actions').append(filesButton);
  const editButton = button('Modifier la fiche', 'inventoryEdit', () => showEditor());
  document.querySelector('#resultDialog .result-actions').append(editButton);
  const contextButton = button('Contexte des prochaines lectures', 'inventoryContext', () => showContext());
  document.querySelector('#dataTitle').closest('section').append(contextButton);
  const commerceButton = button('Édition et achat', 'inventoryCommerce', () => { render(); api.openDialog(commerce.el); });
  document.querySelector('#dataTitle').closest('section').append(commerceButton);
  const languageLabel = node('label', 'Langue', 'inventory-language');
  const languageSelect = document.createElement('select'); languageSelect.id = 'languageSelect';
  languageSelect.append(new Option('Français', 'fr'), new Option('English', 'en'));
  languageSelect.addEventListener('change', () => api.onLanguage(languageSelect.value)); languageLabel.append(languageSelect);
  document.querySelector('[data-settings-page="appearance"]').append(languageLabel);

  const editor = dialog('inventoryEditor', 'Fiche matériel'); const editForm = document.createElement('form'); editForm.id = 'equipmentForm';
  const editFields = Object.fromEntries(FIELDS.map(([key, label]) => [key, field(editForm, label, key, { multiline: key === 'note', max: key === 'note' ? 4000 : 160 })]));
  editForm.append(node('p', 'Les lectures répétées ne sont pas une quantité de matériel.', 'control-help'));
  const editActions = node('div', '', 'confirm-actions');
  editActions.append(button('Annuler', null, () => api.closeDialog())); const editSave = button('Enregistrer', 'saveEquipment', () => {}); editSave.type = 'submit'; editActions.append(editSave); editForm.append(editActions);
  editForm.addEventListener('submit', (event) => { event.preventDefault(); if (!editing) return; if (api.onEdit(editing, Object.fromEntries(FIELDS.map(([key]) => [key, editFields[key].value])))) api.closeDialog(); });
  editor.body.append(editForm);

  const context = dialog('inventoryDefaults', 'Contexte des prochaines lectures'); const contextForm = document.createElement('form'); contextForm.id = 'contextForm';
  contextForm.append(node('p', 'Les valeurs préremplies ne modifient pas les anciennes captures.', 'control-help'));
  const contextFields = Object.fromEntries(FIELDS.slice(2).map(([key, label]) => [key, field(contextForm, label, key, { multiline: key === 'note', max: key === 'note' ? 4000 : 160 })]));
  const contextActions = node('div', '', 'confirm-actions'); contextActions.append(button('Annuler', null, () => api.closeDialog()));
  const saveContext = button('Enregistrer', 'saveContext', () => {}); saveContext.type = 'submit'; contextActions.append(saveContext); contextForm.append(contextActions);
  contextForm.addEventListener('submit', (event) => { event.preventDefault(); if (api.onContext(contextList, Object.fromEntries(Object.entries(contextFields).map(([key, input]) => [key, input.value])))) api.closeDialog(); });
  context.body.append(contextForm);

  const capture = dialog('inventoryText', 'Saisir un code ou du texte'); const captureForm = document.createElement('form'); captureForm.id = 'captureForm';
  const ocrHint = node('p', '', 'control-help'); const ocrActions = node('div', '', 'inventory-buttons');
  const ocrButton = button('Lire le texte cadré', 'readPrintedText', () => runOcr());
  const imageInput = document.createElement('input'); imageInput.type = 'file'; imageInput.accept = 'image/jpeg,image/png'; imageInput.hidden = true;
  const ocrImage = button('Lire une image', 'readPrintedImage', () => imageInput.click());
  imageInput.addEventListener('change', () => { const file = imageInput.files[0]; imageInput.value = ''; if (file) void runOcr(file); });
  ocrActions.append(ocrButton, ocrImage, imageInput);
  const captureText = field(captureForm, 'Contenu / identifiant', 'text', { multiline: true, required: true, max: 100000 });
  const captureSerial = field(captureForm, 'Numéro de série', 'serial'); const captureProduct = field(captureForm, 'Référence produit', 'product');
  const rawDetails = document.createElement('details'); rawDetails.append(node('summary', 'Texte OCR original'));
  const ocrRaw = document.createElement('textarea'); ocrRaw.readOnly = true; ocrRaw.id = 'ocrOriginal'; rawDetails.append(ocrRaw); rawDetails.hidden = true;
  const candidates = document.createElement('select'); candidates.id = 'ocrCandidates'; candidates.ariaLabel = 'Choisir un candidat';
  const candidateActions = node('div', '', 'inventory-buttons'); candidateActions.hidden = true;
  candidateActions.append(candidates, button('Utiliser comme série', 'candidateSerial', () => { captureSerial.value = candidates.value; }), button('Utiliser comme référence', 'candidateProduct', () => { captureProduct.value = candidates.value; }));
  const captureActions = node('div', '', 'confirm-actions'); captureActions.append(button('Annuler', null, () => api.closeDialog()));
  const captureSave = button('Ajouter à la liste', 'saveCapture', () => {}); captureSave.type = 'submit'; captureActions.append(captureSave); captureForm.append(rawDetails, candidateActions, captureActions);
  capture.body.append(ocrHint, ocrActions, captureForm);
  captureForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (api.onCapture({ text: captureText.value, serial: captureSerial.value, product: captureProduct.value, ocrText: ocrRaw.value }, captureSession)) api.closeDialog();
  });
  capture.el.addEventListener('close', () => { api.cancelOcr(); ocrRaw.value = ''; captureSession = null; });

  const files = dialog('inventoryFileDialog', 'Fichiers'); const scopeLabel = node('label', 'Périmètre', 'inventory-field'); const scope = document.createElement('select'); scope.id = 'exportScope';
  for (const [value, label] of [['current', 'Liste entière'], ['filtered', 'Résultats filtrés'], ['selection', 'Sélection (toutes les pages)'], ['all', 'Toutes les listes'], ['journal', 'Journal']]) scope.append(new Option(label, value));
  scopeLabel.append(scope); files.body.append(scopeLabel);
  files.body.append(node('p', 'Excel conserve les identifiants en texte. Le CSV nécessite des colonnes texte à l’import. JSON conserve toutes les métadonnées.', 'control-help'));
  const exportActions = node('div', '', 'inventory-buttons');
  exportActions.append(button('Exporter CSV', 'exportInventoryCsv', () => api.onExport('csv', scope.value)), button('Exporter Excel', 'exportXlsx', () => api.onExport('xlsx', scope.value)), button('Sauvegarde complète', 'backupInventory', () => api.onBackup()), button('Copie de récupération', 'recoveryInventory', () => api.onRecovery())); files.body.append(exportActions);
  const restoreInput = document.createElement('input'); restoreInput.type = 'file'; restoreInput.accept = 'application/json,.json'; restoreInput.hidden = true;
  files.body.append(node('h3', 'Restaurer une sauvegarde'), node('p', 'Aucune donnée ne change avant confirmation.', 'control-help'), button('Choisir un fichier JSON', 'chooseRestore', () => restoreInput.click()), restoreInput);
  const preview = node('p', '', 'restore-preview'); preview.id = 'restorePreview'; preview.setAttribute('role', 'status');
  const restoreMode = document.createElement('select'); restoreMode.id = 'restoreMode'; restoreMode.ariaLabel = 'Restaurer une sauvegarde';
  restoreMode.append(new Option('Remplacer après sauvegarde', 'replace'), new Option('Ajouter les listes', 'merge'));
  const confirmRestore = button('Confirmer la restauration', 'confirmRestore', () => { if (restoring && api.onRestore(restoring, restoreMode.value)) { restoring = null; preview.textContent = ''; confirmRestore.disabled = true; } }); confirmRestore.disabled = true;
  restoreMode.addEventListener('change', () => { if (restoring) preview.textContent = `${restoreName}\n${api.restoreSummary(restoring, restoreMode.value)}`; });
  restoreInput.addEventListener('change', async () => {
    const selection = ++restoreSelection;
    const file = restoreInput.files[0]; restoreInput.value = ''; restoring = null; confirmRestore.disabled = true;
    restoreName = file?.name || ''; preview.textContent = '';
    if (!file) return;
    try {
      const prepared = await api.onPrepareRestore(file);
      if (selection !== restoreSelection || !files.el.open) return;
      restoring = prepared; preview.textContent = `${restoreName}\n${api.restoreSummary(restoring, restoreMode.value)}`; confirmRestore.disabled = false;
    } catch (error) { if (selection === restoreSelection && files.el.open) preview.textContent = error.message; }
  });
  files.el.addEventListener('close', () => {
    restoreSelection += 1; restoring = null; restoreName = '';
    preview.textContent = ''; confirmRestore.disabled = true;
  });
  files.body.append(preview, restoreMode, confirmRestore, button('Fermer', null, () => api.closeDialog()));

  const commerce = dialog('inventoryPurchase', 'Édition et achat'); const commerceStatus = node('p', '', 'commerce-status'); commerceStatus.id = 'commerceStatus'; commerceStatus.setAttribute('role', 'status');
  const usage = node('p', '', 'control-help'); usage.id = 'discoveryUsage'; const purchase = button('Débloquer définitivement', 'purchaseUnlock', () => api.onPurchase('purchase'));
  const restorePurchase = button('Restaurer les achats', 'restorePurchase', () => api.onPurchase('restore'));
  commerce.body.append(commerceStatus, usage, node('p', 'Un seul achat, sans abonnement. Chaque magasin gère son propre achat.', 'control-help'), purchase, restorePurchase,
    node('p', 'La consultation, la copie, les exports et la restauration restent accessibles.', 'control-help'),
    node('p', 'Capacité technique : 100 listes, 2 000 codes par liste ; journal des 1 000 dernières lectures.', 'control-help'), button('Fermer', null, () => api.closeDialog()));

  function showEditor() {
    if (!detail?.item || !detail.listId) return; editing = { ...detail };
    for (const [key] of FIELDS) editFields[key].value = detail.item[key] || '';
    api.openDialog(editor.el, { focus: editFields.serial });
  }
  function showContext() {
    const list = api.getActiveList(); contextList = list.id;
    for (const [key, input] of Object.entries(contextFields)) input.value = list.context?.[key] || '';
    api.openDialog(context.el);
  }
  function showCapture() {
    captureSession = api.beginTextCapture(); if (!captureSession) return;
    captureForm.reset(); rawDetails.hidden = true; candidateActions.hidden = true; ocrRaw.value = ''; render();
    api.openDialog(capture.el, { focus: captureText });
  }
  async function runOcr(file) {
    ocrButton.disabled = ocrImage.disabled = true;
    const session = captureSession;
    try {
      const result = await api.onOcr(file, session);
      if (!result || captureSession !== session || !capture.el.open) return;
      ocrRaw.value = result.text; captureText.value = result.text; rawDetails.hidden = false;
      candidates.replaceChildren(...result.candidates.map((text) => new Option(text, text))); candidateActions.hidden = !result.candidates.length;
    } catch (error) { api.notify(error.message, 'error'); }
    finally { render(); }
  }
  function showFiles() { scope.value = api.defaultExportScope(); api.openDialog(files.el); }
  function render() {
    const state = api.getState();
    textButton.disabled = state.storageBlocked;
    editButton.hidden = !detail?.listId; editButton.disabled = contextButton.disabled = state.storageBlocked;
    ocrHint.textContent = t(state.capabilities.ocr ? 'OCR local : vérifie les caractères avant de valider, notamment O/0 et I/1.' : 'OCR indisponible sur cette édition. La saisie manuelle reste disponible.');
    ocrButton.disabled = !state.capabilities.ocr || !state.running || Boolean(state.ocrAbort);
    ocrImage.disabled = !state.capabilities.ocr || Boolean(state.ocrAbort);
    captureSave.disabled = Boolean(state.ocrAbort) || state.storageBlocked;
    commerceButton.hidden = state.capabilities.edition === 'free';
    const entitlement = state.entitlement;
    const labels = { purchasing: 'Achat en cours…', pending: 'Achat en attente', cancelled: 'Achat annulé', unavailable: 'Achat indisponible', revoked: 'Droit révoqué' };
    commerceStatus.textContent = t(state.capabilities.edition === 'free' ? 'Édition gratuite' : entitlement.owned ? entitlement.source === 'legacy' ? 'Droit hérité : fonctions conservées' : 'Application débloquée' : labels[entitlement.state] || 'Découverte : une liste, 30 codes distincts');
    const size = inventorySize(state.store); usage.textContent = discoveryApplies(state.capabilities, entitlement) ? `${size.codes} / 30 · ${size.lists} / 1` : '';
    purchase.textContent = `${t('Débloquer définitivement')}${entitlement.price ? ` — ${entitlement.price}` : ''}`;
    purchase.disabled = !state.capabilities.purchases || !entitlement.price || entitlement.owned || state.purchaseBusy || entitlement.state === 'pending';
    restorePurchase.disabled = !state.capabilities.purchases || state.purchaseBusy;
  }
  // Register only newly created UI copy, before any user record or OCR candidate
  // is rendered. Canonical labels allow English reloads to switch back to French.
  for (const element of [textButton, filesButton, editButton, contextButton, commerceButton,
    languageLabel, editor.el, capture.el, context.el, files.el, commerce.el]) markStaticTranslations(element);
  render();
  return { render, setDetail(item, listId) { detail = { item, listId }; render(); }, showCapture, showFiles,
    showCommerce() { render(); api.openDialog(commerce.el); },
    dialogs: [editor.el, capture.el, context.el, files.el, commerce.el], languageSelect };
}
