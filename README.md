# ScanCam

**ScanCam 1.8.0 — candidat d’inventaire par Data Matrix, QR code, code-barres et saisie, avec exports CSV/XLSX et sauvegarde JSON.**

Le fichier HTML autonome reste **gratuit**, sans compte ScanCam, publicité, abonnement ni serveur local. Les hôtes Android, iPhone/iPad et Windows embarquent le même lecteur. Le candidat ajoute les fiches d’inventaire, les corrections de série/référence, le contexte de liste, les fichiers natifs et l’OCR local avec validation humaine lorsque la plateforme le permet. Les communications des SDK et des magasins sont décrites dans la [confidentialité](docs/commercial/PRIVACY.md) ; traitement local ne signifie pas absence de tout trafic réseau natif.

Une nouvelle édition Store propose **1 liste et 30 codes distincts stockés simultanément**, puis un déblocage permanent par achat unique. La cible France est **2,99 € par magasin**, à configurer ; aucun prix ou produit publié n’est affirmé. Une relecture ne consomme pas une place et supprimer une entrée en libère une. Consultation, copie, exports et restauration restent accessibles. Les anciennes installations gratuites reconnues gardent un droit hérité, distinct d’un achat. Capacités ordinaires : 100 listes, 2 000 codes par liste, journal de 1 000 lectures ; les données restaurées au-delà de ces plafonds sont préservées.

**État du candidat :** code développé, versions web/Android/iOS/Windows construites et contrôles logiciels réussis, dont 181 tests JavaScript, 31 contrôles navigateur et essais des vrais moteurs OCR mobiles en CI. Les preuves distinguent SDK, simulateurs, émulateurs et services simulés. La qualification sur appareils et les achats natifs restent à effectuer. Les éléments manquants de signature, d’identité de magasin et de publication sont détaillés dans le [dossier de préparation](docs/commercial/STORE-READINESS.md). Il n’y a pas de nouvelle release ou de mise en ligne de magasin annoncée ici. Voir [preuves de validation](docs/commercial/VALIDATION.md), [aide FR/EN](docs/commercial/HELP-FAQ.md), [Android](docs/ANDROID.md), [iOS](docs/IOS.md) et [Windows](docs/commercial/WINDOWS.md).

## Historique des versions précédentes

Les paragraphes suivants décrivent les versions indiquées ; leurs états de distribution et de réseau ne décrivent pas le candidat 1.8.0.

La version **1.7.2** soigne l’écran Scanner sur téléphone. Sur iPhone, l’image de la caméra pouvait rester petite au milieu de l’aperçu jusqu’au redémarrage de l’application ; elle est maintenant redessinée à pleine taille dès que l’aperçu ou le flux de la caméra change de taille. L’interface prend un aspect de verre translucide : barre d’onglets flottante en forme de pilule, en-tête transparent, sélecteur **Manuel / Auto** en pilule, boutons d’outils ronds. Le gros bouton passe de 96 à 64 px de haut (56 px en paysage) et l’aperçu gagne la place : à 390 × 844, il passe de 489 à 523 px de haut.

La version **1.7.1** sort le dernier code lu de l’image : il s’affiche **sous le gros bouton**, avec **Annuler** et le nom de la liste qui l’a reçu ; l’aperçu reste entièrement dégagé. Sur téléphone, la pastille de la liste active disparaît de Scanner : l’onglet **Listes** choisit la liste qui reçoit les lectures, et l’aperçu gagne de la hauteur. L’en-tête, les marges, la carte du code et les onglets sont resserrés sur téléphone ; à 390 × 844, l’aperçu passe de 399 à 489 px de haut et le gros bouton garde ses 96 px. Les grands téléphones tenus en paysage (iPhone Pro Max, Galaxy A18…) prennent la mise en page de téléphone au lieu de celle du PC, qui laissait un aperçu de quelques dizaines de points de haut. Le réglage « en bas / en haut » de 1.7.0 disparaît. Sur téléphone, les fenêtres du bas remontent au-dessus du clavier : renommer une liste avec le crayon ou en créer une ne cache plus le champ, y compris sur iPhone.

