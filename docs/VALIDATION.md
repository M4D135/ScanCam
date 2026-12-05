# Validation de ScanCam 1.7.3

État de qualification du **5 décembre 2026** (1.7.3). Lampe automatique qui s’allume dans le noir et s’éteint quand elle ne sert plus, pastille de conseil (lampe, mise au point), mise au point au toucher sur Android, lampe et zoom ensemble sur iPhone. Voir la première section.

État de qualification du **4 décembre 2026** (1.7.2). Sur téléphone, l’écran Scanner prend un aspect de verre translucide, le gros bouton est moins haut et l’aperçu plus grand ; sur iPhone, l’image de la caméra est redessinée à pleine taille quand l’aperçu ou le flux change de taille. Voir la première section.

État de qualification du **4 décembre 2026**. La version 1.7.0 ajoute le zoom au pincement sur l’aperçu et place le dernier code lu en bas de l’aperçu, ou en haut au choix ; voir sa section. Les sections suivantes reprennent les qualifications précédentes.

État de qualification du **3 décembre 2026**. La version 1.6.0 remplace l’historique par des listes et un journal, et affiche le résultat sous l’aperçu au lieu d’un écran séparé. Cette qualification porte sur le **lecteur web** ; l’APK 1.6.0 sera compilé et qualifié après la revue de la maquette. Les qualifications antérieures ci-dessous restent attachées à leur version et à leur date.

## Qualification 1.7.3 (lecteur web, iPhone) — 5 décembre 2026

- `npm test` : 146 tests réussis, 1 ignoré. Les tests de la caméra simulent WebKit (un seul groupe de réglages appliqué, groupe ignoré en entier), une lampe éteinte par la chaleur, une coupure brève de la lampe pendant un zoom et une mise au point ignorée.
- Chrome sans écran (macOS), caméra et vidéo simulées, comportements iPhone et Android : 24 scénarios réussis (zoom, lampe, lampe automatique, pastille, mise au point au toucher, clavier). Lampe automatique : allumage dans le noir, extinction après 15 s sans lecture (y compris dans Réglages) et à la Pause, rallumage à l’appui sur Scanner, à Reprendre ou une seule fois quand on vise ailleurs, lampe allumée ou éteinte à la main respectée. Les 7 scénarios des derniers correctifs échouent sur la version précédente.
- Mise en page de la barre d’outils mesurée de 320 à 1280 px de large, lampe allumée et éteinte : aucun débordement ni libellé coupé.
- Code relu par ChatGPT en deux passes ; chaque remarque vérifiée dans le code avant correction.
- iPhone réel : builds précédentes installées et essayées pendant la mise au point ; la build finale (10719) n’a pas pu être installée, l’iPhone n’étant pas joignable. Android réel (Galaxy A18) : essai prévu, non encore fait. Aucun essai sur téléphone n’est revendiqué pour cette build.

## Qualification 1.7.2 (lecteur web et iPhone) — 4 décembre 2026

- `npm test` : 125 tests réussis, 1 ignoré.
- Mesure dans Chromium, caméra simulée, en mode Auto avec lecture : à 390 × 844, 402 × 874, 320 × 568, 667 × 375 et 932 × 430, et à 150 % et 200 %, aucun chevauchement entre en-tête, commandes, aperçu, bouton, dernier code et onglets ; rien ne sort de l’écran ; aucun libellé coupé. À 390 × 844, l’aperçu fait 523 px de haut (489 en 1.7.1), le bouton 64 px.
- iPhone réel : installation de la version (build 10704). L’image petite au milieu de l’aperçu n’est pas reproductible sans caméra dans le simulateur ; le correctif force une nouvelle mise en page de la vidéo sur les événements `loadedmetadata`, `resize` et `playing`, et quand l’aperçu change de taille. À confirmer à l’usage.

## Qualification 1.7.1 (lecteur web et iPhone simulé) — 4 décembre 2026

Contrôlés dans **Chrome sans écran (macOS)** avec la vidéo synthétique de 1.7.0, et dans l’**app iPhone compilée pour le simulateur iOS** (iPhone 17 Pro, clavier logiciel). Aucun essai sur téléphone physique n’est revendiqué.

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Tests automatisés | **125 réussis, 1 ignoré, aucun échec** | Mêmes 126 tests qu’en 1.7.0. |
| Dernier code sous le bouton | **Contrôlé** | Chrome, 12 tailles (320 × 568 à 1280 × 800, paysage 667 × 375 à 956 × 440) avant et après une lecture, et tailles 150 et 200 % : dernier code (ou « Aucun code lu pour l’instant ») sous le gros bouton, avec le nom de sa liste ; aucun chevauchement, rien hors de l’écran, même hauteur vide ou rempli ; sans pastille et avec l’interface resserrée (en-tête 59 px au lieu de 76, onglets 59 au lieu de 65, carte du code 48 au lieu de 58, marges 8 px), l’aperçu passe de 399 à 489 px de haut à 390 × 844 ; le gros bouton garde 96 px. Aucune erreur JavaScript. Simulateur iOS (avec pastille, avant son retrait) : portrait et paysage conformes. Le réglage « place du dernier code lu » n’existe plus. |
| Grands téléphones en paysage | **Contrôlés (Chrome)** | 932 × 430, 915 × 412 et 956 × 440 tactiles prennent la mise en page de téléphone : aperçu de 291, 273 et 301 px de haut, contre 53, 35 et 63 px en 1.7.0 ; commandes sur une ligne. Non essayé sur un écran de PC bas avec souris (prévu : mise en page de PC). |
| Clavier sur une fenêtre du bas | **Contrôlé** | Chrome, clavier simulé de 340 px à 390 × 844 : le choix de liste passe de 554–844 à 214–504 px, puis revient en bas à la fermeture du clavier. Simulateur iOS : le crayon ouvre le champ « Liste 1 » au-dessus du clavier (fenêtre 147–471 pt, clavier à partir de 471 pt), renommage validé, fenêtre revenue en bas. |
| Correctif WebKit | **Contrôlé** | Dans l’app iPhone, une hauteur maximale en pourcentage écrasait le choix de liste à 67 pt ; la règle n’utilise plus de pourcentage et la fenêtre fait 324 pt. |

## Qualification 1.7.0 (lecteur web) — 4 décembre 2026

Contrôlés dans **Chrome sans écran (macOS)**, gestes tactiles réels envoyés par le protocole DevTools, et une **vidéo de caméra synthétique 1280 × 720** contenant un QR code au centre et un Data Matrix près du coin. Aucun essai sur téléphone physique n’est revendiqué.

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Tests automatisés | **125 réussis, 1 ignoré, aucun échec** | 126 tests, dont 8 pour `src/pinch-zoom.js` : zone analysée selon l’agrandissement et les bandes noires, bornes ×1 à ×4, pas et bornes du zoom de la caméra, libellé français, pincement à deux doigts, souris ignorée, pincement du pavé tactile (ctrl + molette) et molette seule ignorée. |
| Dernier code lu | **Contrôlé sur 8 tailles** | Carte en bas de l’aperçu par défaut, en haut au choix (**Réglages → Interface**), choix conservé au rechargement ; message de la caméra sur le bord opposé, sans chevauchement, de 320 × 568 au PC, en paysage et aux tailles 150 et 200 %. Page Interface sans défilement jusqu’à 320 × 640. |
| Zoom à l’écran | **Contrôlé** | Pincement ×3 (pastille « ×3,0 », cadre recalculé), plafond ×4, retour à ×1 sous ×1. En Auto à ×3, analyse de 427 × 617 px : seul le QR central est lu ; après un appui sur la pastille, le Data Matrix du coin est lu à son tour. Lecture manuelle à ×2,5 réussie. Pincement du pavé tactile ×1,6 ; molette seule sans effet. Zoom remis à ×1 à l’arrêt de la caméra. Paysage 844 × 390 contrôlé. |
| Applications | **Compilées par la CI** | APK Android et IPA iPhone compilés sur le code de la fonction de zoom (CI Android et iOS réussies) ; non essayés sur téléphone. |
| Zoom de la caméra | **Simulé** | Capacité `zoom` (1 à 8, pas 0,1) ajoutée à la piste : le geste règle la caméra sans agrandir l’image, 12 mouvements donnent 7 demandes, valeur finale 2, réglage de **Commandes** à 2 ; la pastille ramène à 1. Caméra qui ignore la demande : le pincement suivant agrandit l’image à l’écran. |

## Qualification 1.6.0 (lecteur web) — 3 décembre 2026

**Aucun essai sur téléphone physique n’est revendiqué.** Les contrôles ont été faits dans **Chromium sans écran (Playwright, Linux)** avec la caméra synthétique de `tests/browser-camera-harness.mjs`, et pour l’application avec un faux objet `ScanCamHost`. Les mesures de fluidité reprennent le protocole de 1.5.1 (bridage CPU ×4, une seule série).

