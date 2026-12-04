# Données d’inventaire, fichiers et récupération

État développé sur la branche commerciale à partir de `android@632ba88`. Ces contrôles logiciels ne constituent pas une qualification du stockage WebView sur un appareil, ni une ouverture du classeur dans Microsoft Excel.

## Schéma d’inventaire version 2

`src/lists.js` conserve les champs historiques `text`, `format`, `timestamp` (dernière lecture), `firstAt` et `count`. `count` représente des lectures, jamais une quantité d’appareils.

Chaque entrée porte aussi `id`, `modifiedAt`, `captureMethod`, `serial`, `product`, `state`, `location`, `equipmentType`, `note`, `extracted`, `ocrText` et `corrections`. Série, référence et contenu restent des chaînes. `extracted.serial` et `extracted.product` conservent les valeurs extraites ; `corrections` conserve les interventions humaines séparément. Les méthodes sont `camera`, `manual`, `image`, `ocr`, `import` et `legacy`.

Le contexte d’une liste (`state`, `location`, `equipmentType`, `note`) préremplit uniquement les nouvelles entrées. Une relecture conserve identifiant, corrections, notes, contexte, texte OCR et méthode d’origine ; elle actualise compteur, dernière lecture et date de modification. Si une nouvelle saisie fournit explicitement des métadonnées différentes pour le même code, un avertissement indique que la fiche existante a été conservée et doit être corrigée depuis son éditeur. Une série déjà présente ailleurs produit un avertissement. Aucune fusion n’est réalisée sur la seule égalité d’une série.

Un déplacement de code conserve son identifiant ; une copie crée une identité distincte. Un code identique déjà présent dans la cible peut regrouper les lectures lorsque ses métadonnées concordent. Des contextes, notes, corrections ou textes OCR différents empêchent cette fusion : l’entrée reste dans sa source avec un conflit explicite. L’annulation d’une lecture devenue obsolète après une correction refuse de supprimer cette correction.

Les limites ordinaires d’ajout restent 100 listes et 2 000 codes par liste ; le compteur est borné à 1 000 000. Le journal de collecte conserve normalement les 1 000 lectures les plus récentes. Un journal restauré au-delà de cette limite est conservé intégralement, y compris après une nouvelle lecture, jusqu’à une suppression explicite ; il peut donc atteindre la capacité du stockage. Une restauration au-delà des limites ordinaires n’est pas tronquée. Les règles commerciales d’ajout sont distinctes et ne s’appliquent pas à la consultation, à l’export ou à la restauration.

## Persistance et migration

`src/storage.js` rassemble listes et journal dans **une valeur atomique** `scancam.workspace.v2`. Le retour réussi de `localStorage.setItem` précède la confirmation de la mutation. Un quota disque ou un échec d’accès est remonté au contrôleur ; il ne signifie jamais que la base est vide.

Les anciens noms restent inchangés :

| Clé | Usage |
| --- | --- |
| `scancam.lists.v1` | Listes antérieures, conservées lors de la migration |
| `scancam.journal.v1` | Ancien journal, conservé |
| `scanlibre.history.v1` | Historique précédant les listes, conservé |
| `scanlibre.preferences.v1` | Préférences existantes |
| `scancam.migration.original.v1` | Copie des chaînes originales avant bascule |
| `scancam.recovery.original.v1` | Copies originales avant récupération explicitement confirmée |

La migration est validée avant écriture et produit des identifiants déterministes. Une interruption avant la bascule laisse les sources disponibles. Les versions inconnues, doublons, compteurs invalides et lignes illisibles bloquent la modification plutôt que de supprimer les données. Des listes valides déjà lues restent accessibles en lecture seule lorsqu’une autre partie ou l’écriture de migration échoue. Le bouton de récupération peut exporter les valeurs brutes pour diagnostic.

`normalizeStore` reste une fonction de réparation de compatibilité pour les anciens appelants/tests. La persistance et les sauvegardes utilisent **`validateStore`**, qui refuse une réparation susceptible de perdre une ligne ; pour la version 2, aucune propriété inconnue n’est supprimée. Les instantanés du journal sont eux aussi validés sans perte et liés à leur identifiant/contenu d’origine.

`persistence.recover(restored, now, { previous: { store, journal } })` est réservé à une restauration confirmée : il valide la nouvelle base, sauvegarde les originaux ainsi que l’état courant en mémoire (y compris les captures non mémorisées), puis remplace la valeur active. Si l’une de ces écritures échoue, il refuse de débloquer la base. L’export brut inclut les copies de récupération. Désactiver la mémorisation efface la copie active et les anciens historiques ; les copies de récupération restent conservées.

Le contrôle d’une modification par une autre fenêtre est optimiste : un contenu modifié depuis la lecture provoque un refus de remplacement. Ce mécanisme ne constitue pas un verrou transactionnel entre plusieurs processus. La durée d’écriture et les quotas effectifs des WebView restent à mesurer sur les cibles natives. Une ancienne version de l’application ne lit pas les données nouvelles de la version 2 ; conserver une sauvegarde avant tout retour à une ancienne version.

## CSV : échange protégé et convention explicite

UTF-8 avec BOM, séparateur point-virgule et dates ISO conservées. Les colonnes de base sont `Liste` (optionnelle), `Date`, `Format`, `Contenu`, `Numéro de série`, `Référence produit`, `Lectures` (optionnelle), puis les colonnes d’inventaire : `Identifiant`, `Première lecture`, `Modification`, `Méthode de capture`, `État`, `Emplacement`, `Type de matériel`, `Note`, `Texte OCR`, `Série extraite`, `Référence extraite`.

