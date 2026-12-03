# ScanCam pour Android

L’application Android reprend **le même lecteur** que la version web : le fichier `dist/ScanCam.html` est embarqué tel quel dans l’APK. Le moteur, les profils de lecture, la récupération des Data Matrix pâles, l’historique, le CSV et les réglages sont identiques. L’application ajoute ce qu’une page web ne peut pas obtenir sur un téléphone.

| Fonction | Dans le navigateur | Dans l’application |
| --- | --- | --- |
| Boutons Volume + / − | Réservés au système | Déclenchent **Scanner** quand la caméra est active en mode manuel ; ailleurs, ils règlent le volume |
| Touche Caméra (certains modèles) | Réservée au système | Peut être associée dans **Réglages → Déclenchement** |
| Export CSV | Téléchargement | **Enregistrer** : « Enregistrer sous » d’Android (Téléchargements, stockage du téléphone, carte SD, Drive…), sans autorisation de stockage ; **Partager** : mail, Drive, Bluetooth… |
| Image | Sélecteur du navigateur | Sélecteur de photos du système, sans autorisation de stockage, et **Partager → Lire avec ScanCam** depuis la galerie |
| Copie | Autorisation du navigateur | Presse-papiers Android |
| Lecture validée | Bip | Bip et vibration (selon les réglages de retour tactile du téléphone) |
| Écran | Peut se mettre en veille | Reste allumé tant que la caméra est active |
| Historique | En mémoire par défaut | Conservé par défaut : Android peut fermer l’application en arrière-plan |
| Réseau | Page chargée depuis le site | **Aucune autorisation Internet** : rien ne peut sortir du téléphone |

## Installer