### Tests et parcours

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Tests automatisés | **117 réussis, 1 ignoré, aucun échec** | 118 tests, dont 12 pour `src/lists.js` : relecture d’un code (compteur, remontée), annulation, liste pleine, création, renommage, activation, vidage et suppression (la dernière liste reste), limite de 100 listes, noms uniques, déplacement et copie entre listes, réparation des données lues, reprise de l’historique 1.5, journal limité à 1 000 lectures, CSV exporté puis réimporté, CSV de 1.5 importé, séparateur virgule. |
| Parcours 1.6 | **25 contrôles sur 25** | Viewport 390 × 844 puis 1280 × 800, caméra synthétique : trois écrans, pastille de liste active, carte de résultat sous l’aperçu, relecture (×2, toujours un code), **Annuler**, détails en fenêtre et fermeture par Retour sans quitter le scanner, nouvelle liste créée depuis la pastille puis remplie, écran Listes (liste active en premier, journal, caméra arrêtée, avertissement de mémoire dans le navigateur), contenu d’une liste et adresse `#listes/<id>`, ligne compacte sans bouton dont l’appui ouvre les détails, déplacement de la sélection, Retour du contenu vers les listes, renommage, suppression confirmée, ordre du journal, export CSV d’une liste, import de ce CSV en nouvelle liste, colonne de la liste active sur PC, aucune erreur JavaScript. |
| Application simulée | **41 contrôles sur 41** | Faux `ScanCamHost`, 390 × 844 : contrôles de 1.5.1, plus l’absence de bouton Copier sur le scanner, la copie depuis les détails, les vibrations distinctes, Retour qui ferme le choix de liste, caméra libérée dans Listes, image partagée affichée sur le scanner, **Enregistrer CSV** et **Partager** d’une liste (`ScanCam-Liste-1-AAAA-MM-JJ.csv`, colonnes Liste et Lectures), enregistrement du journal, listes et journal retrouvés après rechargement ; dans le navigateur, **Exporter CSV** seul. |
| Résultats de lecture | **Identiques à 1.5.1** | Douze scènes (QR, Data Matrix, Data Matrix pâle, deux codes, code hors cadre, vue vide ; Manuel et Auto) : mêmes codes lus. |
| Démarrage du moteur | **Contrôlé** | `file://`, http, `Worker` refusé et worker en erreur : le lecteur devient prêt et lit le QR dans les quatre cas. |
| Écran Scanner | **Contrôlé sur 5 tailles** | Un seul gros bouton en bas : 358 × 96 px à 390 × 844 (aperçu 358 × 517), 336 × 96 à 360 × 740, 348 × 80 en bas à droite en paysage, 364 × 53 sur PC ; **Activer la caméra**, **Scanner**, **Pause / Reprendre** au même endroit ; Image, Lampe et Arrêter en haut ; dernier code en haut de l’aperçu (en bas en paysage), sans bouton Copier ; aucune erreur JavaScript. |
| Signaux sans regarder | **Contrôlés** | Bips distincts (nouveau code montant, code déjà lu en deux notes, échec grave) et notes inaudibles de réveil dans les tests ; dans l’application simulée, vibrations `new` puis `repeat` transmises à Android. Sur iPhone, l’effet de la note de réveil n’a pas pu être vérifié ici. |
| Lignes d’une liste | **Contrôlées sur 5 tailles** | Tableau compact sans bouton par ligne : 8 codes par page à 390 × 844 (3 auparavant), 6 à 360 × 740, 6 sur PC 1280 × 800, 3 en paysage 844 × 390 ; appui sur une ligne → détails ; une case cochée, l’appui sur une autre ligne la coche ; aucune erreur JavaScript. |
| Écrans | **Contrôlés sur captures** | 360 × 740, 390 × 844, téléphone en paysage 844 × 390 (aperçu à gauche, carte et boutons à droite ; listes sur trois colonnes ; titre et recherche d’une liste sur une ligne), 1280 × 800, thème clair. |

### Fluidité (1.5.1 → 1.6.0)

| Scénario | Images par seconde | Plus longue tâche du fil principal | Temps bloquant |
| --- | --- | --- | --- |
| Manuel, appuis Volume répétés | 44–57 → **56** | 88–124 → **76** ms | 53 → **7** ms par seconde |
| Auto, aucun code visible | 47–56 → **57** | 104–144 → **71** ms | 22–33 → **4** ms par seconde |
| Auto, Data Matrix pâle | 54–56 → **54** | 66–157 → **71** ms | 5–14 → **3** ms par seconde |
| Auto, QR visible | 53–57 → **55** | 51–202 → **55** ms | 0–48 → **1** ms par seconde |
| Démarrage : premier affichage / lecteur prêt | 336–384 / 858–1 448 → **328 / 934** ms | | |

Une seule série 1.6.0 : l’écart avec 1.5.1 est dans la dispersion des mesures, sans régression constatée.

**Grandes listes** (même bridage, 390 × 844, une série) : ouvrir une liste de 2 000 codes prend 576 ms la première fois, puis 184 ms, autant qu’une liste de 10 codes (181 ms) : la première ouverture coûte, pas la taille. Une recherche dans cette liste prend 95 ms. Le journal plein (1 000 lectures) s’ouvrait en 932 ms quand toutes ses lignes étaient dessinées d’un coup ; il en dessine maintenant 100, puis les suivantes au fil du défilement ou avec **Afficher 100 lectures de plus** : 207 ms à l’ouverture, 98 ms par frappe de recherche.

### Maquette de revue

La page de revue publiée pour cette version est le lecteur compilé, auquel s’ajoutent des listes de démonstration, une caméra simulée et un bouton **Maquette** pour choisir le code filmé ; elle n’est pas dans le dépôt. Elle a été ouverte dans un cadre isolé avec une politique de sécurité stricte, puis dans un cadre sans stockage : lecteur prêt, lectures, listes et journal sans erreur JavaScript.

### Applications

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| APK Android 1.6.0 | **Compilé, signé, lancé deux fois** | GitHub Actions : tests JS et Kotlin (motifs de vibration, types de documents pour l’import), lint, APK `fr.estrasse.scancam` 1.6.0 (versionCode 10600), non débogable, signé avec la clé du projet (`fca795e7…`) ; émulateur Android 14 : page prête, pont actif et moteur de lecture prêt (fil séparé) aux deux lancements, sans ANR ni plantage. |
| App iOS 1.6.0 | **Compilée, testée, lancée deux fois** | Runner macOS, Xcode 16.4 : 6 tests Swift du pont (messages, noms de fichiers, liens, couleurs, transmission à la page) ; simulateur d’iPhone : page prête, pont actif, contexte sécurisé avec `getUserMedia`, moteur de lecture prêt (fil séparé) aux deux lancements ; IPA pour iPhone (`fr.estrasse.scancam` 1.6.0, build 10600, non signée). |

### Reste à qualifier

Sur un téléphone réel : caméra, boutons Volume (Android), vibrations et Taptic Engine, bips sur iPhone (Safari et app), import d’un CSV par le sélecteur d’Android, listes longues. L’IPA doit être signée à l’installation ; ni sa caméra ni ses vibrations ne sont vérifiables dans le simulateur.

## Qualification 1.5.1 — 3 décembre 2026

**Aucune mesure sur téléphone physique n’est revendiquée.** Les mesures viennent de **Chromium sans écran (Playwright, Linux)**, rendu logiciel, viewport mobile, avec le bridage CPU ×4 de DevTools et la caméra synthétique de `tests/browser-camera-harness.mjs`. Ce bridage vise le fil principal de la page ; le worker n’est peut-être pas ralenti autant, si bien que la durée d’une analyse n’est pas représentative d’un téléphone. Ce qui est comparable, c’est la disponibilité du fil principal : images affichées et blocages. Deux séries ont été mesurées sur la même machine ; les écarts entre séries sont donnés sous forme de fourchette. Temps bloquant : part de chaque tâche au-delà de 50 ms, cumulée puis rapportée à la durée du scénario.

### Fluidité (1.5.0 → 1.5.1)

| Scénario | Images par seconde | Plus longue tâche du fil principal | Temps bloquant |
| --- | --- | --- | --- |
| Manuel, appuis Volume répétés | 38–49 → **44–57** | 587–1 198 ms → **88–124 ms** | 289 → **53** ms par seconde (une série) |
| Auto, aucun code visible | 14–15 → **47–56** | 406–437 ms → **104–144 ms** | 638–657 → **22–33** ms par seconde |
| Auto, Data Matrix pâle | 13–14 → **54–56** | 434–476 ms → **66–157 ms** | 645–651 → **5–14** ms par seconde |
| Auto, QR visible | 9–16 → **53–57** | 415–717 ms → **51–202 ms** | 655–743 → **0–48** ms par seconde |
| Démarrage : premier affichage / lecteur prêt | 476–716 / 1 697–1 828 ms → **336–384 / 858–1 448 ms** | | |

