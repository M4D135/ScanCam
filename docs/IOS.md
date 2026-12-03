# ScanCam pour iPhone

L’app iOS reprend **le même lecteur** que la version web et l’app Android : le fichier `dist/ScanCam.html` est embarqué tel quel. Les listes, le journal, le CSV, les profils de lecture et les réglages sont identiques. L’app ajoute ce que Safari ne donne pas à une page web.

| Fonction | Dans Safari | Dans l’app |
| --- | --- | --- |
| Retour de lecture sans regarder l’écran | Bip seulement : Safari n’a pas accès au vibreur, et le mode silencieux coupe le son | Taptic Engine : un coup ferme pour un nouveau code, deux coups pour un code déjà dans la liste, la vibration d’erreur quand rien n’est lu ; bips joués même en mode silencieux, mêlés à la musique en cours |
| Caméra | Autorisation demandée par Safari | Demandée une fois par iOS, puis plus de question à chaque ouverture |
| Export CSV | Téléchargement | **Enregistrer** : app Fichiers (iPhone, iCloud Drive…) ; **Partager** : Mail, AirDrop, Messages… |
| Écran | Peut se mettre en veille | Reste allumé tant que la caméra est active |
| Listes et journal | En mémoire par défaut, avec un bouton **Mémoriser sur cet appareil** | Mémorisés par défaut |
| Réseau | Page chargée depuis le site | Rien n’est chargé ni envoyé : la page est dans l’app |

Les boutons Volume ne déclenchent pas la lecture : iOS ne les transmet qu’aux apps qui pilotent elles-mêmes la caméra (`AVCaptureEventInteraction`, iOS 17.2 ou plus), pas à une page dans une WKWebView. Le gros bouton **Scanner**, en bas de l’écran, est le déclencheur ; **Réglages → Déclenchement** n’affiche donc pas de choix de bouton ou de touche.

## Installer sur un iPhone

