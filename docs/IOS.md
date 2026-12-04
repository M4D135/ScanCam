# ScanCam pour iPhone et iPad

**Version 1.8.0 candidate, non publiée.** L’app embarque le même `dist/ScanCam.html` que le web et Android, avec inventaire, CSV/XLSX et sauvegarde JSON. Le candidat ajoute Vision, fichiers natifs et StoreKit 2. La CI a réussi 10 tests, dont la reconnaissance d’une étiquette fictive par le vrai moteur Vision, ainsi qu’un build appareil non signé. Les versions Xcode/SDK et le candidat le plus récent sont identifiés dans les preuves ; une version de simulateur ne prouve pas la conformité du SDK de compilation. Aucun essai physique, achat sandbox validé ou distribution signée du candidat n’est revendiqué. Voir [état des magasins](commercial/STORE-READINESS.md), [preuves](commercial/VALIDATION.md) et [services natifs](commercial/NATIVE.md).

La cible est iOS 15 ou supérieur, avec **iPhone et iPad** activés. La nouvelle édition Store propose **1 liste et 30 codes distincts stockés simultanément**, puis un achat permanent, cible France **2,99 € à configurer**. Consultation, copie, exports et restauration restent accessibles ; les anciennes installations gratuites reconnues gardent leurs fonctions. Aucun abonnement, publicité ou compte ScanCam. Capacités ordinaires : 100 listes, 2 000 codes par liste, journal de 1 000 lectures ; les restaurations plus volumineuses sont préservées.

| Fonction | Dans Safari | Dans l’app |
| --- | --- | --- |
| Retour de lecture sans regarder l’écran | Bip seulement : Safari n’a pas accès au vibreur, et le mode silencieux coupe le son | Taptic Engine : un coup ferme pour un nouveau code, deux coups pour un code déjà dans la liste, la vibration d’erreur quand rien n’est lu ; bips joués même en mode silencieux, mêlés à la musique en cours |
| Caméra | Autorisation demandée par Safari | Demandée une fois par iOS, puis plus de question à chaque ouverture |
| Export CSV / XLSX / JSON | Téléchargement | **Enregistrer** : Fichiers, à l’emplacement choisi ; **Partager** : actions iOS. Un fournisseur choisi peut être un service cloud. |
| Écran | Peut se mettre en veille | Reste allumé tant que la caméra est active |
| Listes et journal | En mémoire par défaut, avec un bouton **Mémoriser sur cet appareil** | Mémorisés par défaut |
| OCR | Indisponible dans le fichier web | Vision local, proposition à confirmer sans correction automatique O/0 ou I/1 ; à qualifier sur appareil |
| Réseau | Chargement du site, puis lecture locale | HTML et reconnaissance embarqués ; achats/restauration via les services Apple. Les services système restent indépendants. Voir [confidentialité](commercial/PRIVACY.md). |

Les boutons Volume ne déclenchent pas la lecture : iOS ne les transmet qu’aux apps qui pilotent elles-mêmes la caméra (`AVCaptureEventInteraction`, iOS 17.2 ou plus), pas à une page dans une WKWebView. Le gros bouton **Scanner**, en bas de l’écran, est le déclencheur ; **Réglages → Déclenchement** n’affiche donc pas de choix de bouton ou de touche.

## Installer pour qualification