### Lecture et démarrage du moteur

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Résultats de lecture | **Identiques à 1.5.0** | Scènes QR, Data Matrix, Data Matrix pâle, deux codes, code hors cadre et vue vide, en Manuel et en Auto : mêmes codes lus, même choix du code central. |
| Démarrage du worker | **Contrôlé** | Fichier ouvert en `file://`, page servie en http, constructeur `Worker` refusé (repli dans la page) et script du worker en erreur (repli dans la page) : le lecteur devient prêt dans les quatre cas. |
| Tests automatisés | **100 réussis, 1 ignoré, aucun échec** | 101 tests, dont 6 pour `src/decoder-client.js` (repli, délai, transfert sans copie, interruption, redémarrage après arrêt du worker) et 4 pour le worker réel compilé (QR lu, filtre de format, image invalide, interruption entre deux passes). |

### Application simulée

34 contrôles sur 34 réussis (faux `ScanCamHost`, viewport 390 × 844), aucune erreur JavaScript dans les deux modes. En plus des contrôles de 1.5.0 :

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Boutons d’export | **Contrôlés** | Dans l’application : **Enregistrer CSV** et **Partager**, libellés accessibles explicites ; dans le navigateur : **Exporter CSV** seul, comme avant. À 360 px de large, les trois boutons tiennent à côté de la recherche. |
| Enregistrer | **Contrôlé** | Le CSV (`ScanCam-AAAA-MM-JJ.csv`, UTF-8 avec BOM) part vers « Enregistrer sous » et non vers le partage ; le nom retenu par l’utilisateur est confirmé ; une annulation ne dit rien ; un échec est signalé sans masquer **Partager**. |
| Partager | **Contrôlé** | Même fichier, même contenu, vers la feuille de partage. |

### APK

Compilé, testé (JVM et lint) et vérifié par GitHub Actions. L’APK publié est l’application finale **ScanCam** : `fr.estrasse.scancam`, `versionName` 1.5.1, `versionCode` 10501, non débogable, réduit par R8, signé avec la clé du projet rangée dans le dépôt privé (certificat SHA-256 `fca795e7…c23aa786`) ; il est installé et lancé dans un émulateur Android 14 avant publication. Le HTML embarqué doit avoir le SHA-256 du lecteur compilé : `8d0f29fc8cb0245a4a4e30eba0224af13e75cd63db44b37e3b410187eff89f7c`. Le SHA-256 de l’APK est publié dans `SHA256SUMS.txt` avec la préversion.

| Essai dans l’émulateur | Résultat | Portée |
| --- | --- | --- |
| Lancements | **2 sur 2** | Android 14 x86_64, rendu logiciel, 4 Go ; compilation finale (R8, non débogable), signée avec une clé jetable lors de cet essai. À froid puis après arrêt forcé : affichage en 4,2 s et 4,6 s. |
| Pont et moteur | **Actifs** | `Page prête, pont actif`, puis `moteur de lecture prêt (fil séparé)` après 2,7 s et 15 s : le worker fonctionne dans le WebView d’Android. L’écart entre les deux lancements n’est pas expliqué ; à mesurer sur téléphone. |
| Stabilité | **Ni plantage ni « ne répond pas »** | Le premier essai, avant correction, avait affiché « ScanCam ne répond pas » : l’écran de démarrage retenait l’affichage jusqu’au premier message de la page, et le délai censé le libérer ne pouvait pas s’exécuter. La limite de 1,5 s est désormais vérifiée à chaque image. Lien de cause à effet probable, non démontré. |
| Écran | **Contrôlé** | Capture : écran Scanner, boutons Caméra et Image actifs, barres système aux couleurs de la page. |

La compilation de test 1.5.1 (`fr.estrasse.scancam.debug`, clé du dépôt, alors nommée « ScanCam ») a été vérifiée sans émulateur ; c’est une autre application.

### Reste à qualifier sur un téléphone

Fluidité réelle (GPU, WebView du téléphone), écran de démarrage, « Enregistrer sous » vers Téléchargements, la carte SD et Drive, retour dans l’application après ce choix, et l’application finale sur un téléphone (l’émulateur n’a ni caméra ni boutons physiques).

## Qualification 1.5.0 — 3 décembre 2026

**Aucun essai sur téléphone physique n’est revendiqué.** Le lecteur a été contrôlé dans **Chromium (Playwright, Linux)** avec la caméra synthétique de `tests/browser-camera-harness.mjs` et un faux objet `ScanCamHost` qui remplace l’application ; l’APK a été compilé, testé et vérifié par GitHub Actions (runner Ubuntu 26.04, SDK Android 36).

### Lecteur web et pont vers l’application

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Tests automatisés | **90 réussis, 1 ignoré, aucun échec** | 91 tests, dont 8 pour `src/platform.js` et 1 pour le préréglage Boutons de volume ; le test facultatif d’une photo locale n’a pas reçu de photo. |
| Navigateur sans application | **Comportement inchangé** | Pas d’attribut de plateforme, pas d’option Boutons de volume, Espace par défaut, historique en mémoire ; Espace déclenche une lecture ; aucune erreur JavaScript. |
| Démarrage dans l’application simulée | **Contrôlé** | Message `hello` avec la version 1.5.0, option **Boutons de volume** choisie par défaut, historique conservé par défaut, libellés tactiles. |
| Boutons Volume | **Contrôlés** | Caméra active en manuel : seuls Volume + et Volume − sont réservés. Volume − lit le QR, la répétition d’un appui maintenu ne relit pas, Volume + relit le même code (compteur 2, 1 code distinct). Une touche Entrée envoyée par l’hôte est ignorée. En Auto, dans Résultat sur mobile ou hors caméra : boutons rendus au système. |
| Association | **Contrôlée** | Pendant **Associer un bouton**, les trois boutons sont transmis ; la touche Caméra est associée, puis les boutons sont rendus. Caméra active, seule la touche Caméra est alors réservée (le volume reste au système) et elle déclenche la lecture. |
| Copie, export, vibration | **Contrôlés** | La copie passe par le presse-papiers Android ; l’export envoie `ScanCam-AAAA-MM-JJ.csv` (UTF-8 avec BOM) à la feuille de partage ; une vibration est demandée après une lecture validée. |
| Image partagée vers l’application | **Lue** | En-tête puis octets (ArrayBuffer) : le Data Matrix fictif est décodé alors qu’un autre écran est affiché. |
| Arrière-plan | **Caméra libérée** | Message `hidden` : zéro piste active, écran plus maintenu allumé. |
| Refus de la caméra | **Contrôlé** | Le message propose **Ouvrir les réglages**, qui demande l’écran Android de l’application. |
| Thème | **Contrôlé** | Le thème clair et ses couleurs (page, barre du haut, barre de navigation) sont transmis à l’application. |
| Rechargement | **Historique retrouvé** | Les 2 codes lus sont présents après rechargement, sans action de l’utilisateur. |

29 contrôles sur 29 réussis, aucune erreur JavaScript dans les deux modes.

### APK

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Compilation | **Réussie** | AGP 8.13.2, Gradle 8.14.3, Kotlin 2.2.20, `compileSdk`/`targetSdk` 36, `minSdk` 26. |
| Tests JVM | **Réussis** | `HostProtocolTest` : touches transmises, origine de l’application, liens ouverts, noms de fichiers CSV, couleurs de la page. |
| Lint Android | **Aucune erreur** | Une alerte `RestrictedApi` connue sur `dispatchKeyEvent` (méthode publique d’`Activity` annotée par androidx.core) est neutralisée avec justification. |
| APK de test | **Vérifié** | `fr.estrasse.scancam.debug` 1.5.0-test, `versionCode` 10500, 3 334 171 octets, SHA-256 `cfe932002849d893762d1fa0f5c39b44154f1b12c4fe84ccb0c796fd46aed04f` ; seule autorisation déclarée : caméra (plus l’autorisation interne d’AndroidX limitée à l’application) ; signatures v2/v3 vérifiées par `apksigner` (clé de debug publique). |
| Lecteur embarqué | **Identique** | `assets/index.html` a le même SHA-256 que `dist/ScanCam.html` : `785103d47880cc186b9779ce6fdb0acf7680c7a64bbd99e6991ee3fd87b69e64`. |

### Reste à qualifier sur un téléphone

Ouverture de la caméra et choix de la caméra arrière dans le WebView, lampe, mise au point et zoom, réception des boutons Volume, sélecteur de photos, partage vers et depuis l’application, barres système, retour, rotation, passage en arrière-plan. Ces points dépendent du modèle et de la version d’Android System WebView.