1. Sur le téléphone, ouvrir les [Releases du projet](https://github.com/M4D135/ScanCam/releases) et télécharger **`ScanCam-x.y.z.apk`** : dans la préversion **android-preview** (dernière compilation) ou dans la release d’une version. C’est l’application **ScanCam** (`fr.estrasse.scancam.debug`, signée avec la clé du dépôt) : chaque nouvelle version s’installe par-dessus la précédente, réglages et historique conservés.
2. Autoriser l’installation depuis le navigateur ou le gestionnaire de fichiers lorsque Android le demande.
3. Ouvrir **ScanCam**, appuyer sur **Caméra** et accepter l’accès à la caméra.

Android 8.0 ou supérieur et une version à jour d’**Android System WebView** (ou de Chrome) sont nécessaires. Une flotte gérée peut distribuer le même APK signé par sa console MDM.

`ScanCam-x.y.z-cle-privee.apk` n’apparaît que si le secret de la clé privée existe (voir **Signature**) : c’est une autre application (`fr.estrasse.scancam`), installable à côté, avec ses propres données. L’historique ne passe pas de l’une à l’autre ; l’enregistrer en CSV pour le garder.

## Déclencher avec les boutons

Au premier lancement, **Réglages → Déclenchement → Bouton ou touche** vaut **Boutons de volume**. L’application ne capte les boutons que lorsque :

- l’écran **Scanner** est affiché, sans l’aide ouverte ;
- la caméra est active ;
- le mode **Manuel** est choisi.

Dans tous les autres cas, Volume + et Volume − règlent le son normalement. Un appui maintenu ne déclenche qu’une seule lecture. **Associer un bouton** accepte aussi Volume + seul, Volume − seul ou la touche Caméra ; une télécommande Bluetooth qui envoie Volume + fonctionne de la même manière. Les claviers Bluetooth gardent Espace et Entrée.

## Fonctionnement

```text
android/app ── MainActivity ── WebView ── https://appassets.androidplatform.net/assets/index.html
                     │                        (copie de dist/ScanCam.html)
                     └── HostBridge ⇄ ScanCamHost (src/platform.js)
```

- La page est servie par `WebViewAssetLoader` sur une origine **https privée** : le navigateur intégré la traite comme un contexte sécurisé (caméra, presse-papiers). Cette origine est fixe : la changer ferait perdre l’historique enregistré.
- `src/platform.js` détecte l’objet `ScanCamHost`, injecté par `WebViewCompat.addWebMessageListener` **uniquement** sur cette origine. Hors de l’application, il n’existe pas et le lecteur garde son comportement web.
- Les échanges sont des messages JSON validés des deux côtés : aucune méthode Java n’est exposée à la page. L’application n’accepte que des liens `http(s)` sans identifiants, des noms de fichiers CSV nettoyés et les touches Volume + / − / Caméra.
- La page indique à l’application quelles touches lui appartiennent à cet instant (`keys` : par exemple Volume + et Volume − en visée manuelle, rien ailleurs), si la caméra tourne (écran allumé) et les couleurs à afficher derrière les barres système. Une touche non réservée garde son rôle Android.
- Lorsque l’application passe en arrière-plan, elle prévient la page, qui libère la caméra.
- Au lancement, l’écran de démarrage reste affiché jusqu’au premier message de la page (1,5 s au plus) : pas d’écran vide entre les deux.
- **Enregistrer** écrit d’abord le CSV dans le cache privé de l’application, puis ouvre « Enregistrer sous » ; le fichier est copié à l’endroit choisi et la page affiche le nom retenu. Si Android ferme l’application pendant ce choix, le fichier attend dans le cache et l’enregistrement se termine au retour.
- Pas de sauvegarde dans le cloud (`allowBackup="false"`) : l’historique peut contenir des numéros de série. Le transfert direct vers un nouveau téléphone reste possible selon le constructeur.

## Compiler

Le conteneur de développement n’a pas besoin du SDK Android : **GitHub Actions** compile l’APK (`.github/workflows/android.yml`). Localement, avec Android Studio ou le SDK :

```sh
npm ci && npm test && npm run build      # produit dist/ScanCam.html
cd android
./gradlew testDebugUnitTest lintDebug assembleDebug
# APK : android/app/build/outputs/apk/debug/app-debug.apk
```

La tâche `copyWebApp…` copie `dist/ScanCam.html` dans les ressources de l’APK : relancer `npm run build` après chaque modification de `src/`. La version de l’application (`versionName`, `versionCode = majeure × 10000 + mineure × 100 + correctif`) est lue dans `package.json`.

| Fichier | Rôle |
| --- | --- |
| `MainActivity.kt` | WebView, autorisation caméra, sélecteur de photos, Enregistrer sous et partage du CSV, boutons, cycle de vie, retour, barres système, écran de démarrage |
| `HostBridge.kt` | Messages avec la page, état transmis par la page |
| `HostProtocol.kt` | Règles pures (touches, origine, liens, noms de fichiers, couleurs), couvertes par les tests JVM |
| `SharedImages.kt` | Lecture bornée des images partagées vers l’application |
| `InsetFrame.kt` | Bandes derrière les barres système aux couleurs de la page |

## Signature

| APK | Clé | Où |
| --- | --- | --- |
| ScanCam (`fr.estrasse.scancam.debug`) | Clé du dépôt, `android/signing/debug.keystore` (mot de passe public `android`) | Toutes les branches et tags `v*` |
| Clé privée (`fr.estrasse.scancam`) | `android/signing/release.p12`, RSA 4096, protégée par mot de passe | `main` et tags `v*`, si le secret existe |

La clé du dépôt n’est pas secrète : toute personne qui a le dépôt ou le pack DEV peut signer un APK capable de remplacer ScanCam, à condition que l’utilisateur l’installe lui-même. Elle garantit la continuité des mises à jour, pas leur origine.

**Action unique à faire :** créer le secret de dépôt **`SCANCAM_KEYSTORE_PASSWORD`** (GitHub → Settings → Secrets and variables → Actions → New repository secret) avec un mot de passe long et aléatoire, conservé aussi dans un gestionnaire de mots de passe. Depuis un poste avec `gh` :

```sh
gh secret set SCANCAM_KEYSTORE_PASSWORD --repo M4D135/ScanCam
```

Au premier passage sur `main` avec ce secret, le workflow génère `release.p12`, l’enregistre dans le dépôt (le fichier est inutilisable sans le mot de passe), puis signe l’APK de production. Les compilations suivantes réutilisent la même clé : c’est elle qui permet d’installer les mises à jour **sans désinstaller** l’application ni perdre son historique.

- Ne jamais supprimer `release.p12` ni changer le secret : un APK signé par une autre clé ne peut pas remplacer l’application installée.
- Pour une compilation locale signée : `SCANCAM_KEYSTORE_PASSWORD=… ./gradlew assembleRelease`.
- Sans secret, la branche `main` produit seulement ScanCam (clé du dépôt).

## Mettre à jour

L’application n’a pas d’accès réseau : elle ne vérifie pas elle-même les nouvelles versions. Installer le nouvel APK par-dessus l’ancien ; les réglages et l’historique sont conservés tant que la clé de signature est la même.

## Limites connues

| Sujet | État |
| --- | --- |
| Lampe, mise au point, zoom | Passent par la caméra du WebView (même moteur que Chrome) ; à vérifier sur chaque modèle de téléphone |
| Photos HEIC | Le WebView ne décode pas toujours ce format : préférer JPEG ou une capture d’écran |
| Mise à jour automatique | Absente par conception (pas d’accès Internet) |
| Historique du navigateur | Non repris : les données du site et de l’application sont séparées |