Les exports du journal, depuis sa barre d'actions ou depuis Fichiers, reprennent
les métadonnées de l'instantané historique. `Lectures` indique le compteur cumulé
de la fiche au moment de cet événement, et non une quantité de matériel ; chaque
ligne du journal représente une lecture. Les anciennes entrées sans instantané
utilisent les informations qui existaient, sans inventer des corrections ultérieures.

La dernière colonne, `Encodage ScanCam`, contient `scancam-csv-v2` pour chaque ligne. Les cellules commençant par une formule (`=`, `+`, `-`, `@`, éventuellement précédées d’espaces/caractères invisibles) reçoivent une apostrophe de protection. Une apostrophe originale en début de cellule reçoit elle aussi une apostrophe supplémentaire. Le marqueur permet à l’import ScanCam de retirer exactement cette protection, y compris pour une valeur originale comme `'=1+1`.

Les CSV anciens, sans marqueur, utilisaient une convention ambiguë : une apostrophe originale devant une formule ne peut pas être distinguée d’une protection. Leur lecture garde la compatibilité historique ; elle ne garantit pas une réversibilité exacte. Ne retire pas le marqueur d’un export actuel si tu veux le réimporter fidèlement.

La protection réduit le risque de formule lors de l’ouverture dans un tableur ; les logiciels et transformations intermédiaires peuvent changer leur interprétation. Un CSV ne force pas le type texte : importer explicitement contenu/série/référence comme colonnes texte, ou utiliser XLSX pour une ouverture directe. ScanCam ne fabrique pas de formule `="00123"`.

L’import prépare toutes les listes avant toute mutation. Le remplacement de la liste de découverte initialement vide active la liste importée. Pour une sélection d’images, `addReadBatch` produit une seule proposition comprenant listes et journal : une entrée invalide ou un dépassement de capacité refuse tout le lot ; le contrôleur vérifie également la politique commerciale avant ce calcul. Un lot dépassant les limites ordinaires est refusé en entier ; les lignes invalides ou conflictuelles sont signalées avant application par le contrôleur. Un CSV d’échange ne remplace pas une sauvegarde JSON complète.

## Véritable XLSX local

`src/files.js` produit un paquet ZIP OOXML valide comprenant classeur, feuille, relations, styles et table de chaînes partagées. Il n’utilise aucune dépendance nouvelle. Les contenus, séries, références, identifiants et dates sont des **cellules texte** (`t="s"`, format texte `@`) ; seul le compteur est numérique. Aucun contenu scanné n’est placé dans un élément de formule. Les caractères XML sont échappés, les retours CR sont préservés et les séquences d’échappement littérales OOXML sont protégées.

Limites explicites : 32 767 caractères et 253 sauts de ligne par cellule, un maximum de 1 048 576 lignes avec l’en-tête, et 20 Mio par fichier généré. Un caractère de contrôle incompatible avec XML ou une limite dépassée refuse le classeur avec un message, sans troncature. La sauvegarde JSON conserve les caractères de contrôle. Le pont natif peut imposer une limite plus basse (16 Mio) : le contrôleur doit vérifier la taille avant remise au système.

Sources officielles consultées le 4 décembre 2026 :

- [Types de cellules Open XML](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.spreadsheet.cellvalues).
- [Cellules SpreadsheetML](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.spreadsheet.cell).
- [Spécifications et limites Excel](https://support.microsoft.com/en-us/excel/excel-specifications-and-limits).

## Sauvegarde JSON complète

Format `scancam-backup`, version 1, schéma d’inventaire 2. Il contient date de création, listes/contextes/identités, journal et instantanés, ainsi que les préférences fournies par le contrôleur. Les droits d’achat ne sont pas inclus : un fichier métier n’est pas une preuve d’achat.

La lecture valide tout le fichier avant de produire un état restaurable. La prévisualisation annonce les listes/codes entrants, les remplacements et le résultat. Le remplacement restitue les identifiants et métadonnées. La fusion ajoute des listes distinctes, crée uniquement les identifiants nécessaires pour éviter les collisions et remappe les références du journal ; elle ne fusionne pas silencieusement les notes ou contextes. Les données existantes ne sont pas modifiées par une simple prévisualisation ou par une erreur.

La limite de lecture/génération est de 32 Mio ; tout dépassement est explicite. L’écriture finale revient au contrôleur et à la persistance atomique, après confirmation. Les quotas de découverte n’empêchent pas de restaurer un jeu de données personnel au-delà du quota.

## Reproduction des contrôles

Tests sans dépendance supplémentaire :

```sh
node --test tests/core.test.mjs tests/lists.test.mjs tests/storage.test.mjs tests/files.test.mjs
```

Ouverture indépendante avec Python et openpyxl :

```sh
python3 tests/verify-xlsx.py
python3 tests/verify-xlsx.py --output /tmp/ScanCam-qualification.xlsx
```

Si nécessaire dans un environnement de qualification : `python3 -m pip install openpyxl==3.1.5`. Cette bibliothèque est un outil de vérification, pas une dépendance de l’application.

Le script construit le XLSX avec le module de production, le rouvre avec un autre lecteur, puis compare exactement **15 valeurs dans trois colonnes texte (45 cellules)** et **15 compteurs numériques**, et vérifie l’absence de formules. Le corpus comprend zéros initiaux, identifiant de 25 chiffres, `1E10`, `01-02`, `O0I1`, apostrophes, formules, accents, guillemets, point-virgule, tabulation, LF/CRLF, emoji et `_x0041_` littéral. Résultat observé sous Linux avec openpyxl 3.1.5 : réussi. Une ouverture Excel et les sélecteurs natifs restent des essais distincts à réaliser.
