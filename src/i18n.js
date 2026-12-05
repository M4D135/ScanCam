/** Essential collection and inventory journeys. Scanned/user text never enters
 * this dictionary. Static labels are marked explicitly, not translated by a DOM
 * observer that could accidentally rewrite a serial number. */
let language = 'fr';
const EN = {
  'Inventaire': 'Inventory', 'Fiche matériel': 'Equipment details', 'Modifier la fiche': 'Edit equipment',
  'Saisir / lire du texte': 'Enter / read text', 'Saisir un code ou du texte': 'Enter a code or text',
  'Contenu / identifiant': 'Content / identifier', 'Numéro de série': 'Serial number', 'Référence produit': 'Product reference',
  'État du matériel': 'Equipment status', 'Emplacement': 'Location', 'Type de matériel': 'Equipment type', 'Note': 'Note',
  'Enregistrer': 'Save', 'Ajouter à la liste': 'Add to list', 'Annuler': 'Cancel', 'Fermer': 'Close',
  'Contexte des prochaines lectures': 'Defaults for next readings', 'Lire le texte cadré': 'Read framed text',
  'Lire une image': 'Read an image', 'OCR indisponible sur cette édition. La saisie manuelle reste disponible.': 'OCR is unavailable in this edition. Manual entry remains available.',
  'OCR local : vérifie les caractères avant de valider, notamment O/0 et I/1.': 'Local OCR: check characters before confirming, especially O/0 and I/1.',
  'Texte OCR original': 'Original OCR text', 'Choisir un candidat': 'Choose a candidate', 'Utiliser comme série': 'Use as serial', 'Utiliser comme référence': 'Use as reference',
  'Les valeurs préremplies ne modifient pas les anciennes captures.': 'These defaults do not change previous captures.',
  'Les lectures répétées ne sont pas une quantité de matériel.': 'Repeated readings are not an equipment quantity.',
  'Fichiers': 'Files', 'Périmètre': 'Scope', 'Liste entière': 'Entire list', 'Résultats filtrés': 'Filtered results',
  'Sélection (toutes les pages)': 'Selection (all pages)', 'Toutes les listes': 'All lists', 'Journal': 'Reading log',
  'Exporter CSV': 'Export CSV', 'Exporter Excel': 'Export Excel', 'Sauvegarde complète': 'Full backup',
  'Copie de récupération': 'Recovery copy', 'Restaurer une sauvegarde': 'Restore a backup', 'Choisir un fichier JSON': 'Choose a JSON file',
  'Remplacer après sauvegarde': 'Replace after backup', 'Ajouter les listes': 'Add the lists', 'Confirmer la restauration': 'Confirm restore',
  'Aucune donnée ne change avant confirmation.': 'No data changes before confirmation.',
  'Excel conserve les identifiants en texte. Le CSV nécessite des colonnes texte à l’import. JSON conserve toutes les métadonnées.': 'Excel keeps identifiers as text. CSV requires text columns when importing. JSON preserves all metadata.',
  'Édition et achat': 'Edition and purchase', 'Débloquer définitivement': 'Unlock permanently', 'Restaurer les achats': 'Restore purchases',
  'Un seul achat, sans abonnement. Chaque magasin gère son propre achat.': 'One purchase, no subscription. Each store manages its own purchase.',
  'La consultation, la copie, les exports et la restauration restent accessibles.': 'Viewing, copying, exports and restore remain available.',
  'Édition gratuite': 'Free edition', 'Droit hérité : fonctions conservées': 'Legacy entitlement: existing features retained',
  'Application débloquée': 'App unlocked', 'Achat en attente': 'Payment pending', 'Achat en cours…': 'Purchasing…',
  'Achat annulé': 'Purchase cancelled', 'Achat indisponible': 'Purchase unavailable', 'Droit révoqué': 'Entitlement revoked',
  'Découverte : une liste, 30 codes distincts': 'Discovery: one list, 30 distinct codes',
  'Capacité technique : 100 listes, 2 000 codes par liste ; journal des 1 000 dernières lectures.': 'Technical capacity: 100 lists, 2,000 codes per list; log of the last 1,000 readings.',
  'Langue': 'Language', 'Français': 'French', 'Anglais': 'English',
  'Aucune caméra active': 'No active camera', 'Activer la caméra': 'Start camera', 'Activer la webcam': 'Start webcam',
  'Activer': 'Start', 'Arrêter': 'Stop', 'Scanner': 'Scan', 'Analyse…': 'Analysing…', 'Manuel': 'Manual', 'Auto': 'Auto',
  'Ouvrir une image': 'Open image', 'Image': 'Image', 'Lampe': 'Torch', 'Pause': 'Pause', 'Reprendre': 'Resume',
  'Listes': 'Lists', 'Réglages': 'Settings', 'Nouvelle liste': 'New list', 'Importer': 'Import', 'Tout exporter': 'Export all',
  'Navigation principale': 'Main navigation', 'Écrans de ScanCam': 'ScanCam screens',
  'ScanCam, aller au scanner': 'ScanCam, go to scanner', 'Aller au contenu': 'Skip to content', 'Afficher l’aide': 'Show help',
  'Aucun code lu pour l’instant': 'No code read yet', 'Aucun code dans cette liste.': 'No codes in this list.',
  'Rechercher dans la liste': 'Search the list', 'Rechercher un code, une référence…': 'Search a code or reference…',
  'Rechercher dans le journal': 'Search the reading log', 'Rechercher un code, une liste…': 'Search a code or list…',
  'Aucun résultat pour cette recherche.': 'No results match this search.',
  'Aucun code dans cette liste : les prochaines lectures arriveront ici.': 'No codes in this list: the next readings will appear here.',
  'lecture': 'reading', 'lectures': 'readings', 'Sélectionner': 'Select', 'Désélectionner': 'Deselect', 'Afficher': 'Show',
  'Retour aux listes': 'Back to lists', 'Utiliser': 'Use', 'Plus': 'More', 'Autres actions': 'More actions',
  'Autres actions sur la liste': 'More list actions', 'Pages de la liste': 'List pages', 'Page précédente': 'Previous page', 'Page suivante': 'Next page',
  'Codes de la liste, du plus récent au plus ancien': 'List codes, newest first', 'Sélection': 'Selection',
  'Date et heure': 'Date and time', 'Date et heure de dernière lecture': 'Date and time of last reading',
  'Vers une liste': 'To a list', 'Chaque lecture, dans l’ordre, toutes listes confondues': 'Every reading, in order, across all lists',
  'Importer un CSV exporté par ScanCam': 'Import a CSV exported by ScanCam',
  'Ces listes ne sont pas mémorisées : elles disparaîtront à la fermeture de la page.': 'These lists are not saved: they will disappear when the page closes.',
  'Sélectionner tous les résultats filtrés, sur toutes les pages': 'Select all filtered results, across all pages',
  'Tout désélectionner': 'Deselect all', 'Actions sur les scans sélectionnés': 'Actions for selected scans',
  'Déplacer ou copier les scans sélectionnés vers une autre liste': 'Move or copy selected scans to another list',
  'Supprimer les scans sélectionnés': 'Delete selected scans', 'Supprimer la sélection ?': 'Delete the selection?', 'Supprimer la sélection': 'Delete selection',
  'Seules les lignes sélectionnées seront supprimées.': 'Only selected rows will be deleted.',
  'Les 1 000 dernières lectures, même effacées d’une liste.': 'The last 1,000 readings, including those removed from a list.',
  'Effacer': 'Clear', 'Ouvrir': 'Open', 'Utiliser pour les lectures': 'Use for readings',
  'Exporter en CSV': 'Export as CSV', 'Enregistrer en CSV': 'Save as CSV', 'Partager en CSV': 'Share as CSV',
  'Vider la liste': 'Clear the list', 'Supprimer la liste': 'Delete the list', 'Liste active': 'Active list',
  'Choisis la liste qui recevra les codes sélectionnés.': 'Choose the list that will receive the selected codes.',
  'Les prochaines lectures iront dans la liste choisie.': 'The next readings will go to the selected list.',
  'Nom de la nouvelle liste': 'New list name', 'Il reste toujours au moins une liste.': 'At least one list must remain.',
  'Retirer ce code de la liste ?': 'Remove this code from the list?', 'Retirer': 'Remove', 'Code retiré de la liste': 'Code removed from the list',
  'Des fiches ont des informations différentes. Elles sont conservées dans leurs listes d’origine pour éviter une fusion destructive.': 'Some records contain different information. They remain in their original lists to prevent a destructive merge.',
  'Garder aussi dans la liste actuelle': 'Also keep in the current list', 'Copier au lieu de déplacer': 'Copy instead of moving',
  'Nouvelle liste…': 'New list…', 'Gérer les listes': 'Manage lists', 'Glisser-déposer ou': 'Drag and drop or',
  'Dernière analyse': 'Last analysis', 'ESPACE DE TRAVAIL': 'WORKSPACE',
  'Mode de lecture': 'Scanning mode', 'Aperçu de la caméra ou de l’image': 'Camera or image preview',
  'Image de la webcam': 'Webcam image', 'Image à analyser': 'Image to analyse', 'Scanner le code visé': 'Scan the targeted code',
  'Annuler cette lecture': 'Undo this reading', 'Dernier code lu': 'Last code read', 'Vue du résultat': 'Result view', 'Informations reconnues': 'Recognised information',
  'Annuler l’import d’images': 'Cancel image import', 'Annuler l’ouverture de la caméra': 'Cancel camera start', 'Arrêter la caméra': 'Stop camera',
  'Reprendre la lecture automatique': 'Resume automatic scanning', 'Mettre la lecture automatique en pause': 'Pause automatic scanning',
  'Passer au thème sombre': 'Switch to dark theme', 'Passer au thème clair': 'Switch to light theme', 'Thème sombre': 'Dark theme', 'Thème clair': 'Light theme',
  'Code à viser': 'Target code', 'Active la caméra pour utiliser la lampe': 'Start the camera to use the torch',
  'Lampe indisponible pour cette caméra ou ce navigateur': 'Torch unavailable for this camera or browser', 'Éteindre la lampe': 'Turn torch off', 'Allumer la lampe': 'Turn torch on',
  'Codes': 'Codes', 'Lectures': 'Readings', 'LISTE ACTIVE': 'ACTIVE LIST', 'Dernières lectures': 'Recent readings',
  'Ouvrir la liste': 'Open list', 'Changer': 'Change', 'Code lu': 'Code read', 'Contenu': 'Content', 'Champs': 'Fields',
  'Contenu du code': 'Code content', 'Liste': 'List', 'Dernière lecture': 'Last reading', 'Première lecture': 'First reading',
  'Copier': 'Copy', 'Ouvrir le lien': 'Open link', 'Retirer de la liste': 'Remove from list', 'Nom de la liste': 'List name',
  'Créer': 'Create', 'Renommer la liste': 'Rename list', 'Renommer': 'Rename', 'Supprimer': 'Delete', 'Vider': 'Clear',
  'Tout sélectionner': 'Select all', 'Déplacer / copier': 'Move / copy', 'Partager': 'Share', 'Journal des lectures': 'Reading log',
  'Enregistrer CSV': 'Save CSV', 'Tout enregistrer': 'Save all', 'Mémoriser sur cet appareil': 'Remember on this device',
  'Mémoriser les listes': 'Remember lists', 'Copie et listes': 'Copy and lists', 'Interface': 'Appearance',
  'Lecture': 'Reading', 'Déclenchement': 'Trigger', 'Caméra': 'Camera', 'Commandes caméra': 'Camera controls', 'Son': 'Sound',
  'En attente': 'Waiting', 'Prêt à lire': 'Ready to scan', 'Prêt · hors ligne': 'Ready · offline', 'Initialisation…': 'Initialising…',
  'Chargement…': 'Loading…', 'Chargement du lecteur…': 'Loading reader…', 'Caméra inactive': 'Camera inactive',
  'Visée manuelle': 'Manual aiming', 'Lecture en cours…': 'Reading…', 'Aucun code reconnu': 'No code recognised',
  'Lecture annulée': 'Reading undone', 'Aperçu': 'Preview', 'Zone de recherche': 'Search region',
  'Active la caméra, puis vise un code.': 'Start the camera, then aim at a code.',
  'Active la caméra pour la lecture automatique.': 'Start the camera for automatic scanning.',
  'Un appui lit un seul code dans le cadre.': 'One press reads one code in the frame.',
  'Caméra ou image': 'Camera or image', 'Codes lus, rangés par liste': 'Read codes, organised by list', 'Caméra, son et affichage': 'Camera, sound and display',
  'Sélectionner les résultats': 'Select results', 'Aucune sélection': 'No selection', 'Aucune lecture': 'No readings',
  'Exporter la sélection': 'Export selection', 'Enregistrer la sélection': 'Save selection', 'Aucune lecture pour cette recherche.': 'No readings match this search.',
  'Aucune lecture dans le journal.': 'No log entries.', 'Ce code n’est plus dans la liste': 'This code is no longer in the list',
  'Données non modifiables': 'Read-only data', 'Lecture arrêtée': 'Scanning stopped', 'Caméra arrêtée': 'Camera stopped',
  'Import non enregistré': 'Import not saved', 'Lecture annulée. Prêt pour le prochain appui.': 'Reading cancelled. Ready for the next press.',
  'Recherche d’un code dans le cadre…': 'Searching for a code in the frame…', 'Ouverture de la caméra…': 'Opening camera…',
  'Analyse des images…': 'Analysing images…', 'Lecture automatique tant que la caméra est active.': 'Automatic scanning while the camera is active.',
  'Lecture en pause : Reprendre pour continuer.': 'Scanning paused: Resume to continue.',
  'Code lu. Prêt pour le prochain appui.': 'Code read. Ready for the next press.',
};
export function getLanguage() { return language; }
export function setLanguage(value) { language = value === 'en' ? 'en' : 'fr'; if (globalThis.document) document.documentElement.lang = language; }
export function t(text) { return language === 'en' ? EN[text] || text : text; }

const staticNodes = [];
/** Called once, before inventory/user records are rendered. */
export function markStaticTranslations(root = document) {
  const walker = document.createTreeWalker(root.body || root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('script,style,textarea')) continue;
    const key = node.nodeValue.trim();
    if (Object.hasOwn(EN, key)) staticNodes.push({ node, key, prefix: node.nodeValue.match(/^\s*/)[0], suffix: node.nodeValue.match(/\s*$/)[0] });
  }
  // Accessibility labels and search placeholders are UI copy, not field values.
  const container = root.body || root;
  const selector = '[aria-label],[placeholder],[title]';
  for (const element of [...(container.matches?.(selector) ? [container] : []), ...container.querySelectorAll(selector)]) {
    for (const attr of ['aria-label', 'placeholder', 'title']) {
      const key = element.getAttribute(attr);
      if (key && Object.hasOwn(EN, key)) staticNodes.push({ element, attr, key });
    }
  }
}
export function translateStatic() {
  for (const { node, element, attr, key, prefix, suffix } of staticNodes) {
    if (node?.isConnected) node.nodeValue = prefix + t(key) + suffix;
    else if (element?.isConnected) element.setAttribute(attr, t(key));
  }
}