## Qualification 1.4.1 — 10 novembre 2026

Contrôles ciblés dans **Chrome Linux**, avec le HTML compilé et la caméra synthétique de `tests/browser-camera-harness.mjs`, dans un écran de **390 × 844 px**. Aucun essai de webcam ou de téléphone physique n’est revendiqué pour ce correctif.

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Lecture validée | **Contrôlée** | Le QR fictif est enregistré, le viseur et le calque des contours sont masqués, la coche apparaît puis disparaît. Le grand bandeau mobile n’existe plus. |
| Visée suivante | **Contrôlée** | Après la confirmation, le viseur reste masqué et Scanner reste utilisable. Le prochain appui réaffiche le cadre avant la recherche ; une tentative sur une vue sans code ne produit aucune confirmation. |
| Relecture | **Contrôlée** | Le même QR, lu sur deux appuis distincts, porte le compteur à deux ; chaque lecture acceptée produit son propre retour visuel. |
| Mode Auto | **Contrôlé** | Une nouvelle lecture produit la coche ; le code maintenu devant la caméra n’augmente plus le compteur et ne répète pas l’effet. Aucun ancien rectangle n’est redessiné sur la vidéo. |
| Animations réduites et arrêt | **Contrôlés** | En préférence Réduites, une coche statique est affichée. Arrêter pendant sa présence la masque immédiatement avec le viseur et le calque de détection. |
| Agencement mobile | **Stable** | Avant et pendant confirmation : aperçu de 358 × 517 px, à x = 16 / y = 144. Hauteur du document et de la fenêtre identiques, 844 px ; aucune nouvelle zone défilante. |
| Tests automatisés | **81 réussis, 1 ignoré, aucun échec** | 82 tests au total ; le test facultatif d’une photo locale n’a pas reçu de photo. |
| Compilation | **Réussie** | HTML autonome, SHA-256 `219af6fa38fd3eb3632547fb14381688f80ea9063204636c51925a800b902bab`. |

[Capture du retour visuel 1.4.1](screenshots/scancam-1.4.1.png), avec un QR fictif et le banc de test identifié dans la page. La relecture statique des cycles de navigation, d’arrêt et de restauration n’a trouvé aucun bloqueur. Les contours des images fixes importées restent disponibles pour repérer les codes dans l’image.

## Qualification 1.4.0 — 10 novembre 2026

Les contrôles ont été réalisés dans **Chrome sous Linux**, avec le HTML compilé et le banc de développement `tests/browser-camera-harness.mjs`. Ce banc fournit une **vidéo synthétique dessinée dans un canvas**, des codes fictifs et des pistes dont les capacités et les réglages sont simulés. Les changements de valeur observés concernent ces pistes simulées ; ils ne constituent pas une qualification de webcam, de flash ou de téléphone physique.

### Lecture, déclenchement et caméra

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Visée manuelle au repos | **Aucune lecture avant déclenchement** | L’aperçu reste actif sans enregistrer les codes présents. Un appui sur Scanner déclenche une recherche et enregistre un seul code. |
| Relecture d’un article | **Compteur actualisé à chaque nouvel appui** | Plusieurs déclenchements devant le même QR augmentent son compteur sans imposer de retirer le code. |
| Choix dans le cadre central | **Code centré retenu** | Avec deux codes dans la scène, le QR le plus proche du centre est retenu. Un Data Matrix placé hors du cadre n’est pas lu ; la tentative se termine à l’expiration du délai. |
| Data Matrix pâle | **Lecture réussie dans le banc vidéo** | Le code fictif peu contrasté de la scène de démonstration est reconnu. Cet essai ne mesure pas les performances d’une caméra physique sur une étiquette réelle. |
| Touche maintenue | **Une seule lecture** | Entrée maintenue pendant 1,4 seconde ne provoque pas de déclenchements répétés. |
| Association et test | **Fonctionnels** | La touche Q est associée, testée puis utilisée pour déclencher une lecture. Une association annulée conserve le raccourci Entrée précédemment configuré. |
| Manuel et Auto | **Transition fonctionnelle** | Les changements entre lecture continue et visée manuelle ont été exercés dans le banc vidéo. |
| Lampe simulée | **État confirmé par la piste simulée** | Allumage et extinction sont vérifiés dans les valeurs retournées par la piste. La commande est désactivée lorsque la capacité est absente ; un refus n’affiche pas un faux état allumé. |
| Commande de lampe ignorée | **Absence de confirmation signalée** | Après l’attente du retour de la piste simulée, l’interface indique que la caméra n’a pas confirmé le réglage. La valeur retournée reste `false` et le bouton conserve `aria-pressed="false"`. |
| Arrêt et navigation | **Pistes libérées** | Une déconnexion simulée arrête la capture. L’ouverture d’Historique ou de Résultat en disposition mobile laisse zéro piste active dans le banc. |
| Commandes caméra | **Valeurs appliquées dans la simulation** | Sur PC, le zoom passe de 1 à 1,5. En disposition mobile, la luminosité passe de 0 à 0,5. La pagination présente deux commandes par page sur PC et une sur mobile. |
| Navigation de Réglages | **Route et écran cohérents** | Revenir à l’accueil de Réglages depuis une catégorie rétablit aussi la route `#settings`, notamment après `#settings/trigger`. |

### Écrans fixes et historique

Les dimensions ci-dessous sont celles de **cadres responsive de Chrome Linux**, en pixels CSS. Les essais de molette ne remplacent pas un contrôle tactile sur téléphone.

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Réglages à 320 × 640 px | **Les sept catégories tiennent dans leur écran** | Pour Lecture, Déclenchement, Caméra, Commandes, Son, Copie et historique, et Interface, la zone de page mesure `clientHeight = scrollHeight = 473 px`. La hauteur du document reste de 640 px. |
| Scanner à 320 × 640 px | **Pas de défilement du document observé** | Une commande de molette équivalant à deux pages laisse `scrollTop` à 0. Le bouton de déclenchement manuel mesure 70 px de haut. |
| Scanner à 390 × 844 px | **Tient dans la zone disponible** | L’aperçu et les commandes restent dans l’écran. |
| Paysage à 844 × 390 px | **Écrans contrôlés sans dépassement observé** | Lecture, Déclenchement, Historique et Commandes tiennent dans la vue. La navigation commence à y = 325 px. Une ligne d’historique mesure 104 px ; le bas de la commande matérielle contrôlée est à y = 306 px. |
| Résultat à 320 × 640 px | **Vue Champs accessible** | Les deux valeurs reconnues sont affichées dans la zone disponible. |
| Pagination de l’historique | **Une ligne par page à 320 × 640 px** | La ligne mesure 144 px. Des sélections effectuées sur les pages 1 et 2 restent actives en page 3. |
| Suppression sur plusieurs pages | **Sous-ensemble exact** | En page 3, la confirmation indique deux scans non affichés. Annuler les conserve. La suppression confirmée retire exactement le QR et le Data Matrix pâle sélectionnés ; l’autre Data Matrix reste présent. La pagination revient à 1 / 1. |

[Capture de référence de ScanCam 1.4.0](screenshots/scancam-1.4.0.png) : trois instances du HTML de production dans des cadres mobiles de 360 × 780 px, présentant Scanner avec la caméra inactive, Réglages et Historique avec deux données fictives. Cette capture ne montre pas une caméra physique en fonctionnement.

### Tests automatisés et compilation

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Suite `npm test` | **81 réussis, 1 ignoré, aucun échec** | 82 tests au total. |
| Compilation | **Réussie** | HTML autonome `dist/ScanCam.html`, SHA-256 `889b1c72f89d455be82a9dba9f8c698a86864b004f6b60d0fe0aff0c28ebf208`. |

Pour régénérer le banc de simulation après la compilation :

```sh
node tests/browser-camera-harness.mjs
```

Ouvrir `dist/camera-check.html` dans l’aperçu local. Le générateur ajoute une page de développement distincte ; il ne modifie ni `dist/ScanCam.html` ni le pack PROD.

### Limites de cette qualification

Aucun essai sur webcam physique, lampe réelle, Safari ou téléphone physique n’a été réalisé pour cette qualification. La réception des boutons Volume d’un téléphone n’est pas validée par les essais de touches clavier dans Chrome Linux. Les autorisations, les marges de sécurité, le clavier virtuel, les gestes tactiles et les changements de hauteur du navigateur mobile restent à vérifier sur les appareils cibles.

**Aucun nouveau contrôle du contenu exact d’un CSV téléchargé n’est revendiqué pour 1.4.0.** La tentative de récupération du téléchargement depuis l’iframe de l’aperçu a expiré. La qualification du contenu CSV réalisée en 1.3.0 reste décrite dans sa section ; les tests unitaires du CSV, inchangés, font partie de la suite relancée. Cette limite de récupération du fichier ne permet pas, à elle seule, de conclure à un défaut de l’export.