La version **1.7.0** ajoute le **zoom au pincement** pour viser : deux doigts sur l’aperçu utilisent le zoom de la caméra quand le navigateur l’expose, sinon agrandissent l’image jusqu’à ×4 en n’analysant que la partie visible ; une pastille **×2,0** ramène à la vue entière. Le dernier code lu s’affiche désormais **en bas de l’aperçu**, ou en haut au choix dans **Réglages → Interface**. Voir [Zoomer pour viser](#zoomer-pour-viser).

La version **1.6.0** remplace l’historique par des **listes** et garde le résultat sur l’écran de lecture. Le dernier code lu s’affiche en haut de l’aperçu, avec **Annuler** ; un appui dessus ouvre ses détails. Le scan se fait au pouce et sans regarder : un seul gros bouton en bas, toujours au même endroit, et une vibration et un son différents pour un nouveau code, un code déjà lu et un échec. Chaque lecture va dans la **liste active**, choisie depuis la pastille de l’aperçu : la liste par défaut (« Liste 1 »), que l’on peut renommer, ou une nouvelle liste créée au lieu de purger l’ancienne. Un code déjà présent dans la liste n’y est pas dupliqué : son compteur augmente et il remonte en tête. L’écran **Listes** crée, renomme, vide, supprime, exporte et importe des listes, et déplace ou copie des codes de l’une à l’autre. Le **journal** garde les 1 000 dernières lectures, toutes listes confondues, même effacées d’une liste. La navigation passe à trois écrans : **Scanner**, **Listes** et **Réglages**. L’historique d’une version précédente devient « Liste 1 » à la première ouverture. L’APK Android 1.6.0 suit : import d’une liste par le sélecteur de documents d’Android et trois vibrations distinctes. Une **app iPhone** arrive avec cette version, voir [`docs/IOS.md`](docs/IOS.md).

La version **1.5.1** rend la visée plus fluide : le décodage tourne dans un **fil séparé** (Web Worker) et les images de la caméra lui sont transmises sans copie, si bien que l’interface ne se fige plus pendant une analyse ; les animations du viseur ne sollicitent plus que le compositeur et le flou derrière les barres disparaît. Les résultats de lecture sont inchangés ; un navigateur qui refuse les workers garde l’ancien fonctionnement. Dans l’application Android, **Enregistrer** place le CSV sur le téléphone (« Enregistrer sous » d’Android) et **Partager** l’envoie. L’identité de production devient **ScanCam** (`fr.estrasse.scancam`), distincte des compilations de test : voir [la migration](docs/ANDROID.md#depuis-une-ancienne-compilation-de-test). Le matériel de signature historique a depuis été constaté dans le dépôt public ; son traitement bloque la distribution commerciale, voir [Signature](docs/ANDROID.md#signature).

La version **1.5.0** ajoute l’**application Android**. Elle embarque le même lecteur et apporte ce qu’une page web ne peut pas obtenir : les **boutons Volume** déclenchent la lecture, l’export CSV passe par le partage Android, une photo de la galerie peut être partagée vers ScanCam, et l’application n’a aucun accès Internet. Le lecteur web reste identique dans le navigateur. Voir [`docs/ANDROID.md`](docs/ANDROID.md).

La version **1.4.1** dégage l’aperçu dès qu’un code est validé : le cadre de visée disparaît, une petite coche verte confirme la lecture pendant **650 ms**, puis s’efface. En manuel, le cadre revient au prochain appui sur **Scanner**. Le grand bandeau mobile « Code lu » est supprimé ; le résultat reste accessible par son onglet et son indicateur. Le retour visuel reste bref et statique lorsque les animations sont réduites.

La version **1.4.0** démarre la caméra en **visée manuelle** : viser, puis appuyer sur **Scanner** pour lire un seul code dans le cadre central. Elle ajoute la lampe à portée de main, un déclencheur clavier configurable avec association et test, et une interface fixe sur PC comme sur mobile. Réglages se parcourt par catégories ; l’historique utilise des pages adaptées à la place disponible. Le mode **Auto** reste accessible et son choix est mémorisé.

La version **1.3.0** ajoute la suppression individuelle et la sélection de plusieurs scans pour les copier, les exporter ou les supprimer ensemble. Les suppressions demandent confirmation. La date de dernière lecture affiche désormais l’heure locale jusqu’aux millisecondes, avec le fuseau indiqué dans l’en-tête du tableau.

La version **1.2.5** retire les mentions répétées du nom et du numéro de version : ils figurent une seule fois, en haut de la colonne latérale sur PC. Les pieds de page sont supprimés. Les panneaux de Réglages s’alignent en hauteur, avec un aperçu caméra adaptable, et les titres suivent les mêmes marges que les panneaux sur grand écran.

La version **1.2.4** renomme ScanLibre en **ScanCam**, dans l’application, le fichier HTML et les packs. Les clés de stockage existantes sont conservées : les réglages et l’historique enregistré restent accessibles sur la même adresse, dans le même profil de navigateur.

La version 1.2.3 simplifie Scanner autour de l’aperçu et des actions **Caméra / Image**. **Format**, **Profil de lecture**, **Zone de recherche** et **Lecture renforcée** sont réunis dans **Réglages → Lecture**. Le bouton caméra laisse place à **Arrêter** pendant la capture ou à **Annuler** pendant le démarrage et l’import. Les informations de la caméra et de la dernière analyse se trouvent dans **Réglages → Caméra**.

La version 1.2.2 fixe la navigation mobile au bord inférieur, sur toute la largeur, et retire le raccourci Réglages caméra redondant à côté du choix de zone. Le contenu défile au-dessus de la barre ; les quatre écrans restent accessibles en permanence.

Le moteur conserve les améliorations de la version 1.2.1 : récupération des Data Matrix pâles sur un fond irrégulier et compatibilité ciblée pour un terminateur redondant rencontré sur certaines étiquettes, avec vérification indépendante de la correction d’erreurs et concordance exacte du contenu décodé.

## Démarrer

### Version en ligne

[Ouvrir ScanCam sur scan.estrasse.fr](https://scan.estrasse.fr) dans un navigateur complet, puis autoriser la caméra ou ouvrir une image. C’est l’adresse principale du lecteur en ligne ; aucun téléchargement n’est nécessaire pour l’essayer.

Le [site de test privé](https://scanlibre-test-m4d135.garden-lake-2660.chatgpt.site) reste disponible en alternative. Il demande le compte ChatGPT associé au projet si la session n’est pas déjà ouverte.

La page hébergée nécessite une connexion Internet pour être chargée ; son analyse des codes reste locale. Le fonctionnement hors ligne du fichier téléchargé ne constitue pas une garantie de mise en cache hors ligne du site.

### Fichier HTML autonome

1. Récupérer le **pack PROD** dans les [Releases du projet](https://github.com/M4D135/ScanCam/releases).
2. Extraire l’archive dans un dossier local.
3. Ouvrir **`ScanCam.html` dans Microsoft Edge ou Google Chrome**. Si le double-clic utilise une autre application, choisir **Ouvrir avec**.
4. Cliquer sur **Activer la webcam** (**Activer la caméra** sur mobile) et autoriser la caméra.
5. En mode **Manuel**, placer le code entier dans le cadre central, attendre une image nette, puis appuyer sur **Scanner**. Un nouvel appui lance la lecture suivante.
6. Pour lire en continu, choisir explicitement **Auto**. Pour un fichier, utiliser **Ouvrir une image** (**Image** sur mobile) : l’image entière est analysée.
7. Les paramètres de détection se trouvent dans **Réglages → Lecture** ; la durée de recherche et les raccourcis sont dans **Déclenchement**.

Le fichier doit être téléchargé et ouvert dans le navigateur. Un aperçu de fichier dans GitHub, une messagerie ou une autre application peut empêcher l’accès à la caméra.

Les packs historiques `ScanCam-x.y.z-PROD.zip` contiennent le HTML autonome ; les packs DEV contiennent les sources nécessaires à la reconstruction. Le candidat 1.8.0 est préparé sur `work/scancam-commercial-2-99`, sans nouvelle release. Après compilation, le résultat se trouve dans `dist/ScanCam.html`. Les fichiers générés ne sont pas suivis dans Git.

Trois images de démonstration entièrement fictives sont fournies dans `examples/` : un Data Matrix avec une paire d’identifiants fictifs, un QR contenant du texte et `data-matrix-pale.png`, un petit Data Matrix peu contrasté sur fond texturé.

### Application Android

1. Pour une version déjà publiée, consulter les [Releases du projet](https://github.com/M4D135/ScanCam/releases). Le candidat 1.8.0 n’est pas annoncé comme APK de production prêt à installer. Une mise à jour conserve les données seulement avec une identité et une signature compatibles ; sauvegarder avant toute migration. Une ancienne compilation de test est une application distincte.
2. Autoriser l’installation lorsque Android le demande, puis ouvrir **ScanCam**.
3. Appuyer sur **Activer la caméra** et accepter l’accès à la caméra. En mode **Manuel**, viser puis appuyer sur **Scanner** ou sur un **bouton Volume**.

Android 8.0 ou supérieur et Android System WebView sont nécessaires. Le candidat mémorise les listes et déclare la caméra, les vibrations et Internet pour ses composants natifs. ML Kit peut envoyer des métriques ; les achats utilisent Google Play. Installation, signature et limites : [`docs/ANDROID.md`](docs/ANDROID.md).

### Application iPhone

L’app embarque le même lecteur et propose retours tactiles, fichiers natifs, Vision et StoreKit 2 dans le candidat 1.8.0. Elle vise iOS 15 ou supérieur et comprend une cible iPad à qualifier. Une app ou IPA non signée doit passer par un circuit de signature autorisé avant installation. TestFlight nécessite un build signé puis traité dans App Store Connect ; une IPA non signée ne s’y installe pas directement. Les 10 tests iOS, dont Vision réel, et le build appareil non signé ont réussi en CI ; le dernier SDK et les artefacts correspondants sont identifiés dans [`docs/commercial/VALIDATION.md`](docs/commercial/VALIDATION.md). Voir [`docs/IOS.md`](docs/IOS.md).

### Application Windows candidate

Le nouvel hôte WPF/WebView2 charge le même HTML sur une origine HTTPS locale fixe, sans serveur local. Le build prépare un ZIP gratuit et un ZIP de découverte Store sans achat disponible faute d’association réelle. Le MSIX exige l’identité de l’éditeur ; son OCR exige aussi une langue Windows installée. Les ZIPs portables ne proposent pas l’OCR. Compilation obtenue, exécution sur Windows et achats non qualifiés : [`docs/commercial/WINDOWS.md`](docs/commercial/WINDOWS.md).

## Navigation sur PC et mobile

**Scanner** donne la place à l’aperçu et à un seul gros bouton, toujours au même endroit en bas de l’écran, sous le pouce : **Activer la caméra**, puis **Scanner** en manuel, ou **Pause / Reprendre** en Auto. Sur mobile, il occupe toute la largeur sur 64 px de haut ; téléphone en paysage, il passe en bas à droite. Les commandes secondaires sont en haut, loin du pouce, et ne bougent jamais : **Manuel / Auto**, **Image**, le bouton caméra (lecture quand la caméra est éteinte, **Arrêter** quand elle tourne) et, dans le coin, **Lampe**. Sous le gros bouton s’affiche le dernier code lu, avec **Annuler** et la liste qui l’a reçu ; un appui sur le code ouvre ses détails. En paysage, les commandes tiennent sur une ligne. Sur PC, la liste active est aussi dans la colonne de droite. Les paramètres de détection sont regroupés dans **Réglages → Lecture**.

Le scan se fait sans regarder l’écran : appuyer sur **Scanner**, balayer l’étiquette pendant la recherche (3 secondes par défaut), et le téléphone répond. Une vibration courte et un bip montant signalent un **nouveau code** ; deux vibrations et deux bips, un code **déjà dans la liste** (son compteur augmente) ; une vibration longue et un son grave, **aucun code lu**. Dans l’application Android, les boutons Volume déclenchent aussi la lecture (**Réglages → Déclenchement**). Sur iPhone, Safari ne donne pas accès au vibreur et coupe le son quand le téléphone est en mode silencieux.

L’application tient dans la fenêtre, **sans défilement global des pages**, sur PC comme sur mobile. Sur PC, la colonne de droite montre la **liste active** : ses compteurs, ses dernières lectures et **Nouvelle liste**. **Listes** regroupe les listes, le contenu de chacune (recherche, pages, sélection, copie, export, déplacement et suppression) et le journal. **Réglages** propose les catégories **Lecture**, **Déclenchement**, **Caméra**, **Commandes**, **Son**, **Copie et listes** et **Interface**, ouvertes une à une. Les commandes matérielles de la caméra se parcourent également par pages si nécessaire.

Sur mobile, la barre fixée en bas donne accès à trois écrans : **Scanner**, **Listes** et **Réglages**. Son fond englobe la zone de sécurité indiquée par le navigateur pour la barre d’accueil de l’appareil. La visée reste fixe sous les gestes du doigt. Téléphone en paysage, l’aperçu passe à gauche, les commandes et le gros bouton à droite. Les fenêtres (détails d’un code, choix de liste, confirmations) s’ouvrent en bas de l’écran sur mobile et au centre sur PC ; le bouton Retour d’Android ou du navigateur les ferme avant de changer d’écran.

Une lecture caméra affiche brièvement une coche verte, sans quitter le scanner ni déplacer son contenu. Les contours de détection ne restent pas sur la vidéo. La carte du dernier code indique le format, l’heure, la liste qui a reçu le code et, pour une relecture, le nombre de lectures (×2, ×3…). **Annuler** retire cette lecture de la liste et du journal. Un appui sur la carte ouvre les détails : vues **Contenu / Champs**, liste, nombre de lectures, première et dernière lecture, **Copier**, **Ouvrir le lien** et **Retirer de la liste**. Un texte long défile à l’intérieur de son champ sans déplacer la page ; le zoom du navigateur reste possible.

Toucher une ligne de liste, ou une des dernières lectures de la colonne PC, ouvre les mêmes détails. Le retour à la liste conserve la recherche et la page consultée, dans les limites du nombre d’entrées encore présentes.

![Scanner, Listes, contenu d’une liste et journal dans ScanCam 1.6.0](docs/screenshots/scancam-1.6.0.png)

Aperçu de 1.6.0 dans quatre cadres de 390 × 844 px, avec une caméra simulée et des codes fictifs.

![Confirmation brève après une lecture caméra dans ScanCam 1.4.1](docs/screenshots/scancam-1.4.1.png)

Aperçu du retour visuel dans un cadre de 390 × 844 px, avec une caméra simulée et un QR fictif.

![Écrans mobiles fixes de ScanCam 1.4.0](docs/screenshots/scancam-1.4.0.png)

Aperçu du HTML de production dans trois cadres de 360 × 780 px ; les codes affichés sont fictifs.

[Historique avec sélection multiple en 1.3.0](docs/screenshots/scancam-1.3.0.png)

[Panneaux de Réglages alignés dans ScanCam 1.2.5](docs/screenshots/scancam-1.2.5.png)

[Interface avant simplification 1.2.4](docs/screenshots/scancam-1.2.4.png)

[Ancienne interface PC de ScanLibre 1.2.0](docs/screenshots/desktop-1.2.0.png)

[Capture du Scanner épuré 1.2.3](docs/screenshots/scanner-1.2.3.png) — aperçu mobile sous le nom ScanLibre, avant le renommage 1.2.4.

[Capture de la navigation mobile 1.2.2](docs/screenshots/mobile-nav-1.2.2.png) — aperçu dans un cadre responsive de Chrome. L’ancienne capture PC 1.2.0 et [l’ancienne capture mobile](docs/screenshots/mobile-qa-1.2.0.png) datent de la qualification de l’interface 1.2.0 du 7 novembre 2026. Les contrôles responsive ne remplacent pas une qualification sur Safari et sur un téléphone physique.

## Lire une étiquette

### Avec la webcam

Cliquer sur **Activer la webcam** (**Activer la caméra** sur mobile) et accepter la demande d’accès du navigateur. Le choix de la caméra se trouve dans **Réglages → Caméra** ; le menu **Format** est dans **Réglages → Lecture**. Montrer le code entier avec une petite marge autour ; attendre une image nette avant de le rapprocher davantage. Sur une coque métallique, modifier légèrement l’angle pour éviter les reflets.

| Mode | Utilisation |
| --- | --- |
| **Tous les formats** | Détection automatique des formats pris en charge par le moteur. |
| **Data Matrix** | Étiquettes de matériel et autres codes de cette famille. |
| **QR code** | Codes de la famille QR. |
| **Codes-barres 1D** | Codes linéaires, par exemple Code 128, EAN ou UPC. |

Un Data Matrix utilise un format différent d’un QR code. Pour une étiquette de matériel non reconnue en mode QR, choisir **Data Matrix** ou **Tous les formats**.

**Manuel est le mode initial.** L’aperçu sert à viser ; aucun décodage ne tourne tant que **Scanner** n’a pas été déclenché. À chaque appui, le lecteur recherche dans le cadre central et enregistre **un seul code**, le plus proche du centre parmi les codes reconnus. La recherche s’arrête dès cette lecture ou à la fin du délai choisi dans **Réglages → Déclenchement** : **1,5 seconde**, **3 secondes** par défaut, ou **5 secondes**. Si aucun code n’est lu, ajuster la visée puis réessayer. Les appuis reçus pendant une recherche ne s’empilent pas.

Un nouvel appui peut relire le même article sans le sortir du cadre : son compteur augmente d’une lecture. Une petite coche confirme le code retenu, puis l’aperçu reste dégagé jusqu’au prochain appui, qui réaffiche le cadre. Son contenu apparaît sous le bouton. Le passage en **Auto** lance explicitement la lecture continue et mémorise ce choix. Dans ce mode, la zone choisie dans **Réglages → Lecture** s’applique ; un code restant devant la caméra ne compte pas à chaque image et ne répète pas la confirmation visuelle. Pour le relire automatiquement, le retirer quelques secondes puis le représenter. **Pause** suspend la lecture automatique sans couper la caméra ; **Reprendre** la relance. Le cadre du mode Auto revient lorsque la vue ne contient plus de code détecté. Le mode manuel utilise toujours son cadre central, quel que soit le réglage de zone du mode Auto.

Dans Scanner, le bouton caméra du haut reste toujours en place : caméra éteinte, il l’active, comme le gros bouton ; pendant l’ouverture, **Annuler** l’interrompt ; une fois la capture active, **Arrêter** la ferme. Pendant une recherche manuelle, **Échap** annule cette tentative et laisse l’aperçu actif ; hors recherche, il arrête la caméra. **Arrêter** libère toujours la webcam. Elle s’arrête également en ouvrant **Listes** ou lorsque l’onglet passe en arrière-plan ; au retour, cliquer de nouveau sur **Activer la webcam** (**Activer la caméra** sur mobile). Elle reste active dans **Réglages** pour observer les ajustements, mais une tentative manuelle en cours est annulée en quittant Scanner. L’application ne demande pas d’accès au microphone.

### Déclencher avec un bouton ou une touche

Dans **Réglages → Déclenchement**, choisir **Bouton à l’écran uniquement**, **Barre d’espace**, **Entrée** ou **Touche associée**. **Associer un bouton** attend une touche réellement reçue du clavier ou d’une télécommande ; **Tester le bouton** vérifie sa réception sans enregistrer de scan. Ces raccourcis fonctionnent dans Scanner, caméra active, en mode manuel, en dehors des champs de saisie et des autres commandes. Les combinaisons Ctrl/Alt/Commande/Maj, les touches de navigation réservées et les répétitions d’un appui maintenu ne déclenchent pas de lectures supplémentaires.

**Dans l’application Android**, le choix **Boutons de volume** est proposé et sélectionné au premier lancement : Volume + et Volume − déclenchent **Scanner** lorsque la caméra est active en mode manuel, et règlent le son le reste du temps. La touche Caméra de certains téléphones peut être associée avec **Associer un bouton**.

**Dans l’application iPhone**, ce choix n’est pas affiché : le bouton **Scanner** à l’écran est le seul déclencheur.

**Les boutons Volume du téléphone ne sont pas garantis dans une page HTML.** Le [code Chromium Android consulté](https://chromium.googlesource.com/chromium/src/+/27c7fe6e7a57093e09bcdb675cc6cfedac716110/content/public/android/java/src/org/chromium/content/browser/ContentUiEventHandler.java) écarte Volume et Camera avant leur transmission au contenu web. Apple propose la capture par boutons physiques avec son [API native `AVCaptureEventInteraction`](https://developer.apple.com/documentation/avkit/avcaptureeventinteraction), qui n’est pas une API JavaScript du lecteur. La [norme des touches clavier](https://www.w3.org/TR/uievents-key/) ne garantit pas leur disponibilité sur chaque appareil. ScanCam associe seulement les événements qu’il reçoit ; aucune simulation de volume ou interception du système n’est utilisée. Une télécommande envoyant Espace ou Entrée peut servir de déclencheur si le navigateur la reconnaît : effectuer le test d’association sur le téléphone concerné.

### Allumer la lampe

Le bouton **Lampe** dans Scanner agit sur l’éclairage de la caméra active. Plus large que ses voisins, il est jaune ambré quand la lampe peut s’allumer et jaune plein quand elle est allumée ; sur un petit téléphone, et sur un petit téléphone en paysage, il ne montre que son icône. Il est disponible uniquement lorsque le navigateur expose une commande utilisable, et son état reflète les valeurs confirmées par le matériel. Un refus ou une commande ignorée est signalé. Le bouton est désactivé pendant une lecture manuelle ou l’application d’un réglage ; attendre la fin de cette opération pour le basculer. Arrêter ou remplacer la caméra libère sa piste vidéo et son éclairage. La présence d’un flash sur le téléphone ne suffit pas à garantir que le navigateur permette de le piloter.

Quand l’image reste sombre plus d’une seconde, la lampe s’allume seule : c’est l’option **Lampe automatique** de **Réglages → Lecture**, activée par défaut. Elle s’éteint d’elle-même quand elle ne sert plus : à la **Pause** du mode Auto, ou après 15 secondes sans code lu ni appui sur **Scanner**. Elle se rallume à l’appui sur **Scanner**, à **Reprendre**, au code lu suivant, ou quand on vise autre chose (une fois tant que rien n’est lu) ; sinon la pastille en bas de l’aperçu propose **Allumer la lampe**. Allumée à la main, la lampe reste allumée. Éteinte à la main, elle reste éteinte jusqu’à l’arrêt de la caméra ; la pastille propose de la rallumer, et la rallumer ainsi relance la lampe automatique. Décocher **Lampe automatique** laisse la lampe dans son état du moment. Sans lampe pilotable, la pastille conseille d’approcher une lampe. L’intensité de la lampe n’est pas réglable : la caméra d’une page web, y compris dans l’application iPhone, ne permet que de l’allumer ou de l’éteindre.

### Zoomer pour viser

Écarter deux doigts sur l’aperçu de la caméra zoome, les rapprocher dézoome ; sur PC, le pincement du pavé tactile fait de même. ScanCam utilise le zoom de la caméra quand le navigateur l’expose : la lecture profite alors de tous les pixels du capteur, et le réglage **Zoom de la caméra** de **Réglages → Commandes** suit le geste. Sinon, ou si la caméra ignore la demande, l’image est agrandie à l’écran jusqu’à ×4 et seule la partie visible est analysée : un code hors de l’écran n’est pas lu, un petit code au centre reçoit plus de pixels d’analyse. Le cadre de visée suit la zone réellement analysée. Une pastille (**×2,0** par exemple) indique le zoom ; la toucher revient à ×1. Sur iPhone, ×1 est l’objectif principal, comme dans l’appareil photo : le pincement ne descend pas en dessous, et l’ultra grand-angle (×0,5) reste accessible par **Zoom de la caméra** dans **Réglages → Commandes**. Arrêter ou changer de caméra remet le zoom à ×1.

### Image floue ou sombre

ScanCam mesure deux fois par seconde la lumière et la netteté au centre de l’image, sur l’appareil. Une image sombre fait apparaître la pastille décrite dans [Allumer la lampe](#allumer-la-lampe). Si le centre reste flou environ deux secondes et demie, la pastille affiche **Image floue** : sur Android, avec un bouton **Mise au point** ; sur iPhone, ou si l’image reste floue juste après une mise au point, elle conseille de reculer un peu, car chaque objectif a une distance minimale de mise au point. Pour un petit code, mieux vaut reculer et zoomer en pinçant qu’approcher le téléphone. Une surface unie, sans détail, ne déclenche pas d’avis.

Sur Android, toucher l’aperçu fait la mise au point à cet endroit : un carré jaune le montre, puis la caméra revient à la mise au point continue au centre après 4 secondes. Safari sur iPhone ne laisse pas choisir le point de mise au point : l’iPhone la règle seul.

### Régler la caméra et améliorer la lecture

Dans **Réglages → Caméra**, la définition préférée est **Full HD**. Le menu propose aussi une sélection automatique, **HD** et **Ultra HD**, ainsi que 15 ou 30 images/s. Ce sont des préférences : la définition et la cadence réellement obtenues sont affichées sous l’aperçu de cette section. Changer ces menus pendant la lecture relance proprement la caméra.

Dans **Réglages → Commandes**, les commandes matérielles apparaissent après activation de la caméra : mise au point automatique ou manuelle, distance de mise au point, zoom, exposition, luminosité, contraste, netteté, balance des blancs et éclairage intégré selon le modèle. Seules les fonctions exposées au navigateur sont proposées. Les pages permettent de les consulter sans faire défiler l’application. Une commande manuelle dépendant d’un mode automatique reste désactivée tant que ce mode n’est pas passé en manuel. Un réglage refusé ou ignoré est signalé ; l’affichage reprend la valeur mesurée. **Réinitialiser** restaure les valeurs de départ de cette session caméra.

Les paramètres de détection se trouvent dans **Réglages → Lecture**. Le menu **Profil de lecture** propose :

| Profil | Comportement |
| --- | --- |
| **Rapide** | Une seule passe et un aperçu analysé jusqu’à 1 280 pixels sur le plus grand côté. |
| **Équilibré** | Jusqu’à 1 920 pixels ; récupération du contraste local des codes 2D pâles, en clair comme en sombre, puis correction globale selon le besoin et le budget de recherche. |
| **Précision** | Jusqu’à 2 560 pixels ; davantage de tentatives pour les petits codes ou codes inclinés, au prix d’une analyse plus lente. |

**Lecture renforcée** autorise les tentatives supplémentaires. La **zone centrale**, systématique en manuel et sélectionnable en Auto, concentre la recherche dans le cadre indiqué, sans agrandir artificiellement l’aperçu ; le code doit y tenir en entier avec ses marges. Les fichiers importés sont toujours analysés sur l’image entière, et tous les résultats reconnus sont conservés. Le profil Précision ne peut pas recréer des détails absents d’une image floue ou surexposée.

Après une lecture simple infructueuse, la récupération locale compare le code à son voisinage pour limiter l’influence d’une grande zone sombre ou d’un reflet ailleurs dans l’image. Elle fonctionne dans **Équilibré** et **Précision** lorsque la lecture renforcée est active. Le traitement conserve les pixels d’origine et limite ses images de travail à 4 mégapixels ; les contours reconnus sont replacés dans l’aperçu original.

La compatibilité Data Matrix ne concerne qu’un terminateur ASCII redondant juste avant le remplissage final. Elle exige une nouvelle extraction des modules, une validation Reed–Solomon indépendante, des octets de remplissage conformes et un texte exactement identique aux octets décodés. Les autres erreurs de format et les codes dont la correction d’erreurs échoue restent refusés.

Dans **Réglages → Caméra**, **Dernière analyse** indique la définition analysée et la durée de la dernière analyse, y compris après un import d’image. La cadence de capture caméra et la cadence de décodage sont distinctes : ScanCam attend la fin d’une analyse avant de commencer la suivante.

### Volume du bip et affichage

Dans **Réglages → Son**, le **Volume du bip** varie de 0 à 100 %, avec un bouton **Tester le son**. Le niveau réellement audible dépend aussi du volume du navigateur, du système et des haut-parleurs. À 0 %, aucun bip n’est joué. Pendant que la caméra est active, une note très grave et très faible, inaudible, garde la sortie audio du téléphone allumée : sans elle, un iPhone coupait le premier bip, puis le premier bip après un silence. Le bouton de test fonctionne même si les bips automatiques sont désactivés, afin de préparer le niveau avant de les activer.

Le thème sombre/clair se change avec le bouton de thème. La taille d’interface (100 à 200 %), la densité **Confortable/Compacte** et les animations se règlent dans **Réglages → Interface**. Les animations proposent **Suivre l’appareil** (préférence système), **Expressives** et **Réduites**. Ces choix, le volume et les préférences de lecture sont mémorisés dans ce navigateur. La densité compacte resserre la présentation sur PC ; la navigation mobile conserve des commandes adaptées au toucher.

### Avec une image

Utiliser **Ouvrir une image** (**Image** sur mobile), déposer les fichiers dans la fenêtre ou coller une capture avec **Ctrl+V**. Les formats conseillés sont PNG, JPEG, WebP et BMP, selon les capacités du navigateur. L’import analyse toujours l’image entière et conserve tous les codes reconnus, indépendamment du mode Manuel ou Auto de la caméra.

| Limite | Valeur |
| --- | --- |
| Fichiers sélectionnés en une fois | 50 images |
| Taille d’un fichier | 30 Mo maximum |
| Définition d’une image | 60 mégapixels maximum |
| Dimension utilisée pour le décodage | Réduction proportionnelle à 4 096 pixels sur le plus grand côté si nécessaire |

Les images sont lues l’une après l’autre. Pendant l’import, **Annuler**, en haut de Scanner, permet d’interrompre le traitement. Le candidat prépare les ajouts du lot puis vérifie validité, capacité et quota avant application, sans tronquer silencieusement les résultats pour les faire entrer. Un import lancé depuis un autre écran ouvre Scanner ; le dernier code enregistré s’affiche sous le bouton. Les limites ci-dessus concernent le décodage des codes ; l’OCR natif possède des bornes distinctes, indiquées dans [NATIVE.md](docs/commercial/NATIVE.md).

## Copier les informations

La copie sert surtout sur PC, pour coller un code dans un autre logiciel sans passer par un CSV. Elle n’encombre plus le scan : le bouton **Copier** est seulement dans les détails d’un code. Le menu **Contenu à copier**, dans **Réglages → Copie et listes**, s’applique à ce bouton et à la copie automatique :

- **Contenu complet** : texte exact renvoyé par le code.
- **Numéro de série (si identifié)** : champ explicitement nommé ou extrait d’une structure reconnue.
- **Référence produit (si identifiée)** : champ explicitement nommé ou extrait d’une structure reconnue.

Si le champ demandé n’est pas identifié, la copie reprend le contenu complet. Les boutons **Copier** des cartes permettent aussi de copier directement chaque champ. Une simple suite de chiffres n’est pas automatiquement interprétée comme un numéro de série.

Les champs nommés sont reconnus dans les étiquettes texte (`S/N: ABC-123; P/N: PART-42`, `serial_number=ABC-123`, `Numéro de série: ABC-123`) et dans un objet JSON contenant des chaînes `serial`/`product`, entre autres alias. Des champs contradictoires ne sont pas extraits. Le contenu brut est toujours conservé.

Exemple entièrement fictif d’une autre structure reconnue :

```text
AB01234567,ZZ123AA#ABF
```

Le lecteur reconnaît ici un numéro de série de 10 caractères alphanumériques majuscules et une référence de 7 caractères suivie de `#` et de 3 caractères. Cette extraction vérifie la structure du texte ; elle n’interroge pas le fabricant et ne valide pas une garantie. Un code comportant d’autres données reste disponible dans son intégralité.

Activer **Copie automatique** pour mettre les nouveaux résultats dans le presse-papiers, puis utiliser **Ctrl+V** dans Excel, GLPI ou un autre logiciel. Cette version ne comporte pas d’injection clavier globale dans une autre fenêtre. Les autorisations du navigateur peuvent limiter la copie automatique ; la copie manuelle reste proposée en cas de refus.

Un lien HTTP ou HTTPS peut être ouvert avec **Ouvrir le lien**. La lecture seule n’ouvre aucune page automatiquement.

## Listes, inventaire et fichiers

Chaque lecture est rangée dans la **liste active**, nommée dans la carte du dernier code lu. Sur mobile, l’onglet **Listes** la change (**Utiliser pour les lectures** dans le menu **⋯** d’une liste, ou **Nouvelle liste**, aussitôt active). Sur PC, la colonne de droite la montre ; **Changer** permet d’en choisir une autre, d’en renommer une avec le crayon ou d’en créer une. Au premier lancement, la liste s’appelle « Liste 1 » ; l’historique d’une version 1.5 ou antérieure y est repris avec ses dates et ses compteurs.

Les capacités ordinaires sont **2 000 codes distincts par liste** et **100 listes** ; la découverte Store limite les nouveaux ajouts à **1 liste / 30 codes distincts simultanés**. Une restauration au-delà des plafonds est conservée sans troncature. Relire un code déjà présent dans la même liste n’ajoute pas de ligne : son compteur de lectures augmente et ses dates changent. Les corrections, notes et contexte existants sont préservés. Le compteur ne représente pas une quantité de matériel. Aucune lecture n’est effacée pour faire de la place.

La fiche ajoute état, emplacement, type de matériel et note, avec série/référence modifiables et conservation distincte des valeurs extraites et des corrections. Le contexte de liste prépare uniquement les prochaines entrées. **Fichiers** permet de choisir CSV, XLSX, sauvegarde JSON et restauration prévisualisée. Les nouveaux parcours sont décrits dans [l’aide](docs/commercial/HELP-FAQ.md) ; le [contrat des données](docs/commercial/DATA-FILES.md) précise les limites et la reprise des anciens CSV.

L’écran **Listes** montre une carte par liste : nombre de codes et de lectures, date de la dernière lecture. Le menu **⋯** d’une carte propose **Ouvrir**, **Utiliser pour les lectures**, **Renommer**, **Exporter en CSV**, **Vider la liste** et **Supprimer la liste**. Vider et supprimer demandent confirmation ; la dernière liste ne peut pas être supprimée. **Nouvelle liste** crée une liste vide et l’active si l’édition le permet. **Importer** prépare un CSV de ScanCam et contrôle les lignes et limites avant application ; le remplacement de la liste de découverte initialement vide active la liste importée. **Tout exporter** réunit les listes dans un seul fichier.

Une liste s’affiche en tableau compact : une ligne par code, avec sa case à cocher, son contenu, son format et la date de sa dernière lecture, sans bouton dans la ligne ; les actions sont dans la barre du haut. Sur téléphone, chaque code tient sur deux lignes de texte. **Date et heure** désigne la **dernière lecture** du code, et non sa première apparition ; un compteur ×2, ×3… signale les relectures. L’heure locale est affichée à la seconde sur téléphone et à la milliseconde sur PC. Le fuseau du navigateur figure dans l’en-tête du tableau ; l’horodatage ISO est également disponible dans l’infobulle. Les lignes se répartissent sur des pages dont le nombre de lignes s’adapte à la hauteur disponible ; une suppression ou une recherche ramène au besoin sur une page existante.

Cocher les lignes à traiter. Dès qu’une case est cochée, toucher une ligne la coche ou la décoche au lieu d’ouvrir ses détails. **Tout sélectionner** sélectionne l’ensemble de la liste. Lorsqu’une recherche est active, **Sélectionner les résultats** sélectionne **toutes les lignes correspondant au filtre, sur toutes les pages**. La sélection reste active en changeant de page ou de recherche. Le nombre de scans cochés sur d’autres pages ou masqués par le filtre est indiqué par **non affichés**. La croix **Tout désélectionner** retire toute la sélection, y compris ces lignes.

**Vers une liste** déplace les scans cochés dans une autre liste, ou les y copie si **Garder aussi dans la liste actuelle** est activé. Un code déjà présent dans la cible ne cumule ses lectures que si ses métadonnées concordent ; des corrections, notes ou contextes différents provoquent un conflit explicite et restent préservés. **Supprimer** demande confirmation du nombre de scans concernés, y compris ceux hors de la page courante. **Annuler** ou **Échap** conserve les données. Pour un seul code, **Retirer de la liste** demande aussi confirmation.

Lorsqu’au moins une ligne est cochée, le bouton devient **Exporter la sélection** et exporte seulement les scans cochés, y compris ceux sur d’autres pages ou masqués par le filtre. Sans sélection, **Exporter CSV** exporte tous les résultats du filtre actif, sur toutes les pages ; sans filtre, il exporte la liste entière. Pour choisir explicitement la liste complète malgré un filtre, revenir à l’écran des listes puis ouvrir **Fichiers → Périmètre → Liste entière**. Dans l’application Android, le bouton s’appelle **Enregistrer CSV** (ou **Enregistrer la sélection**) et ouvre « Enregistrer sous » ; **Partager**, à côté, envoie le même fichier par mail, Drive ou Bluetooth. Le fichier (`ScanCam-<liste>-AAAA-MM-JJ.csv`) utilise UTF-8 avec BOM, le séparateur `;` et les colonnes suivantes :

| Colonne | Contenu |
| --- | --- |
| Liste | Nom de la liste. |
| Date | Date et heure de la dernière lecture au format ISO, en UTC, avec millisecondes. |
| Format | Famille de code reconnue. |
| Contenu | Texte décodé. |
| Numéro de série | Champ lorsqu’il est identifié. |
| Référence produit | Champ lorsqu’il est identifié. |
| Lectures | Nombre de lectures du code dans la liste. |

Ces colonnes de base sont complétées en 1.8.0 par les identifiants, dates, méthode de capture, champs d’inventaire, texte OCR et valeurs extraites. La dernière colonne **Encodage ScanCam**, valeur `scancam-csv-v2`, identifie la protection réversible des cellules commençant par une formule ou une apostrophe. La garder pour une réimportation fidèle ; les anciens CSV avaient une convention d’apostrophe ambiguë. Le texte affiché et copié reste inchangé. Pour ouvrir directement les identifiants dans un tableur, préférer **XLSX** ; le CSV demande de choisir des colonnes texte à l’import. Une sauvegarde complète utilise **JSON**.

L’import accepte un fichier de 5 Mo au plus, séparé par `;`, `,` ou une tabulation, avec au moins une colonne **Contenu**. Les colonnes **Liste**, **Format**, **Date** et **Lectures** sont reprises lorsqu’elles existent ; sans colonne **Liste**, le nom du fichier sert de nom de liste. Une date doit être au format ISO, comme dans les exports de ScanCam : une date de tableur (« 03/12/2026 ») est remplacée par l’heure de l’import. Un nom de liste déjà pris reçoit un numéro, par exemple « Inventaire (2) ».

Le **journal des lectures** garde normalement les **1 000 dernières**, toutes listes confondues. Un journal restauré plus volumineux est préservé, y compris après une nouvelle lecture, jusqu’à suppression explicite. Il se consulte, se recherche, s’exporte et s’efface après confirmation. Supprimer un code d’une liste ne l’efface pas du journal ; **Annuler** retire la lecture des deux lorsque cette annulation reste compatible avec les corrections intervenues depuis.

Dans les hôtes natifs, listes et journal sont mémorisés par défaut. Dans un navigateur, ils restent initialement en mémoire : **Mémoriser sur cet appareil** active la persistance. Désactiver cette option supprime la copie active et les anciens historiques, tout en gardant la session ouverte ; **les copies de récupération sont conservées**. Une erreur de stockage ne signifie pas une base vide : les mutations sont refusées et une récupération est proposée. Les images de traitement ne sont pas conservées. Exporter un JSON avant tout changement de profil, d’édition ou d’appareil.

## Fonctionnement local

Le fichier embarque son JavaScript, ses styles et le moteur WebAssembly. Il n’utilise ni CDN ni API distante pour lire les codes. La politique `connect-src 'none'` interdit les connexions du **document web** ; elle ne bloque pas les communications des SDK natifs, magasins ou moteurs web. L’ouverture volontaire d’un lien reconnu lance séparément la navigation demandée. Voir la [confidentialité FR/EN](docs/commercial/PRIVACY.md).

Le fichier téléchargé ne démarre aucun serveur et n’ouvre aucun port local. Une connexion est nécessaire pour télécharger le pack ou installer les dépendances de développement, puis la lecture fonctionne localement. Les versions hébergées utilisent le même lecteur embarqué après le chargement de leur page.

## Résoudre un problème

| Symptôme | Vérification utile |
| --- | --- |
| L’image caméra s’affiche mais rien n’est lu | **Manuel** est le mode initial : viser le code entier dans le cadre puis appuyer sur **Scanner**. Choisir **Auto** pour déclencher la lecture continue. |
| Aucun code reconnu | Dans **Réglages → Lecture**, choisir **Tous les formats** ou **Data Matrix**, montrer tout le code, vérifier la netteté et les reflets. Essayer aussi une photo nette pour distinguer un problème d’image d’un problème de caméra. |
| Image floue ou sombre | Suivre la pastille en bas de l’aperçu : **Allumer la lampe**, **Mise au point** sur Android, ou reculer un peu. Pour un petit code, reculer et zoomer en pinçant plutôt qu’approcher le téléphone. |
| Data Matrix très pâle | Dans **Réglages → Lecture**, utiliser **Équilibré** ou **Précision** avec **Lecture renforcée** activée. La correction locale est automatique ; conserver le code entier et ses marges, puis ajuster l’angle si un reflet masque des modules. |
| Demande caméra refusée | Vérifier l’autorisation caméra du site ou du fichier dans le navigateur et les autorisations du navigateur dans les réglages de l’appareil. Une règle d’entreprise peut empêcher cet accès. |
| Webcam occupée | Fermer Caméra Windows, Teams ou l’application qui utilise déjà la webcam, puis réessayer. |
| Caméra arrêtée après une navigation | Revenir dans Scanner et cliquer sur **Activer la webcam** (**Caméra** sur mobile). L’arrêt est prévu en arrière-plan et dans Listes. |
| La lampe s’éteint seule | C’est la **Lampe automatique** : faute de lecture pendant 15 secondes ou à la **Pause**, elle s’éteint, puis se rallume à l’appui sur **Scanner** ou à **Reprendre**. Pour la garder allumée, l’allumer à la main ou décocher l’option. |
| Lampe indisponible ou sans effet | Vérifier la caméra sélectionnée. Le navigateur doit exposer et appliquer cette commande ; le bouton signale une commande absente, refusée ou ignorée. |
| Bouton du téléphone non reçu | Utiliser **Associer un bouton**, puis **Tester le bouton** dans **Réglages → Déclenchement**. Les boutons Volume restent souvent réservés au système ; utiliser le bouton **Scanner** ou une touche de clavier reconnue. |
| Copie refusée | Utiliser la copie manuelle proposée et **Ctrl+C**, puis **Ctrl+V** dans le logiciel de destination. |
| Listes perdues à la fermeture | Dans un navigateur, vérifier **Mémoriser les listes** (**Réglages → Copie et listes**). Si le stockage du navigateur n’est pas disponible, exporter les listes en CSV avant de fermer la fenêtre. |
| Une liste refuse les nouveaux codes | Vérifier le message : quota de découverte 1 liste/30 codes, capacité ordinaire de 2 000 par liste ou échec de stockage. Copie, export et restauration restent accessibles. |
| Moteur indisponible ou aperçu intégré | Ouvrir le lien hébergé directement dans le navigateur ou le fichier HTML complet téléchargé, puis recharger. |
| Android : les boutons Volume règlent le son | Ils ne déclenchent la lecture que dans **Scanner**, caméra active, en mode **Manuel**, avec **Boutons de volume** ou un bouton associé dans **Réglages → Déclenchement**. |
| Android : « application non installée » lors d’une mise à jour | Vérifier le type de paquet, sa signature, l’identité et la version Android requise. Les APK de production candidats sont non signés : désinstaller ne les rend pas installables. Conserver l’application existante jusqu’à sauvegarde et vérification effective du transfert ; suivre [le plan de signature](docs/commercial/SIGNING-REMEDIATION.md). |
| Le site de test privé demande une connexion | Utiliser le compte ChatGPT associé au projet, ou ouvrir le site principal [scan.estrasse.fr](https://scan.estrasse.fr). Le fichier HTML téléchargé fonctionne sans compte. |

**Qualification :** le candidat est suivi dans [`docs/commercial/VALIDATION.md`](docs/commercial/VALIDATION.md) et [STORE-READINESS.md](docs/commercial/STORE-READINESS.md). [`docs/VALIDATION.md`](docs/VALIDATION.md) conserve les contrôles historiques. Une simulation d’interface ne qualifie ni caméra/OCR physique, ni achat natif.

## Développer et reconstruire

Prérequis : **Node.js 24 ou supérieur** et npm.

```sh
npm ci
npm test
npm run build
```

Pour régénérer les deux exemples de base et produire les archives PROD/DEV (Python 3 est nécessaire uniquement pour l’empaquetage) :

```sh
node scripts/generate-examples.mjs
python scripts/package.py
```

Les archives et leurs sommes SHA-256 se trouvent dans `artifacts/`.

Le build produit `dist/ScanCam.html` et incorpore le moteur ainsi que les notices de licence. Modifier les fichiers de `src/`, puis reconstruire ; le fichier généré n’est pas la source à éditer.

La CI `.github/workflows/commercial-validation.yml` de la branche candidate prépare les contrôles web, Android, iOS et Windows puis des artefacts, **sans release ni soumission**. Sa présence ne prouve pas sa réussite : voir les résultats consignés. Les anciens workflows Android/iOS de publication ont leurs propres filtres de branches et ne décrivent pas la qualification du candidat.

Android demande JDK/SDK ; les commandes candidates évitent la clé de production exposée. iOS demande Xcode sur macOS. Windows utilise .NET 10 et WebView2 ; `./windows/build.ps1` et `./windows/build.ps1 -Store` produisent les variantes portables. Détails : [Android](docs/ANDROID.md), [iOS](docs/IOS.md), [Windows](docs/commercial/WINDOWS.md).

Pour reproduire les scénarios caméra dans un navigateur après le build :

```sh
node tests/browser-camera-harness.mjs
```

Ouvrir ensuite **`dist/camera-check.html` dans l’aperçu local** du projet. Cette page de développement utilise une caméra synthétique dessinée dans un canvas, des codes fictifs et des capacités de lampe simulées, y compris les commandes refusées ou ignorées. Elle permet d’exercer la visée, les déclenchements, les annulations et les changements d’écran ; elle ne qualifie ni une lampe physique, ni Safari, ni les boutons d’un téléphone réel. Le générateur ne modifie pas le lecteur source, `dist/ScanCam.html` ou le pack PROD.

| Élément | Rôle |
| --- | --- |
| `src/index.html`, `src/styles.css` | Interface française, thèmes sombre et clair. |
| `src/app.js` | Webcam, images, carte de résultat, presse-papiers, listes, journal et fenêtres. |
| `src/lists.js` | Listes et journal : modèle de données, relectures, annulation, limites, déplacement entre listes, reprise de l’historique 1.5, lecture des CSV importés. |
| `src/history.js` | Identité des entrées, sélection à travers les pages et filtres, pagination et séparation des lignes à conserver ou supprimer dans une liste. |
| `src/ui.js` | Navigation dans les écrans fixes (adresses `#scanner`, `#listes`, `#reglages`), catégories de réglages, vues du résultat, notifications et préférences d’animation/densité. |
| `src/manual-scan.js` | Recherche manuelle bornée, choix d’un seul code près du centre, annulations et rejet des résultats tardifs. |
| `src/scan-shortcuts.js` | Validation des touches enregistrées, association et correspondance des événements clavier reçus. |
| `src/decoder.js`, `src/detection.js`, `src/scan-region.js` | Moteur local, profils de lecture, contraste et zone centrale. |
| `src/decoder-client.js`, `src/decode-service.js`, `src/decode-worker.js` | Décodage dans un Web Worker démarré depuis le fichier lui-même, images transférées sans copie, repli dans la page si aucun worker ne démarre. |
| `src/datamatrix-compat.js` | Vérification ECC200 et compatibilité strictement limitée au terminateur Data Matrix redondant. |
| `src/camera.js` | Capacités caméra, application et vérification des réglages. |
| `src/sound.js` | Volume, bips distincts (nouveau code, code déjà lu, aucun code) et note inaudible qui garde la sortie audio éveillée. |
| `src/core.js` | Extraction de champs nommés, validation des liens, export et lecture des CSV. |
| `src/platform.js` | Pont natif v2 pour Android, iOS et Windows : capacités, fichiers binaires, OCR et droits, avec compatibilité des anciens hôtes gratuits. |
| `src/storage.js`, `src/files.js` | Persistance, migration/récupération, CSV/XLSX et sauvegarde JSON. |
| `src/commercial.js`, `src/i18n.js` | Règles d’ajout de l’édition Store et traduction des parcours essentiels. |
| `android/` | Application Android : coque Kotlin et WebView qui embarque `dist/ScanCam.html`. Voir [`docs/ANDROID.md`](docs/ANDROID.md). |
| `ios/` | Application iOS : coque Swift et WKWebView qui embarque `dist/ScanCam.html`, projet XcodeGen. Voir [`docs/IOS.md`](docs/IOS.md). |
| `windows/` | Hôte WPF/WebView2 et préparation des ZIPs/MSIX. Voir [WINDOWS.md](docs/commercial/WINDOWS.md). |
| `docs/commercial/` | Dossier produit, preuves, fiches FR/EN, confidentialité, aide et notes de revue. |
| `scripts/build.mjs` | Construction du fichier HTML autonome. |
| `.github/workflows/android.yml` | Compilation, tests et signature des APK, publication dans les Releases. |
| `.github/workflows/ios.yml` | Compilation et tests de l’app iOS (simulateur d’iPhone), IPA publiée dans les Releases. |
| `.github/workflows/commercial-validation.yml` | CI candidate web/Android/iOS/Windows, artefacts seulement, aucune publication. |
| `tests/` | Tests du moteur et des traitements des données. |
| `tests/browser-camera-harness.mjs` | Générateur d’une page de contrôle avec caméra et lampe simulées pour les essais dans le navigateur. |

Versions verrouillées dans `package-lock.json` : **zxing-wasm 3.1.6**, **@zxing/library 0.23.0** et **esbuild 0.28.2**. Le moteur principal repose sur ZXing-C++. Des modules de la bibliothèque JavaScript sont embarqués pour la vérification ECC200 et la compatibilité ciblée ; ils ne nécessitent aucun chargement réseau lors d’une lecture.

## Licence et références

Le code de ScanCam est distribué sous [licence MIT](LICENSE). Les bibliothèques embarquées conservent leurs licences respectives, notamment MIT et Apache-2.0. Voir [`THIRD_PARTY_NOTICES.txt`](THIRD_PARTY_NOTICES.txt).

- [ZXing WebAssembly : documentation du projet](https://github.com/Sec-ant/zxing-wasm)
- [ZXing JavaScript : source et documentation](https://github.com/zxing-js/library)
- [MDN : accès à la caméra avec `getUserMedia`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- [MDN : capacités réellement proposées par la caméra](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities)
- [MDN : application des contraintes caméra](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/applyConstraints)

MDN décrit les fichiers `file:///` parmi les contextes pouvant accéder à `getUserMedia`. La permission du navigateur et les politiques du poste continuent de s’appliquer.