Les [Releases du projet](https://github.com/M4D135/ScanCam/releases) peuvent contenir des archives de versions précédentes. La CI commerciale prépare seulement un projet Xcode et une IPA **non signée** après build réussi, sans publication TestFlight ou App Store. Une IPA non signée ne s’installe pas directement et ne constitue pas un build TestFlight.

Sur un Mac avec Xcode, générer le projet comme indiqué ci-dessous, puis choisir l’équipe autorisée dans **Signing & Capabilities**, brancher l’appareil de recette et lancer avec **Produit → Exécuter**. Suivre les demandes de confiance et de mode développeur de l’appareil. Les profils et restrictions dépendent du compte et du circuit de signature utilisé.

Conserver l’identité de production `fr.estrasse.scancam` pour une mise à jour compatible. Une identité personnelle de développement crée une autre application ; elle ne reprend pas automatiquement les données ni les droits de la production. Sauvegarder avant migration. Aucun compte ou certificat Apple n’a été créé pour ce candidat.

### TestFlight

Il faut un build signé avec l’équipe autorisée, envoyé puis traité dans App Store Connect, ainsi que l’association correcte de l’application et du produit non consommable. Ce circuit n’est pas configuré dans la CI candidate. Selon la [documentation Apple](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/), un build TestFlight peut être testé pendant **90 jours** ; l’ancienne affirmation d’une validité TestFlight d’un an était incorrecte. Les achats doivent être vérifiés dans la sandbox Apple avant toute revendication de fonctionnement.

## Fonctionnement

```text
ios/ ── AppDelegate ── ScannerViewController ── WKWebView ── https://app.scancam.invalid/
                                │                     (Web/index.html = dist/ScanCam.html)
                                └── HostProtocol ⇄ ScanCamHost (src/platform.js)
```

- La page est chargée depuis le fichier embarqué avec une **base https privée** (`app.scancam.invalid`) : WebKit la traite comme un contexte sécurisé (caméra, presse-papiers) avec son propre stockage. Rien n’est jamais téléchargé depuis cette adresse. Elle est fixe : la changer ferait perdre les listes enregistrées.
- Un script injecté avant la page crée l’objet `ScanCamHost`, avec la même interface que dans l’app Android, et `platform: 'ios'`. `src/platform.js` le détecte ; hors de l’app, il n’existe pas et le lecteur garde son comportement web.
- Les échanges JSON sont validés par `HostProtocol.swift` : seuls les messages du cadre principal et de l’origine de l’app sont lus. Le pont v2 ajoute capacités, requêtes identifiées/annulables, OCR, fichiers CSV/JSON/XLSX et droits. Les noms, types et tailles sont contrôlés ; les anciens appels gratuits restent compatibles.
- La page indique si la caméra tourne (écran gardé allumé) et ses couleurs (barre d’état claire ou sombre). En arrière-plan, l’app prévient la page, qui libère la caméra.
- Un lien d’un code lu s’ouvre dans Safari ; rien d’autre ne remplace le lecteur.

| Fichier | Rôle |
| --- | --- |
| `ios/project.yml` | Projet Xcode, généré par XcodeGen (`xcodegen generate`) ; une CI réussie prépare le projet comme artefact |
| `ios/LISEZ-MOI.txt` | Installation depuis Xcode, jointe au zip |
| `ios/ScanCam/ScannerViewController.swift` | WKWebView, caméra, Fichiers et partage du CSV, liens, écran allumé, barre d’état, relance si le moteur web s’arrête |
| `ios/ScanCam/HostProtocol.swift` | Pont : script injecté, lecture et contrôle des messages, couleurs, noms de fichiers, liens |
| `ios/ScanCam/NativeServices.swift` | Vision, fichiers binaires, délais et annulations du pont v2 |
| `ios/ScanCam/NativePurchases.swift` | StoreKit 2, transactions vérifiées, droit hérité et restauration explicite |
| `ios/ScanCam/Haptics.swift` | Les trois retours du Taptic Engine |
| `ios/ScanCam/AppDelegate.swift` | Démarrage, session audio (bips en mode silencieux, mêlés à la musique) |
| `ios/ScanCamTests/` | Tests du pont |

## Compiler

La compilation demande un Mac avec Xcode. `.github/workflows/commercial-validation.yml` prévoit tests Swift en simulateur, build iPhone non signé et artefacts, sans release. Une exécution réussie doit être constatée ; la présence du workflow ne prouve pas le résultat. Les anciens workflows de préversion ont d’autres filtres de branches et ne constituent pas une preuve du candidat.

Sur un Mac :

```bash
npm ci
npm run build
mkdir -p ios/ScanCam/Web
cp dist/ScanCam.html ios/ScanCam/Web/index.html
cd ios
xcodegen generate
open ScanCam.xcodeproj
```

La configuration native vaut `SCANCAM_STORE_EDITION=NO` par défaut. La recette Store utilise `SCANCAM_STORE_EDITION=YES` et le produit non consommable configuré ; l’application web ne peut pas modifier l’édition. Les commandes de test et les identifiants à associer sont détaillés dans [NATIVE.md](commercial/NATIVE.md). Une compilation non signée peut vérifier le code ; elle ne qualifie ni installation physique ni achat.

## Limites connues

| Point | Comportement |
| --- | --- |
| Boutons Volume | Ne déclenchent pas la lecture : iOS ne les transmet qu’à une app qui pilote elle-même la caméra, ce que ne fait pas la page |
| IPA et projet candidats | Non signés ; nécessitent un circuit de signature autorisé. Aucune soumission TestFlight n’est effectuée. |
| Simulateur | Sans caméra : la CI vérifie le démarrage, le pont et le moteur, pas une lecture réelle |
| Partage vers ScanCam depuis Photos | Absent : ouvrir l’image avec le bouton Image de l’app |
| iPad | Cible activée ; qualification physique, mise en page et captures de soumission encore requises |
| OCR et achats | Développés ; résultats matériels et sandbox à consigner séparément des simulations du cœur web |

Sources officielles consultées le 4 décembre 2026 : [Vision](https://developer.apple.com/documentation/vision/vnrecognizetextrequest), [StoreKit — droits](https://developer.apple.com/documentation/storekit/transaction/currententitlements), [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/), [captures iPhone/iPad](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/).