## Qualification 1.3.0 — 10 novembre 2026

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Suppression individuelle | **Contrôlée dans le HTML compilé** | Corbeille par ligne ; Annuler et Échap conservent les données. Suppression d’une entrée non courante, du résultat courant, puis de la dernière entrée. Compteurs, lectures récentes, résultat et boutons restent cohérents ; filtre conservé et focus restauré. |
| Sélection multiple | **Contrôlée avec trois codes fictifs** | Cases par ligne et sélection globale des seules lignes affichées. Une recherche conserve les sélections masquées et indique leur nombre. Sélectionner puis désélectionner les résultats laisse intacte une sélection hors du filtre. |
| Copie et export du lot | **Contenu exact** | Copie de deux codes comparée au texte attendu. CSV téléchargé et relu : uniquement les deux entrées cochées, horodatages ISO avec millisecondes conservés. Sans sélection, le bouton reprend l’export de tout l’historique. |
| Suppression du lot | **Sous-ensemble exact** | Annulation préserve la sélection. Confirmation avec deux entrées, dont une masquée par le filtre : seuls ces deux codes sont supprimés ; le troisième et le résultat courant sont conservés. Suppression du dernier code sur mobile : compteurs à zéro, résultat vide et export/purge désactivés. |
| Conservation | **Vérifiée après rechargement** | Avec la conservation activée, seules les entrées restantes sont retrouvées après une suppression individuelle ou groupée. Les clés de stockage existantes sont conservées. |
| Date et heure | **Contrôlées** | Date et heure locale distinctes, secondes et millisecondes ; fuseau Europe/Paris affiché dans l’essai. L’attribut `datetime` et le CSV conservent l’ISO UTC exact. Il s’agit de la dernière lecture du code regroupé. |
| Petit écran | **Cadre de 320 × 844 px** | Largeur du document égale à 320 px, sans débordement. Barre mobile à y = 844 px. Cibles des cases à cocher de 44 × 44 px, actions de ligne de 44 px de haut. Les cinq cellules se réorganisent en carte. Effacer une sélection entièrement masquée rend le focus à la recherche. |
| Structure et syntaxe | **Contrôlées** | Aucun ID dupliqué ni cible de label/ARIA absente ; vérification syntaxique JavaScript réussie. |
| Tests automatisés | **57 réussis, 1 ignoré, aucun échec** | 58 tests au total, dont huit nouveaux cas de sélection et partition des entrées ; photo locale facultative non fournie. Identité format/contenu, relecture, filtre, entrées supprimées et ordre/métadonnées sont vérifiés. |
| Compilation | **Réussie** | HTML autonome `dist/ScanCam.html`, SHA-256 `b8034050a1b08855e1eaff7df89d8bf282fcdfd822dd441f252c5a82e85ca7ca`. |

[Capture de l’historique 1.3.0 avec une sélection multiple](screenshots/scancam-1.3.0.png).

Les contrôles d’interface ont été réalisés dans Chrome Linux, avec des images synthétiques. Aucun nouvel essai de webcam physique, de Safari ou de téléphone physique n’est annoncé. L’historique regroupe les relectures d’un même contenu et format ; retirer une ligne retire aussi son compteur de relectures.

## Historique de qualification 1.2.5 — 10 novembre 2026

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Nom et version | **Un seul emplacement sur PC** | La marque et `VERSION 1.2.5` restent en haut de la colonne. Suppression du doublon en bas de colonne et des deux pieds de page. Le titre mobile remplace la marque de la colonne masquée. |
| Réglages sur PC | **Bords supérieurs et inférieurs identiques** | Géométries mesurées dans Chrome Linux : caméra et pile de droite alignées, commandes matérielles ouvertes ou repliées, densité confortable et compacte. L’aperçu absorbe la hauteur disponible. |
| Grille intermédiaire | **Panneaux Son / Copie alignés** | À 1024 px et taille d’affichage 125 %, les deux cartes côte à côte ont les mêmes coordonnées haut/bas ; aucun débordement horizontal. |
| Grand écran | **Bandeau et panneaux alignés** | Cadre de 1920 px : les bords gauche/droit du titre et des actions suivent ceux de la carte Lecture. Les colonnes de Réglages ont le même bas. |
| Scanner et Historique sur PC | **Contrôlés** | Aperçu et Résultat ont les mêmes coordonnées haut/bas. Historique n’affiche ni marque ni version dans son contenu. |
| Mobile | **Contrôlé dans des cadres responsive** | Cadres de 320 et 390 px : Scanner occupe la hauteur disponible, sans débordement horizontal ; la navigation est fixe au bord inférieur. À 320 px, les cartes de Réglages partagent les mêmes marges. |
| Structure HTML | **Aucune référence cassée** | Aucun identifiant en double, aucune cible manquante pour les labels et attributs ARIA ; une seule occurrence du numéro de version dans le HTML source. |
| Tests automatisés | **49 réussis, 1 ignoré, aucun échec** | Suite existante relancée ; test facultatif sur photo locale ignoré. |
| Compilation | **Réussie** | HTML autonome `dist/ScanCam.html`, SHA-256 `f758a825e3788ae61a1c7c0072d0d6fb2305052adeb9be7924d720700663ce52`. |

[Capture de Réglages 1.2.5](screenshots/scancam-1.2.5.png), après défilement pour montrer les deux colonnes complètes et leur bord inférieur commun.

La correction concerne la présentation. Aucun nouvel essai sur webcam physique, Safari ou téléphone physique n’est annoncé. Les tests responsive ont été réalisés dans Chrome Linux sur le HTML compilé.

## Historique de qualification ScanCam 1.2.4 — 10 novembre 2026

| Périmètre | État | Portée |
| --- | --- | --- |
| Documentation et distribution | **Textes et chemins actualisés** | Nom ScanCam, fichier `dist/ScanCam.html`, archives `ScanCam-1.2.4-PROD.zip` / `ScanCam-1.2.4-DEV.zip` et dépôt `M4D135/ScanCam`. L’URL du site de test privé reste inchangée. |
| Continuité du stockage | **Compatibilité documentée** | Les clés `scanlibre.history.v1` et `scanlibre.preferences.v1` sont conservées pour retrouver les données à la même adresse, dans le même profil de navigateur. Le renommage n’impose pas une remise à zéro des données. |
| Compatibilité d’hébergement | **Points de raccordement identifiés** | Le workflow copie `dist/ScanCam.html` vers `index.html`. Le domaine, la branche `site`, `/srv/scan`, les unités `scan-update` et le marqueur du bloc Caddy existant gardent leur identité. |
| Compilation | **Réussie** | `npm run build` produit le HTML autonome `dist/ScanCam.html`, avec moteur et notices embarqués. |
| Tests automatisés | **49 réussis, 1 ignoré, aucun échec** | Suite existante relancée en 1.2.4 ; le test facultatif sur photo locale reste ignoré. |
| Titres et navigation | **Contrôlés dans Chrome Linux** | Scanner, Historique et Réglages affichent le nom ScanCam et la version 1.2.4 ; les titres de navigateur suivent les écrans. |
| Exemples fictifs | **Régénérés et vérifiés** | Le générateur vérifie le décodage exact avant d’écrire chaque fichier. Le QR de démonstration contient désormais « ScanCam — exemple de lecture ». |
| Script VPS | **Syntaxe et compatibilité relues** | `bash -n` réussit ; ancien marqueur Caddy conservé, dépôt cible renommé. Aucun script n’a été exécuté sur le VPS pendant cette qualification. |

[Capture de ScanCam 1.2.4](screenshots/scancam-1.2.4.png).

Le renommage ne modifie ni les traitements de détection ni le signal audio. Aucun nouvel essai matériel, Safari ou téléphone physique n’est annoncé pour cette version.

## Historique de qualification ScanLibre 1.2.3 — 9 novembre 2026

La version 1.2.3 épurait Scanner et regroupait ses paramètres dans Réglages → Lecture, sans modifier le moteur de lecture.

