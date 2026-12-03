# ScanCam pour Android

L’application Android reprend **le même lecteur** que la version web : le fichier `dist/ScanCam.html` est embarqué tel quel dans l’APK. Le moteur, les profils de lecture, la récupération des Data Matrix pâles, les listes, le journal, le CSV et les réglages sont identiques. L’application ajoute ce qu’une page web ne peut pas obtenir sur un téléphone.

| Fonction | Dans le navigateur | Dans l’application |
| --- | --- | --- |
| Boutons Volume + / − | Réservés au système | Déclenchent **Scanner** quand la caméra est active en mode manuel ; ailleurs, ils règlent le volume |
| Touche Caméra (certains modèles) | Réservée au système | Peut être associée dans **Réglages → Déclenchement** |
| Export CSV | Téléchargement | **Enregistrer** : « Enregistrer sous » d’Android (Téléchargements, stockage du téléphone, carte SD, Drive…), sans autorisation de stockage ; **Partager** : mail, Drive, Bluetooth… |
| Image | Sélecteur du navigateur | Sélecteur de photos du système, sans autorisation de stockage, et **Partager → Lire avec ScanCam** depuis la galerie |
| Import d’une liste (CSV) | Sélecteur du navigateur | Sélecteur de documents d’Android (Téléchargements, Drive, stockage…), sans autorisation de stockage |
| Copie | Autorisation du navigateur | Presse-papiers Android |
| Retour de lecture | Bip ; vibration si le navigateur la permet | Bip et vibration distincts, ressentis sans regarder l’écran : une courte pour un nouveau code, deux pour un code déjà dans la liste, une longue quand rien n’est lu |
| Écran | Peut se mettre en veille | Reste allumé tant que la caméra est active |
| Listes et journal | En mémoire par défaut, avec un bouton **Mémoriser sur cet appareil** | Mémorisés par défaut : Android peut fermer l’application en arrière-plan |
| Réseau | Page chargée depuis le site | **Aucune autorisation Internet** : rien ne peut sortir du téléphone |

## Installer