Apple n’autorise une app sur un iPhone qu’une fois signée par un compte Apple. Chaque compilation publie dans la préversion **ios-preview** des [Releases du projet](https://github.com/M4D135/ScanCam/releases) :

- **`ScanCam-x.y.z-ios-xcode.zip`** : le projet Xcode prêt à ouvrir, lecteur compris ;
- **`ScanCam-x.y.z-ios.ipa`** : la même app compilée, non signée.

### Avec un Mac et Xcode (identifiant Apple gratuit)

1. Dézipper `ScanCam-x.y.z-ios-xcode.zip` et ouvrir `ScanCam.xcodeproj` (Xcode 15 ou plus).
2. Cible **ScanCam → Signing & Capabilities** : garder **Automatically manage signing**, choisir son identifiant Apple dans **Team** (**Add an Account…** s’il manque). Si Xcode refuse `fr.estrasse.scancam`, le remplacer par exemple par `fr.estrasse.scancam.frere`.
3. Brancher l’iPhone, le déverrouiller, accepter **Faire confiance**, le choisir comme destination en haut de la fenêtre, puis **Produit → Exécuter** (⌘R).
4. Sur l’iPhone (iOS 16 ou plus), si Xcode le demande : **Réglages → Confidentialité et sécurité → Mode développeur**, l’activer, redémarrer.
5. Si iOS bloque le premier lancement : **Réglages → Général → VPN et gestion de l’appareil**, faire confiance à son identifiant Apple.

Avec un identifiant gratuit, l’app fonctionne **7 jours** : ⌘R depuis Xcode la réinstalle, listes et réglages gardés. Le même mode d’emploi est dans `LISEZ-MOI.txt`, à la racine du zip. La CI compile ce zip tel quel avant de le publier.

### Sans Mac, avec un identifiant Apple gratuit (Sideloadly ou AltStore)

1. Sur un PC Windows ou un Mac, installer **Sideloadly** (ou AltStore), avec iTunes et iCloud dans leur version du site d’Apple sur Windows.
2. Brancher l’iPhone en USB et accepter **Faire confiance** à cet ordinateur.
3. Glisser `ScanCam-x.y.z-ios.ipa` dans Sideloadly, saisir son identifiant Apple, lancer l’installation. L’outil signe l’app avec cet identifiant.
4. Sur l’iPhone (iOS 16 ou plus) : **Réglages → Confidentialité et sécurité → Mode développeur**, l’activer, redémarrer.
5. **Réglages → Général → VPN et gestion de l’appareil** : faire confiance au profil de son identifiant Apple.
6. Ouvrir **ScanCam**, appuyer sur **Activer la caméra** et accepter l’accès.

Avec un identifiant gratuit, la signature dure **7 jours** : réinstaller la même IPA (ou la suivante) par-dessus, avec le même identifiant, garde les listes. Trois apps installées ainsi au plus.

### Avec un compte Apple Developer (environ 99 € par an) : TestFlight

L’app s’installe et se met à jour depuis l’app **TestFlight** de l’iPhone, sans ordinateur, et la signature dure un an. Il faut créer l’app `fr.estrasse.scancam` dans App Store Connect et une clé d’API App Store Connect (rôle App Manager), puis l’ajouter aux secrets du dépôt ; la compilation enverra alors chaque version à TestFlight. Cette étape n’est pas encore branchée.

iOS 15 ou plus est nécessaire.

## Fonctionnement

```text
ios/ ── AppDelegate ── ScannerViewController ── WKWebView ── https://app.scancam.invalid/
                                │                     (Web/index.html = dist/ScanCam.html)
                                └── HostProtocol ⇄ ScanCamHost (src/platform.js)
```

- La page est chargée depuis le fichier embarqué avec une **base https privée** (`app.scancam.invalid`) : WebKit la traite comme un contexte sécurisé (caméra, presse-papiers) avec son propre stockage. Rien n’est jamais téléchargé depuis cette adresse. Elle est fixe : la changer ferait perdre les listes enregistrées.
- Un script injecté avant la page crée l’objet `ScanCamHost`, avec la même interface que dans l’app Android, et `platform: 'ios'`. `src/platform.js` le détecte ; hors de l’app, il n’existe pas et le lecteur garde son comportement web.
- Les échanges sont des messages JSON validés par `HostProtocol.swift` : seuls les messages du cadre principal et de l’origine de l’app sont lus. L’app n’ouvre que des liens `http(s)` sans identifiants, et nettoie les noms de fichiers CSV.
- La page indique si la caméra tourne (écran gardé allumé) et ses couleurs (barre d’état claire ou sombre). En arrière-plan, l’app prévient la page, qui libère la caméra.
- Un lien d’un code lu s’ouvre dans Safari ; rien d’autre ne remplace le lecteur.

| Fichier | Rôle |
| --- | --- |
| `ios/project.yml` | Projet Xcode, généré par XcodeGen (`xcodegen generate`) ; la CI le publie tout prêt dans `ScanCam-x.y.z-ios-xcode.zip` |
| `ios/LISEZ-MOI.txt` | Installation depuis Xcode, jointe au zip |
| `ios/ScanCam/ScannerViewController.swift` | WKWebView, caméra, Fichiers et partage du CSV, liens, écran allumé, barre d’état, relance si le moteur web s’arrête |
| `ios/ScanCam/HostProtocol.swift` | Pont : script injecté, lecture et contrôle des messages, couleurs, noms de fichiers, liens |
| `ios/ScanCam/Haptics.swift` | Les trois retours du Taptic Engine |
| `ios/ScanCam/AppDelegate.swift` | Démarrage, session audio (bips en mode silencieux, mêlés à la musique) |
| `ios/ScanCamTests/` | Tests du pont |

## Compiler

La compilation demande un Mac avec Xcode : la CI s’en charge (`.github/workflows/ios.yml`, runner macOS). Chaque poussée qui touche `ios/` ou le lecteur : tests JS, tests Swift dans un simulateur d’iPhone, app lancée deux fois dans ce simulateur (page prête, pont actif, moteur de lecture chargé, contexte sécurisé avec caméra), puis IPA pour iPhone et capture, publiées dans **ios-preview**.

Sur un Mac :

```bash
npm ci && npm run build
mkdir -p ios/ScanCam/Web && cp dist/ScanCam.html ios/ScanCam/Web/index.html
cd ios && xcodegen generate && open ScanCam.xcodeproj
```

Dans Xcode, choisir son équipe dans **Signing & Capabilities**, brancher l’iPhone et lancer : l’app s’installe directement, signée avec son identifiant Apple.

## Limites connues

| Point | Comportement |
| --- | --- |
| Boutons Volume | Ne déclenchent pas la lecture : iOS ne les transmet qu’à une app qui pilote elle-même la caméra, ce que ne fait pas la page |
| IPA et projet de la CI | Non signés : Xcode signe le projet avec son identifiant Apple ; l’IPA se signe à l’installation (Sideloadly, AltStore) ou par TestFlight |
| Simulateur | Sans caméra : la CI vérifie le démarrage, le pont et le moteur, pas une lecture réelle |
| Partage vers ScanCam depuis Photos | Absent : ouvrir l’image avec le bouton Image de l’app |
