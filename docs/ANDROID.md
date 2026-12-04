# ScanCam pour Android

**Version 1.8.0 candidate, non publiée.** L’application embarque le même `dist/ScanCam.html` que le web, avec inventaire, CSV/XLSX et sauvegarde JSON. Le candidat ajoute ML Kit embarqué, fichiers natifs et Play Billing. La CI a réussi les 9 tests unitaires, le lint sans erreur, les builds APK/AAB et un test du vrai ML Kit à travers la WebView, hors ligne dès le premier lancement en émulateur. Le debug est signé avec l’identité de développement distincte ; APK/AAB de production restent non signés. Aucun essai physique ou achat validé n’est revendiqué. Voir [état des magasins](commercial/STORE-READINESS.md), [preuves](commercial/VALIDATION.md) et [services natifs](commercial/NATIVE.md).

L’édition gratuite reste disponible en source. Une nouvelle édition Store utilise la découverte **1 liste / 30 codes distincts stockés simultanément**, puis un achat permanent par magasin, cible France **2,99 € à configurer**. Consultation, copie, exports et restauration restent accessibles ; les anciennes installations gratuites reconnues conservent leurs fonctions. Aucun abonnement, publicité ou compte ScanCam. Les capacités ordinaires sont 100 listes, 2 000 codes par liste et 1 000 lectures de journal ; les restaurations plus volumineuses sont préservées.

| Fonction | Dans le navigateur | Dans l’application |
| --- | --- | --- |
| Boutons Volume + / − | Réservés au système | Déclenchent **Scanner** quand la caméra est active en mode manuel ; ailleurs, ils règlent le volume |
| Touche Caméra (certains modèles) | Réservée au système | Peut être associée dans **Réglages → Déclenchement** |
| Export CSV / XLSX / JSON | Téléchargement | **Enregistrer** avec le sélecteur système ; **Partager** avec l’application choisie. Un fournisseur proposé peut être un service cloud. |
| Image | Sélecteur du navigateur | Sélecteur de photos du système, sans autorisation de stockage, et **Partager → Lire avec ScanCam** depuis la galerie |
| Import CSV / restauration JSON | Sélecteur du navigateur | Sélecteur de documents d’Android ; restauration JSON prévisualisée avant confirmation |
| Copie | Autorisation du navigateur | Presse-papiers Android |
| Retour de lecture | Bip ; vibration si le navigateur la permet | Bip et vibration distincts, ressentis sans regarder l’écran : une courte pour un nouveau code, deux pour un code déjà dans la liste, une longue quand rien n’est lu |
| Écran | Peut se mettre en veille | Reste allumé tant que la caméra est active |
| Listes et journal | En mémoire par défaut, avec un bouton **Mémoriser sur cet appareil** | Mémorisés par défaut : Android peut fermer l’application en arrière-plan |
| OCR | Indisponible dans le fichier web | ML Kit latin embarqué ; résultat proposé à confirmer, sans substitution O/0 ou I/1 automatique. À qualifier sur appareil. |
| Réseau | Chargement du site, puis lecture locale | Autorisation Internet présente : magasin et SDK peuvent communiquer. Images et résultats OCR traités localement ; métriques ML Kit possibles. Voir [confidentialité](commercial/PRIVACY.md). |

## Installer