1. Sur le téléphone, ouvrir les [Releases du projet](https://github.com/M4D135/ScanCam/releases) et télécharger **`ScanCam-x.y.z.apk`** : dans la préversion **android-preview** (dernière compilation) ou dans la release d’une version. C’est l’application **ScanCam** (`fr.estrasse.scancam`, compilation finale signée avec la clé du projet) : chaque nouvelle version s’installe par-dessus la précédente, réglages et listes conservés (l’historique d’une version 1.5 devient « Liste 1 »).
2. Autoriser l’installation depuis le navigateur ou le gestionnaire de fichiers lorsque Android le demande.
3. Ouvrir **ScanCam**, appuyer sur **Activer la caméra** et accepter l’accès à la caméra.

Android 8.0 ou supérieur et une version à jour d’**Android System WebView** (ou de Chrome) sont nécessaires. Une flotte gérée peut distribuer le même APK signé par sa console MDM.

### Depuis une ancienne compilation de test

Les APK publiés avant la clé de ScanCam (« ScanCam test », puis « ScanCam » 1.5.1, paquet `fr.estrasse.scancam.debug`) sont une **autre application** : la nouvelle s’installe à côté et ne reprend pas leurs données.

1. Installer `ScanCam-x.y.z.apk` et vérifier que la caméra fonctionne.
2. Dans l’ancienne (celle qui contient l’historique) : **Historique → Enregistrer CSV**, si l’historique doit être gardé. À partir de ScanCam 1.6, ce fichier peut être réimporté dans **Listes → Importer** ; avant, il sert d’archive.
3. Désinstaller l’ancienne.

« ScanCam debug » (`fr.estrasse.scancam.debug`) est la compilation de développement locale ; elle n’est plus publiée.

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

- La page est servie par `WebViewAssetLoader` sur une origine **https privée** : le navigateur intégré la traite comme un contexte sécurisé (caméra, presse-papiers). Cette origine est fixe : la changer ferait perdre les listes enregistrées.
- `src/platform.js` détecte l’objet `ScanCamHost`, injecté par `WebViewCompat.addWebMessageListener` **uniquement** sur cette origine. Hors de l’application, il n’existe pas et le lecteur garde son comportement web.
- Les échanges sont des messages JSON validés des deux côtés : aucune méthode Java n’est exposée à la page. L’application n’accepte que des liens `http(s)` sans identifiants, des noms de fichiers CSV nettoyés et les touches Volume + / − / Caméra.
- La page indique à l’application quelles touches lui appartiennent à cet instant (`keys` : par exemple Volume + et Volume − en visée manuelle, rien ailleurs), si la caméra tourne (écran allumé) et les couleurs à afficher derrière les barres système. Une touche non réservée garde son rôle Android.
- Lorsque l’application passe en arrière-plan, elle prévient la page, qui libère la caméra.
- Les vibrations passent par le vibreur du téléphone, avec trois motifs (`HostProtocol.vibrationFor`). L’autorisation `VIBRATE` est accordée à l’installation, sans question ; sans vibreur, l’application garde le retour tactile du système.
- **Importer** (écran Listes) ouvre le sélecteur de documents d’Android pour un CSV ; une image ouvre toujours le sélecteur de photos.
- Au lancement, l’écran de démarrage reste affiché jusqu’au premier message de la page (1,5 s au plus) : pas d’écran vide entre les deux.
- **Enregistrer** écrit d’abord le CSV dans le cache privé de l’application, puis ouvre « Enregistrer sous » ; le fichier est copié à l’endroit choisi et la page affiche le nom retenu. Si Android ferme l’application pendant ce choix, le fichier attend dans le cache et l’enregistrement se termine au retour.
- Pas de sauvegarde dans le cloud (`allowBackup="false"`) : les listes peuvent contenir des numéros de série. Le transfert direct vers un nouveau téléphone reste possible selon le constructeur.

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
| `MainActivity.kt` | WebView, autorisation caméra, sélecteurs de photos et de documents, Enregistrer sous et partage du CSV, vibrations, boutons, cycle de vie, retour, barres système, écran de démarrage |
| `HostBridge.kt` | Messages avec la page, état transmis par la page |
| `HostProtocol.kt` | Règles pures (touches, origine, liens, noms de fichiers, couleurs), couvertes par les tests JVM |
| `SharedImages.kt` | Lecture bornée des images partagées vers l’application |
| `InsetFrame.kt` | Bandes derrière les barres système aux couleurs de la page |

## Signature

| APK | Clé | Où |
| --- | --- | --- |
| ScanCam (`fr.estrasse.scancam`), compilation finale | `android/signing/release.p12`, RSA 4096, mot de passe dans `android/signing/release.properties` | Toutes les branches et tags `v*` |
| ScanCam debug (`fr.estrasse.scancam.debug`), développement local | Clé publique du dépôt, `android/signing/debug.keystore` (mot de passe `android`) | Jamais publiée |

La clé de ScanCam est **rangée dans le dépôt privé**, avec son mot de passe : pas de secret GitHub à créer ni à garder. Elle est exclue du pack DEV. En contrepartie, toute personne qui peut lire le dépôt peut signer une mise à jour de ScanCam : le dépôt doit rester privé. Certificat : SHA-256 `fc:a7:95:e7:84:bb:16:ec:ab:13:3f:6f:97:6d:6f:3d:fa:c0:63:6e:f5:e4:2a:36:4b:fc:19:1d:c2:3a:a7:86`.

Avant publication, la CI vérifie l’APK (paquet `fr.estrasse.scancam`, non débogable, signé par ce certificat), puis l’installe et le lance deux fois dans un **émulateur Android 14**, à froid puis après arrêt forcé : ni plantage ni « ne répond pas », page chargée, pont actif et moteur de lecture prêt (messages `Page prête` et `moteur de lecture prêt` du journal). La capture de l’écran est jointe à la préversion.

- Ne jamais supprimer ni remplacer `release.p12` : un APK signé par une autre clé ne peut pas remplacer l’application installée, il faudrait la désinstaller et perdre ses listes.
- Compilation locale signée : `./gradlew assembleRelease`, depuis `android/`.

## Mettre à jour

L’application n’a pas d’accès réseau : elle ne vérifie pas elle-même les nouvelles versions. Installer le nouvel APK par-dessus l’ancien ; les réglages et les listes sont conservés tant que la clé de signature est la même.

## Limites connues

| Sujet | État |
| --- | --- |
| Lampe, mise au point, zoom | Passent par la caméra du WebView (même moteur que Chrome) ; à vérifier sur chaque modèle de téléphone |
| Photos HEIC | Le WebView ne décode pas toujours ce format : préférer JPEG ou une capture d’écran |
| Mise à jour automatique | Absente par conception (pas d’accès Internet) |
| Listes du navigateur | Non reprises automatiquement : les données du site et de l’application sont séparées. À partir de 1.6, exporter en CSV sur le site puis **Importer** dans l’application |