Les contrôles portent sur le **HTML compilé**, ouvert dans Chrome sous Linux dans des cadres responsive.

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Suite `npm test` relancée en 1.2.3 | **49 tests réussis, 1 ignoré, aucun échec** | 50 tests au total ; le test facultatif sur photo locale reste ignoré. |
| Scanner simplifié | **Contrôlé** | Aucun sélecteur sur Scanner ; aperçu, Caméra / Image et navigation mobile fixe. Les statuts de repos répétés et le bouton d’arrêt désactivé sont retirés de cet écran. Les erreurs et états de traitement restent disponibles. |
| Petit écran et portrait | **Sans débordement observé** | À 320 × 640 px : document de même taille, bas des actions à 559 px, navigation de 575 à 640 px. À 390 × 844 px : document de même taille, aperçu de 603 px, bas des actions à 763 px et barre au bas de la vue. |
| Paysage | **Sans débordement observé** | À 844 × 390 px : document de même taille, aperçu de 149 px, navigation de 325 à 390 px. |
| Présentation PC | **Contrôlée à 1 024 × 844 px** | Aperçu et résultat alignés ; les trois sélecteurs de Lecture occupent trois colonnes alignées dans Réglages. |
| Réglages → Lecture | **Fonctionnel et mémorisé** | Format Data Matrix, profil Précision, zone centrale et lecture renforcée désactivée retrouvés après rechargement. Remis à Tous les formats / Équilibré / Image entière / lecture renforcée active en fin d’essai. Champs empilés à 320 px. |
| Import d’un Data Matrix pâle fictif | **Lecture exacte** | `examples/data-matrix-pale.png` → `DEMO-PALE-0042`, avec ouverture de Résultat après import mobile. Le bouton Annuler apparaît pendant le traitement. |
| Annulation d’un lot | **Contrôlée** | Lot de 50 copies de la fixture fictive interrompu avec Annuler. Retour à Caméra / Image, focus sur Caméra, Scanner conservé et résultats déjà lus disponibles. Un lot complet de 50 copies a aussi été lu. |
| Informations déplacées | **Toujours alimentées** | Dernière analyse est affichée dans Réglages → Caméra après import : 960 × 720 px, durée observée de 103 ms. Cette durée ponctuelle n’est pas une mesure de débit. |
| Caméra indisponible | **Retour intégré** | En absence de matériel, message d’indisponibilité ; retour au bouton Caméra actif, sans bouton Arrêter désactivé sur Scanner. |
| Thèmes clair et sombre | **Contrôlés** | Changement de thème, puis retour au thème clair pour la capture de référence. |
| Raccords d’interface | **Revue statique effectuée** | IDs uniques, listeners et préférences conservés, commandes déléguées depuis Réglages et transfert de focus lors du changement de bouton. Les coins décoratifs sont masqués quand un statut actif occupe l’aperçu. |

[Capture du Scanner 1.2.3](screenshots/scanner-1.2.3.png).

**Limites :** aucun essai avec une webcam physique, Safari ou un téléphone physique pour ce correctif. L’état Arrêter pendant une capture réelle, les marges de sécurité matérielles et les changements de hauteur propres à Safari restent à vérifier sur appareil. Les tests d’import et la revue du code ne constituent pas une qualification matérielle.

## Historique de qualification ScanLibre 1.2.2 — 9 novembre 2026

Les contrôles portent sur le **HTML compilé**, ouvert dans Chrome sous Linux dans des cadres responsive. Le défilement reste celui du document, avec la restauration de position propre à chaque écran.

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Suite `npm test` relancée en 1.2.2 | **49 tests réussis, 1 ignoré, aucun échec** | 50 tests au total. Le test facultatif sur photo locale reste ignoré ; la suite existante passe après ce correctif de présentation. |
| Barre mobile ancrée | **Contrôlée** | Barre fixée au bord inférieur, sans retrait horizontal ni inférieur et sans rayon extérieur. Hauteur de commandes de 65 px ; la zone de sécurité fournie par le navigateur s’ajoute à son padding intérieur. |
| Scanner en petit écran | **Sans débordement observé** | Cadres de 390 × 844 et 320 × 640 px. La barre rejoint exactement le bas de la zone disponible ; le raccourci Réglages caméra à côté de Zone est masqué et le choix de zone occupe l’espace libéré. |
| Navigation entre écrans | **Fonctionnelle** | Scanner, Résultat, Historique et Réglages sont accessibles depuis les quatre onglets de la barre. |
| Fin de Réglages après défilement | **Accessible** | À 320 × 640 px, défilement maximal de 1 664 px pour une hauteur de document de 2 304 px. Le bas du pied de page est à 575 px, au niveau du haut de la barre ; le bas de la barre reste à 640 px. Aucun contenu final n’est masqué. |
| Présentation paysage | **Sans débordement observé** | Cadre de 844 × 390 px : barre de x = 0 à x = 837, correspondant aux 837 px disponibles après la barre de défilement de 7 px. Le bord inférieur reste à 390 px. |
| Agrandissement de l’interface à 200 % | **Sans débordement horizontal observé** | Réglages dans un cadre de 390 × 844 px : largeur de document de 383 px, soit la largeur disponible après la barre de défilement de 7 px. La navigation garde une hauteur de 65 px et son bord inférieur à 844 px. Échelle remise à 100 % en fin de contrôle. |
| Thèmes clair et sombre | **Changement fonctionnel** | Bascule entre les deux thèmes contrôlée dans l’interface. |
| Marges de sécurité et notifications | **Revue CSS effectuée** | La hauteur réservée au défilement et la position des toasts utilisent la même variable que la barre. Les marges de sécurité gauche, droite et basse sont prises en compte dans son padding. Leur valeur matérielle n’a pas été exercée dans ces cadres. |

[Capture de la navigation mobile 1.2.2](screenshots/mobile-nav-1.2.2.png).