1. Pour une version historique, consulter les [Releases du projet](https://github.com/M4D135/ScanCam/releases). Le candidat 1.8.0 n’est pas annoncé comme APK de production signé et prêt à distribuer. L’identité de production est `fr.estrasse.scancam` ; la mise à jour nécessite une signature compatible, à traiter avant toute distribution commerciale.
2. Autoriser l’installation depuis le navigateur ou le gestionnaire de fichiers lorsque Android le demande.
3. Ouvrir **ScanCam**, appuyer sur **Activer la caméra** et accepter l’accès à la caméra.

Android 8.0 ou supérieur et **Android System WebView** sont nécessaires. Sauvegarder les données avant toute migration ou changement de variante. Une distribution de flotte doit utiliser un paquet signé et qualifié pour son circuit ; elle n’est pas préparée par les artefacts non signés de cette CI.

### Depuis une ancienne compilation de test

Les APK publiés avant la clé de ScanCam (« ScanCam test », puis « ScanCam » 1.5.1, paquet `fr.estrasse.scancam.debug`) sont une **autre application** : la nouvelle s’installe à côté et ne reprend pas leurs données.

1. Vérifier l’identité et la signature des deux applications. Seul un paquet signé et compatible convient à l’installation ; les APK/AAB de production non signés de cette CI ne conviennent pas à cette migration. Une désinstallation ne rend pas un APK non signé installable.
2. Conserver l’ancienne application et exporter ses données : toutes les listes et le journal en CSV pour les versions qui le permettent, ou la sauvegarde JSON complète à partir de 1.8.0. Relever aussi les réglages. Le CSV ancien ne constitue pas une sauvegarde complète des métadonnées.
3. Installer la version signée et qualifiée à côté lorsque les identifiants sont distincts, puis importer les fichiers dans la nouvelle. Vérifier les listes, nombres de lignes, contenus, zéros initiaux, relectures et informations disponibles, ainsi que l’ouverture des fichiers sauvegardés.
4. Garder l’ancienne application jusqu’à confirmation effective de la récupération et conservation d’une copie externe. Son retrait éventuel est une décision ultérieure ; il ne fait pas partie du simple essai du candidat. Pour une même identité ou une signature incompatible, suivre le [plan de remédiation](commercial/SIGNING-REMEDIATION.md) avant toute opération.

« ScanCam debug » (`fr.estrasse.scancam.debug`) est une application de test séparée. La CI candidate peut la fournir comme artefact de validation ; ce n’est pas une version de production ou un achat Play qualifié.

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
- Les échanges JSON sont validés des deux côtés. Le pont v2 ajoute requêtes identifiées, capacités, OCR, CSV/JSON/XLSX binaires et droits d’achat ; les noms, MIME, tailles et origines sont contrôlés. Les anciennes commandes gratuites sont conservées. Voir [BRIDGE-V2.md](commercial/BRIDGE-V2.md).
- La page indique à l’application quelles touches lui appartiennent à cet instant (`keys` : par exemple Volume + et Volume − en visée manuelle, rien ailleurs), si la caméra tourne (écran allumé) et les couleurs à afficher derrière les barres système. Une touche non réservée garde son rôle Android.
- Lorsque l’application passe en arrière-plan, elle prévient la page, qui libère la caméra.
- Les vibrations passent par le vibreur du téléphone, avec trois motifs (`HostProtocol.vibrationFor`). L’autorisation `VIBRATE` est accordée à l’installation, sans question ; sans vibreur, l’application garde le retour tactile du système.
- **Importer** et la restauration JSON utilisent le sélecteur de documents ; une image utilise le sélecteur de photos.
- Au lancement, l’écran de démarrage reste affiché jusqu’au premier message de la page (1,5 s au plus) : pas d’écran vide entre les deux.
- **Enregistrer** prépare le fichier, ouvre le sélecteur et ne confirme le succès qu’après l’écriture. Le partage remet un fichier temporaire au sélecteur de destination ; cette remise ne prouve pas sa conservation par le destinataire. Les opérations sont bornées et annulables ; les comportements après fermeture forcée restent à qualifier.
- Pas de sauvegarde dans le cloud (`allowBackup="false"`) : les listes peuvent contenir des numéros de série. Le transfert direct vers un nouveau téléphone reste possible selon le constructeur.

## Compiler

La CI candidate `.github/workflows/commercial-validation.yml` compile avec JDK/SDK Android et conserve des artefacts sans release. Une exécution réussie doit être vérifiée dans les résultats. Localement, avec JDK et SDK :

```sh
npm ci
npm test
npm run build
cd android
./gradlew --no-daemon -PscancamUnsigned=true -PscancamStoreEdition=true testDebugUnitTest lintDebug assembleDebug assembleRelease bundleRelease
# APK debug séparé ; release et AAB non signés, aucune soumission.
```

La tâche `copyWebApp…` copie `dist/ScanCam.html` dans les ressources de l’APK : relancer `npm run build` après chaque modification de `src/`. La version de l’application (`versionName`, `versionCode = majeure × 10000 + mineure × 100 + correctif`) est lue dans `package.json`.

| Fichier | Rôle |
| --- | --- |
| `MainActivity.kt` | WebView, autorisation caméra, sélecteurs de photos et de documents, Enregistrer sous et partage du CSV, vibrations, boutons, cycle de vie, retour, barres système, écran de démarrage |
| `HostBridge.kt` | Messages avec la page, état transmis par la page |
| `HostProtocol.kt` | Règles pures (touches, origine, liens, noms de fichiers, couleurs), couvertes par les tests JVM |
| `SharedImages.kt` | Lecture bornée des images partagées vers l’application |
| `NativeServices.kt` | OCR ML Kit, fichiers binaires, délais et annulations du pont v2 |
| `NativePurchases.kt` | Play Billing, validation native des reçus, droits et restauration |
| `InsetFrame.kt` | Bandes derrière les barres système aux couleurs de la page |

## Signature

Le matériel de signature historique a été constaté dans le **dépôt public**, avec accès à la clé privée. L’ancienne affirmation de dépôt privé n’est plus valable. Aucun secret n’est reproduit ici. Aucune rotation, suppression ni réécriture d’historique n’a été effectuée. La continuité des mises à jour et la remédiation doivent être décidées avant distribution commerciale ; changer une signature sans ce travail peut empêcher une mise à jour compatible.

Les builds Store et la propriété `scancamUnsigned=true` évitent la configuration de signature historique. Une clé externe autorisée peut être fournie ensuite ; voir [NATIVE.md](commercial/NATIVE.md). Le debug possède une identité distincte. Un AAB/release non signé n’est pas prêt à soumettre. Les contrôles d’émulateur des anciens workflows ne prouvent pas la qualification du candidat 1.8.0.

Le [plan de remédiation](commercial/SIGNING-REMEDIATION.md) précise l’inventaire des certificats publics et installations, les cas clé d’envoi/clé d’application Play, la continuité des APK directs et anciens Android, les sauvegardes et les essais requis avant une action autorisée. L’inscription effective à Play App Signing reste inconnue.

## Mettre à jour

ScanCam n’implémente pas son propre service de mise à jour. Une mise à jour par APK doit conserver identité et signature compatibles ; les éditions de magasin utiliseront le circuit de ce magasin une fois publiées. Préserver une sauvegarde JSON et qualifier la migration depuis une version gratuite avant distribution.

## Limites connues

| Sujet | État |
| --- | --- |
| Lampe, mise au point, zoom | Passent par la caméra du WebView (même moteur que Chrome) ; à vérifier sur chaque modèle de téléphone |
| Photos HEIC | Le WebView ne décode pas toujours ce format : préférer JPEG ou une capture d’écran |
| Mise à jour automatique | Aucun service de mise à jour propre à ScanCam ; pas encore de distribution Play du candidat |
| Listes du navigateur | Non reprises automatiquement : les données du site et de l’application sont séparées. À partir de 1.6, exporter en CSV sur le site puis **Importer** dans l’application |

Références : [ML Kit embarqué](https://developers.google.com/ml-kit/vision/text-recognition/v2/android), [conditions ML Kit](https://developers.google.com/ml-kit/terms), [métriques du SDK](https://developers.google.com/ml-kit/android-data-disclosure), [Play Billing](https://developer.android.com/google/play/billing/integrate), consultées le 4 décembre 2026. Pour 1.8.0, préférer le JSON pour le transfert complet des données.