Le site principal est [scan.estrasse.fr](https://scan.estrasse.fr). Le [site de test privé](https://scanlibre-test-m4d135.garden-lake-2660.chatgpt.site) reste une alternative avec connexion au compte ChatGPT associé au projet. Les mesures ci-dessus concernent le build local, pas une mesure de disponibilité de ces hébergements.

**Limites :** aucun essai sur Safari ou sur un iPhone/Android physique pour ce correctif. La zone de sécurité matérielle, la barre d’accueil, les changements de hauteur liés aux commandes de Safari et le clavier virtuel restent à vérifier sur l’appareil. Le seuil mobile reste de 900 px ; au-delà, y compris sur un téléphone en paysage large, la disposition PC s’applique.

## Historique de qualification ScanLibre 1.2.1 — 9 novembre 2026

La version 1.2.1 corrigeait la lecture de Data Matrix pâles et un cas précis de terminaison non conforme. Les résultats ci-dessous ont été obtenus lors de sa qualification, avant la modification de navigation 1.2.2.

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Suite `npm test` | **49 tests réussis, 1 ignoré, aucun échec** | Les tests synthétiques et les suites précédentes passent. Le test facultatif sur photo via variable d’environnement est ignoré ; le cas réel est exercé séparément dans le pipeline complet. |
| Petits Data Matrix pâles | **Récupération démontrée** | Scène synthétique de 960 × 720 px : gradient clair, grain déterministe, grand bord sombre et petit symbole à faible contraste. Lecture exacte normale, inclinée à 15°, inversée et inversée/inclinée ; la lecture simple échoue sur chaque variante. |
| Géométrie et données d’entrée | **Vérifiées** | Contours replacés dans les coordonnées de l’image entière après sélection de la zone centrale, centre conservé après rotation, pixels fournis inchangés. |
| Rejets du contraste local | **Vérifiés** | Fond avec grain et gradient sans symbole : aucun résultat. Les modes QR et codes-barres 1D ne retournent pas le Data Matrix. |
| Compatibilité de terminaison | **6 tests réussis** | Terminateur ASCII redondant avant PAD accepté après vérification ECC indépendante ; remplissage incorrect, ECC irrécupérable, contenu contradictoire, autres erreurs et symboles invalides refusés. Les codes conformes restent dans le décodeur standard. |
| Photo réelle signalée | **Lecture complète réussie en ligne de commande** | Photo entière de 1 080 × 1 440 px, sans recadrage ni transformation manuelle. Les modes Tous les formats et Data Matrix réussissent en Équilibré et Précision. Le contenu complet concorde avec la lecture indépendante de libdmtx ; la version précédente échouait sur cette image. |
| Import de cette photo dans le HTML compilé | **Réussi sur PC et dans la vue mobile** | Chrome Linux : photo entière importée en Tous les formats / Équilibré sur PC (444 ms observés), puis Data Matrix / Équilibré dans un cadre de 390 × 844 px. Contenu exact, ouverture de Résultat après import mobile. Copie puis collage dans la recherche : texte intégral conservé. |
| Budget Précision pour les codes 1D inclinés | **Préservé sur les cas testés** | Les fixtures Code 128, Code 39 et EAN-13 inclinées à 45° réussissent en Tous les formats / Précision avec le budget caméra par défaut de 700 ms : 138, 99 et 54 ms en ligne de commande. |
| Réseau | **Aucun chargement pendant les lectures** | Le moteur principal et les modules JavaScript de vérification sont embarqués. Les essais automatisés interdisent `fetch` pendant l’initialisation et le décodage. |

Le cas réel cumulait un faible contraste local et une terminaison Data Matrix rejetée par le moteur principal. La compatibilité est limitée à un octet ASCII d’unlatch `254` placé immédiatement avant PAD `129`, avec remplissage final valide. Les modules du symbole sont relus par une autre implémentation du parseur ECC200 et de Reed–Solomon. Après la seule normalisation de ce terminateur, le texte doit concorder intégralement avec le texte et les octets fournis par le premier moteur. Une erreur de checksum ou un autre défaut de format ne suffit jamais à produire un résultat accepté.

L’image réelle, son contenu décodé et ses identifiants ne sont pas ajoutés au dépôt, aux exemples ou aux packs. Les régressions reproductibles utilisent uniquement des données fictives. Les essais sur photo ne constituent pas une mesure de débit d’une webcam ni une qualification matérielle sur téléphone.

[Capture du contrôle navigateur avec un code fictif](screenshots/pale-example-1.2.1.png). L’exemple `examples/data-matrix-pale.png` est fourni pour reproduire une lecture à faible contraste, sans utiliser la photo réelle.

## Historique ScanLibre 1.2.0 — 7 novembre 2026

La version 1.2.0 réorganisait l’interface sans changer le moteur de lecture. Les résultats suivants décrivent les essais réalisés le **7 novembre 2026**, avant le correctif 1.2.1.

Les contrôles d’interface ont porté sur le **fichier HTML compilé**, ouvert dans Chrome sous Linux via `localhost`. Les petits formats ont été exercés dans des cadres de navigateur aux dimensions indiquées : ils vérifient la présentation responsive, pas le comportement d’un téléphone physique ou de Safari.

### Résultats automatisés de 1.2.0

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Suite `npm test` | **40 tests réussis, 1 ignoré, aucun échec** | Le test facultatif sur photo locale n’a pas été exécuté pour cette qualification 1.2.0. |
| Faible contraste | **Gain démontré** | Code 128, EAN-13, Data Matrix et QR synthétiques échouent avec la lecture simple et réussissent avec le rattrapage de contraste. |
| Codes-barres fins en diagonale | **Gain démontré** | Code 128, Code 39 et EAN-13 inclinés à 45° échouent avec la lecture simple et réussissent en Précision. |
| Réglages caméra | **12 tests sur tracks simulés** | Capacités, pas et bornes, refus, demande ignorée, retour retardé, réinitialisation, arrêt et remplacement. |
| Bip | **2 tests audio simulés** | Niveau borné, zéro silencieux, absence de voix lorsque l’audio est bloqué et remplacement d’un bip précédent. |
| Réseau du moteur | **Aucune requête** | Les tests interdisent `fetch` durant l’initialisation et les lectures. |

### Contrôles de l’interface 1.2.0

| Périmètre | Résultat | Portée |
| --- | --- | --- |
| Présentation PC | **Contrôlée** | Largeur de 1 363 px, thèmes sombre et clair, lecteur/résultat et écrans Historique/Réglages. |
| Écrans mobiles | **Contrôlés** | Cadres de 320 × 640, 390 × 844 et 820 × 844 px ; Scanner, Résultat, Historique et Réglages s’affichent séparément. Le seuil de navigation mobile est de 900 px. |
| Changement de disposition | **Contrôlé** | Passage de 1 024 à 390 px, avec adaptation de la navigation et des panneaux. |
| Scanner à 320 × 640 px | **Tient dans la zone disponible** | Largeur du document : 320 px ; hauteur : 640 px. Le bas des commandes est à 529,6 px, avant la barre de navigation qui commence à 558 px. |
| Agrandissement à 200 % | **Sans débordement horizontal observé** | Vérifié sur PC à 1 363 px et dans Réglages à 320 px. |
| Import de codes synthétiques | **Contenu exact** | Code 128 peu contrasté : `INVENTAIRE-00042` ; QR à champs nommés : `S/N: DEMO-2026; P/N: GENERIC-42`. Résultats, lectures récentes et compteurs cohérents. |
| Texte long | **Conservé et copié intégralement** | QR synthétique de 854 caractères ; copie manuelle exacte et absence de débordement horizontal. |
| Import depuis Historique sur mobile | **Réussi** | Ctrl+O ouvre l’import ; après la fin du lot, l’écran Résultat est affiché. |
| Consultation de l’historique | **Réussie** | Recherche `INVENTAIRE`, puis Afficher, copie exacte et retour navigateur ; filtre et focus conservés. |
| Export CSV | **Fichier relu et exact** | Deux entrées, cinq colonnes, contenu contrôlé après téléchargement. |
| Confirmation de suppression | **Réussie** | Annuler conserve les deux entrées. Confirmer remet à zéro les compteurs, le résultat courant, les lectures récentes et l’état `data-has-result`, puis réaffiche l’état vide. |
| Historique volontaire | **Mémorisation vérifiée** | Deux entrées retrouvées après activation de la conservation et rechargement. |
| Préférences | **Mémorisation vérifiée** | Volume 100 %, densité Compacte et animations Réduites retrouvés au rechargement. En fin d’essai, densité Confortable, animations Expressives et échelle 100 % ont été sélectionnées. |
| Aperçu dans Réglages | **Déplacement du même élément vérifié** | `previewStage` passe dans l’emplacement de Réglages, puis revient dans Scanner, sans duplication de vidéo/canvas. |
| Caméra absente | **Erreur intégrée** | Démarrage tenté depuis Réglages : message d’indisponibilité dans l’interface ; aucune webcam physique disponible. |
| Raccords d’accessibilité | **Revue statique effectuée** | IDs uniques, libellés de commandes, cibles de focus, aide, nom du raccourci caméra et indicateur de résultat reliés. Cela ne constitue pas un essai avec lecteur d’écran. |

La lecture caméra notifie un nouveau résultat sans changer d’écran. Sur mobile, un import réussi ouvre Résultat à la fin du lot seulement si Scanner est toujours affiché. Ces comportements sont séparés dans l’application ; les essais d’import ci-dessus ne valident pas une lecture sur webcam physique.

### Limites de qualification de 1.2.0

| Périmètre | État | Portée |
| --- | --- | --- |
| Webcam physique et commandes matérielles | **Non testées** | Aucune webcam physique disponible dans l’environnement. Les simulations ne valident pas un pilote ou un modèle réel. |
| Téléphone/tablette physique et Safari | **Non testés** | Les dimensions mobiles ont été exercées dans Chrome sous Linux ; pas de qualification tactile, de permissions ou de caméra sur iOS/Android. |
| Photo réelle dans l’interface 1.2.0 | **Non retestée** | Les imports de cette qualification utilisent des images synthétiques. Le test photo facultatif de la suite a été ignoré. |
| Niveau sonore audible sur le poste | **Non mesuré** | Le signal Web Audio est couvert par simulation ; le niveau réel dépend du système et des haut-parleurs. |
| Windows et ouverture directe `file://` | **Non testés** | QA sur navigateur Linux via `localhost`. La navigation directe vers un fichier est bloquée dans cet environnement de test. |
| Lecteur d’écran | **Non testé** | Les vérifications statiques et de focus ne remplacent pas une qualification avec une technologie d’assistance. |

Les exemples versionnés sont fictifs. Aucun nouvel appel réseau ni dépendance externe n’avait été ajouté pour la refonte 1.2.0. Le gain de décodage observé sur des fixtures ne constitue pas une promesse de lecture de tous les codes ni une mesure de cadence sur webcam. Les limites matérielles ci-dessus restent applicables à 1.2.1, 1.2.2 et 1.2.3 ; le contrôle de la photo signalée est décrit séparément dans la qualification 1.2.1.

## Couverture automatisée de 1.2.1

### Moteur et récupération

`tests/decoder.test.mjs` vérifie l’initialisation partagée du moteur embarqué, les Data Matrix tournés et inversés, le filtrage des formats, les codes 1D, les caractères Unicode et de contrôle, les images vides, le test photo facultatif et l’absence de réseau.

`tests/detection.test.mjs` compare la lecture simple et les profils supplémentaires sur des images synthétiques construites indépendamment du code de récupération. Il contrôle le faible contraste global, les Data Matrix pâles sur une scène à contraste global élevé, les deux polarités, les codes fins en diagonale, les coordonnées après rotation et recadrage, l’exclusion des codes extérieurs à la zone centrale, le filtrage des formats, l’annulation entre les passes, les limites d’image et la conservation des pixels d’entrée. Les trois profils s’arrêtent dès qu’une passe trouve des résultats.

`tests/datamatrix-compat.test.mjs` construit des symboles fictifs avec leurs blocs ECC et vérifie le cas précis de terminaison redondante. Les tests opposent ce cas aux remplissages invalides, aux erreurs de format différentes, aux ECC irrécupérables et aux candidats dont le texte ou les octets ne correspondent pas au symbole vérifié.

Pour les modes de codes 2D et Tous les formats, Équilibré effectue au maximum quatre passes : original, contraste local sombre, contraste global, puis contraste local clair. Précision ajoute, selon le format, une recherche en diagonale et un seuil alternatif ou agrandissement, pour un maximum de six passes. Rapide reste à une seule passe ; désactiver la lecture renforcée conserve également la lecture simple. Le budget peut arrêter la recherche avant d’atteindre ces plafonds.

La lecture 1D conserve son traitement de contraste global et une confirmation sur au moins deux lignes. Les images de travail du contraste local, de rotation et d’agrandissement sont limitées à 4 mégapixels ; les entrées du pipeline à 20 mégapixels. L’application réduit au préalable ses imports à 4 096 pixels sur le plus grand côté et ses captures selon le profil. Les coordonnées des images de travail réduites sont remappées vers l’image originale.

Le budget de recherche est **souple** : il est contrôlé entre les appels synchrones du moteur. Un appel WASM déjà lancé ne peut pas être interrompu instantanément. Le pipeline rend la main entre les passes et n’émet pas de résultat lorsque la session a été annulée.

### Caméra

`tests/camera.test.mjs` utilise des doubles de `MediaStreamTrack` pour vérifier :

- Les réglages réellement annoncés, les fonctions fixes ou absentes et les valeurs non communiquées.
- Les résolutions préférées et la cadence maximale, sans demande de microphone.
- L’application sérialisée, les bornes et l’alignement sur les pas matériels.
- La dépendance des valeurs manuelles aux modes de mise au point, d’exposition et de balance des blancs.
- Les refus explicites, les demandes ignorées silencieusement et les valeurs retournées avec retard.
- La conservation des contraintes vidéo et la restauration des réglages initiaux.
- L’invalidation d’une ancienne caméra pendant ou après une modification.

La réussite d’`applyConstraints()` ne suffit pas : le contrôleur vérifie les valeurs de `getSettings()`. Il attend au maximum 240 ms supplémentaires lorsqu’elles arrivent avec retard. Aucun identifiant de caméra n’est enregistré dans les préférences.

### Données et son

`tests/core.test.mjs` vérifie les champs nommés dans les textes et objets JSON, une paire structurée complète, le rejet des conflits, les liens HTTP(S) sûrs et le CSV. Les caractères, séparateurs, guillemets et sauts de ligne sont conservés ; les formules de tableur sont neutralisées dans l’export. Une suite numérique isolée n’est pas interprétée automatiquement comme un numéro de série.

`tests/sound.test.mjs` vérifie le curseur borné entre 0 et 100, le silence à zéro, le plafond du gain, l’absence de voix lorsque l’audio est bloqué et le remplacement d’un bip en cours pour éviter d’additionner plusieurs signaux. Le bouton de test peut préécouter le niveau même si les confirmations automatiques sont désactivées.

## Reproduire

Avec Node.js 24 ou supérieur :

```sh
npm ci
npm test
npm run build
python scripts/package.py
```

Le build courant produit `dist/ScanCam.html`. Le moteur `zxing-wasm 3.1.6`, les modules de vérification `@zxing/library 0.23.0` et l’outil de compilation `esbuild 0.28.2` sont verrouillés dans `package-lock.json`. Python sert uniquement à créer les archives de distribution.

Pour le test photo, garder l’image hors du projet. Les noms de variables `SCANLIBRE_TEST_IMAGE` et `SCANLIBRE_TEST_EXPECTED` restent utilisables par compatibilité. Exemple PowerShell avec des valeurs fictives :

```powershell
$env:SCANLIBRE_TEST_IMAGE = 'C:\TestsLocaux\etiquette.png'
$env:SCANLIBRE_TEST_EXPECTED = 'AB01234567,ZZ123AA#ABF'
npm test
Remove-Item Env:\SCANLIBRE_TEST_IMAGE
Remove-Item Env:\SCANLIBRE_TEST_EXPECTED
```

Sans `SCANLIBRE_TEST_IMAGE`, le test est ignoré. Sans `SCANLIBRE_TEST_EXPECTED`, il vérifie seulement la présence d’un Data Matrix. Ce test utilise le décodeur simple sur le fichier ; il ne remplace pas un essai du pipeline RGBA complet ou de l’import HTML pour les images nécessitant le contraste local.

## Essais à réaliser sur les appareils cibles

| Essai | Résultat attendu |
| --- | --- |
| Ouvrir le fichier téléchargé avec Edge ou Chrome | Nom ScanCam, commandes Caméra / Image disponibles après chargement et import fonctionnel sans connexion. |
| Ouvrir [scan.estrasse.fr](https://scan.estrasse.fr) sur un téléphone ou une tablette | Quatre écrans accessibles ; vérifier les autorisations dans le navigateur réel. Le site de test privé reste disponible en alternative avec connexion si demandée. |
| Faire défiler Scanner et Réglages sur mobile | Barre ancrée au bord inférieur de la zone web ; dernières commandes accessibles. Les menus Format, Profil et Zone sont regroupés dans Réglages → Lecture. |
| Tourner l’appareil, ouvrir le clavier et afficher/masquer les commandes de Safari | Navigation accessible dans la zone visible, marges de sécurité adaptées à l’appareil et champs utilisables ; confirmer ce comportement sur le navigateur réel. |
| Activer une webcam | Aperçu, définition et cadence réelles affichés ; aucune demande de microphone. |
| Ouvrir Réglages pendant la lecture | Le même aperçu vidéo reste actif et visible ; seules les capacités annoncées sont proposées, une valeur inconnue est désactivée. |
| Passer la mise au point en manuel, régler la distance, réactiver l’automatique | Netteté ajustable si le matériel le permet ; aucune distance manuelle imposée après réactivation de l’autofocus. |
| Changer zoom, exposition, contraste ou netteté | Valeur réelle confirmée, ou message de refus avec valeurs actuelles conservées. |
| Réinitialiser | Retour aux valeurs observées au début de la session caméra. |
| Changer résolution, cadence ou caméra | Ancien flux libéré, nouveau flux propre ; valeur réellement obtenue affichée. |
| Essayer Image entière puis Zone centrale | Le cadre correspond à la zone analysée ; les codes hors cadre ne sont pas lus dans ce mode. |
| Comparer Équilibré et Précision | Précision peut trouver davantage de codes difficiles, avec une analyse plus lente. |
| Conserver un code devant l’objectif puis le retirer et le représenter | Pas de bip continu pour le même code ; nouvelle lecture après sa représentation. |
| Régler le volume à 0, 30 et 100 %, puis Tester le son | Silence à zéro et niveau croissant ; préférence retrouvée après rechargement. |
| Arrêter, utiliser Échap ou passer sur un autre onglet | Webcam libérée ; reprise à la demande. Échap ferme d’abord une aide ou une confirmation ouverte. |
| Passer dans Historique ou dans Résultat sur mobile | Caméra libérée, y compris si une demande d’autorisation était encore en cours ; reprise explicite depuis Scanner. |
| Lire un code avec la caméra sur mobile | Notification ouvrant Résultat, sans changement d’écran automatique pendant la lecture. |
| Importer un lot sur mobile, puis consulter un autre écran | Les images continuent d’être traitées ; ouverture automatique de Résultat en fin de lot seulement si Scanner est toujours affiché. |
| Copier les résultats et exporter | Contenu exact ; champs identifiés lorsque disponibles ; cinq colonnes CSV. |
| Activer puis désactiver la conservation de l’historique | Résultats restaurés uniquement lorsque la conservation est activée et que le stockage est autorisé. |
| Thème, affichage 100 à 200 %, densité et animations | Commandes lisibles, sans contenu hors des panneaux ; le mode Suivre l’appareil respecte la préférence système de réduction des mouvements. |

## Limites

La netteté, l’éclairage, les reflets, la taille des modules et la distance minimale de mise au point restent déterminants. Le logiciel ne crée pas de détails absents de l’image et ne peut pas exposer un réglage que le navigateur ou la webcam ne fournit pas.

Les limites applicatives sont de 500 codes distincts dans l’historique, 50 images par lot, 30 Mo et 60 mégapixels par fichier avant réduction. Les scans restent du texte ; aucune page ne s’ouvre automatiquement. L’utilisation d’un autre logiciel passe par le presse-papiers, sans injection clavier globale.

Le fichier embarque son moteur et n’utilise aucune ressource distante. La politique `connect-src 'none'` interdit les connexions applicatives ; cela ne décrit pas le trafic propre du navigateur ou une page ouverte volontairement par l’utilisateur.

Références : [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [capacités caméra](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities), [application des contraintes](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/applyConstraints), [ZXing ReaderOptions](https://sec-ant.github.io/zxing-wasm/docs/interfaces/full.ReaderOptions.html).
