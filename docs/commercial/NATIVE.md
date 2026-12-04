# Applications mobiles — candidat 1.8.0

État : **première compilation et tests iOS réussis en CI ; correctif Android et nouveaux tests OCR réels en attente de la prochaine CI**. Les essais sur appareils physiques et la recette des achats restent à effectuer. Le code et les builds de validation ne prouvent pas un paiement validé.

## Identités et éditions

| Paramètre | Android | iPhone / iPad |
| --- | --- | --- |
| Identifiant conservé | `fr.estrasse.scancam` ; debug `fr.estrasse.scancam.debug` | `fr.estrasse.scancam` |
| Origine conservée | `https://appassets.androidplatform.net/assets/index.html` | `https://app.scancam.invalid/` |
| Minimum conservé | Android 8 / API 26 | iOS 15 |
| Édition par défaut | gratuite, `scancamStoreEdition=false` | gratuite, `SCANCAM_STORE_EDITION=NO` |
| Activation Store | propriété Gradle `scancamStoreEdition=true` | réglage Xcode `SCANCAM_STORE_EDITION=YES` |
| Produit permanent proposé, à créer dans le magasin | `scancam_unlock`, propriété `scancamProductId` | `fr.estrasse.scancam.unlock`, réglage `SCANCAM_UNLOCK_PRODUCT_ID` |

Ces identifiants de produit sont une **configuration de code**, pas la déclaration que les produits existent dans les consoles. Aucun prix n'est codé dans le pont : le prix affichable provient de Google Play / StoreKit. La cible France reste 2,99 €, achat unique, à configurer dans les consoles avant recette.

Les éditions gratuites existantes restent gratuites. Un build Store est une décision explicite ; les anciens workflows de préversion ne sont pas transformés en publication commerciale.

## Contrat du pont

`ScanCamHost.platform` vaut `android` ou `ios`, `ScanCamHost.protocolVersion` vaut `2`. Android utilise un transport privé limité à son origine et un objet injecté au début du document. Si la WebView ne fournit pas `WEB_MESSAGE_LISTENER` et `DOCUMENT_START_SCRIPT`, l'application demande sa mise à jour et n'ouvre pas de repli qui contournerait la découverte.

Requête :

```json
{"v":2,"type":"request","id":"sc-UUID","action":"capabilities"}
```

Réponse : `v:2`, `type:"response"`, le même `id`, `status:"ok"|"cancelled"|"unavailable"|"failed"`, puis les champs utiles au premier niveau. Les identifiants respectent `[A-Za-z0-9._:-]{1,64}`. Les événements de droits ont `type:"entitlement"`. L'annulation est `{"v":2,"type":"cancel","id":"sc-UUID"}`.

Actions : `capabilities`, `ocr`, `save-file`, `share-file`, `purchase`, `restore`, `entitlement`.

- Capacités : `platform`, `edition:"store"|"free"`, `ocr`, `purchases`, `files` (MIME acceptés), `limits`.
- OCR : entrée `mime` PNG/JPEG et `base64` d'une **image déjà recadrée et redressée**, sortie `text` et `lines:[{text,confidence?}]`. La confiance éventuelle de Vision n'est pas comparable à celle d'un autre moteur.
- Fichiers : `name`, `mime`, `base64`, ou `text` pour CSV/JSON. Aucun chemin arbitraire. MIME acceptés : CSV, JSON, XLSX réel.
- Droits : `state`, `owned`, `source:"store"|"legacy"|"none"`, `price` seulement si obtenu du magasin. Les champs `owned` ou `price` transmis par JavaScript ne sont jamais acceptés comme preuve.

Limites : fichier 16 Mio ; image compressée 4 Mio et 4 millions de pixels ; une analyse OCR simultanée, délai 15 secondes ; au plus 200 lignes / 65 536 caractères ou octets selon le moteur. Un résultat trop grand est rejeté explicitement. Les 64 dernières réponses sont conservées pour neutraliser les répétitions d'une même requête pendant sa durée de vie. Le cœur doit conserver ses propres protections contre les résultats d'une ancienne liste ou d'une demande annulée.

Les requêtes historiques v1 restent acceptées pour les fonctions existantes. Les nouvelles actions exigent v2. Le pont contrôle origine et cadre principal. Les pages externes ne remplacent pas le lecteur ; les liens suivis explicitement vont au navigateur système. Les requêtes réseau de contenu de la WebView sont bloquées. La WebView n'est inspectable en production ni sur Android ni sur iOS.

## OCR et fichiers

Android embarque `com.google.mlkit:text-recognition:16.0.1`, modèle latin. Aucun téléchargement du modèle au premier usage n'est nécessaire. iOS emploie `VNRecognizeTextRequest`, niveau précis, `usesLanguageCorrection=false`. Les images restent en mémoire, sans seconde caméra et sans conservation de photo. Une annulation invalide la livraison ; tant que le moteur Android finit la tâche déjà commencée, une nouvelle analyse est refusée au lieu d'accumuler des travaux.

Les exports binaires sont écrits dans un sous-dossier temporaire propre à chaque opération. Les noms sont bornés et nettoyés. Les anciennes copies temporaires de partage sont retirées après 24 heures lors d'un démarrage ultérieur. Les boîtes de sauvegarde sont séquentielles, avec statut de fin ou d'annulation. Android peut reprendre une sauvegarde après recréation de l'activité grâce à un chemin de cache natif validé. Un arrêt complet pendant un sélecteur n'est jamais présenté comme une sauvegarde réussie.

`saved:true` confirme l'écriture par le sélecteur de sauvegarde. `delivered:true, saved:false` confirme une remise au partage système ; cela ne prouve pas qu'une application destinataire a conservé le fichier. Sur iOS, le retour de la feuille de partage distingue achèvement, annulation et erreur. Sur Android, la confirmation porte sur l'ouverture de la feuille système.

## Achats et droit hérité

### Android

La dépendance Play Billing est verrouillée à `9.1.0`. Le produit est `INAPP`, jamais consommé. Les achats `PENDING` n'ouvrent aucun nouveau droit. Après vérification du reçu, le droit est mémorisé et le produit est acquitté. Un acquittement échoué est repris lors d'une actualisation ultérieure. Aucun jeton ni reçu n'est envoyé à JavaScript.

La validation locale vérifie la signature RSA du JSON original avec la clé **publique** de l'application fournie par Play Console, le paquet, le produit et l'état `PURCHASED`. Le cache natif contient le reçu signé et sa signature, jamais un simple booléen ; sa signature est à nouveau vérifiée au démarrage. Sans clé publique RSA configurée, `purchases:false` et le paiement reste indisponible. Une panne de connexion conserve le reçu validé. Une interrogation réussie ne retrouvant plus le produit retire le droit Store, sans toucher aux données métier. Les réponses d'une interrogation devenue ancienne sont ignorées.

Google recommande la validation et l'acquittement côté serveur. Ce candidat choisit une validation locale pour conserver l'architecture sans serveur ; cela n'offre pas la même résistance à la modification du binaire, au rejeu de reçus ni aux remboursements lorsque l'application reste hors ligne. Une panne durable avant acquittement peut entraîner le remboursement automatique par Google. Cette limite doit être acceptée comme décision produit avant publication, et la recette Store est indispensable.

### iOS

StoreKit 2 fournit `Transaction.currentEntitlements` et un observateur `Transaction.updates`. Seules les transactions vérifiées, du produit attendu, non consommables et non révoquées sont retenues. Les transactions livrées sont terminées de manière idempotente. Le cache de transactions de StoreKit fournit les droits disponibles hors réseau ; aucun booléen de `localStorage` ne les remplace. Une panne du catalogue/prix ne supprime pas un droit déjà confirmé. `AppStore.sync()` est réservé au bouton explicite de restauration.

### Migration des anciennes installations

Avant la première page v2, Android examine l'antériorité installation/mise à jour et la présence de stockage WebView local, puis écrit un marqueur natif. iOS consulte les enregistrements `WKWebsiteDataTypeLocalStorage` du domaine existant avant toute création de nouveau stockage, puis écrit atomiquement son marqueur. Les noms de domaine complet et regroupé fournis par WebKit sont pris en charge. Une édition gratuite lancée accorde explicitement le droit hérité pour préserver cet usage lors d'une évolution ultérieure.

Un droit hérité donne `owned:true, source:"legacy"`. Même si son état fonctionnel est `purchased`, **ce n'est pas un reçu d'achat** et l'interface doit le nommer comme accès conservé. Cette reconnaissance d'une installation ancienne doit être vérifiée par mise à jour d'une vraie 1.7.2 sur chaque plateforme ; l'organisation des données WebView selon les versions d'OS n'a pas été mesurée ici. Une réinstallation sans données ni marqueur n'est pas présentée comme une restauration de paiement.

## Confidentialité et licences

Les images et résultats OCR restent locaux. Cependant, les conditions de ML Kit indiquent que le SDK peut contacter Google pour les mises à jour/compatibilités et transmettre des métriques d'utilisation et de performance. L'application Android contient donc la permission Internet ; l'affirmation historique « aucune connexion réseau » n'est plus applicable à ce candidat. Les achats utilisent les services des magasins. Il faut revoir les déclarations de confidentialité à partir du manifeste fusionné et des communications du build final, sans cocher automatiquement « aucune donnée collectée ».

Les POM officiels des dépendances directes ont été consultés : ML Kit déclare les conditions ML Kit, qui incorporent les conditions d'API Google ; Play Billing déclare la licence Android SDK ; AndroidX déclare Apache 2.0. Les licences Apache indiquées sur les exemples de documentation ne transforment pas les SDK Google ou modèles en composants MIT. StoreKit et Vision sont fournis par les SDK Apple. Le cœur de ScanCam conserve sa licence MIT et les notices de ses dépendances.

`android/THIRD_PARTY_NOTICES.txt`, la licence Apache complète et `android/licenses/DIRECT-DEPENDENCIES.json` (URL et empreinte SHA-256 des POM vérifiés) sont copiés dans les assets APK/AAB. Les dépendances AndroidX de test sont identifiées séparément et restent dans l'APK d'instrumentation. `ios/THIRD_PARTY_NOTICES.txt` est inclus comme ressource Xcode. Ces notices couvrent les dépendances natives directes ; elles ne déclarent pas achevé l'audit de chaque dépendance transitive résolue.

## Signature Android : blocage vérifié

Le 4 décembre 2026, vérification locale sans affichage des secrets : le conteneur de signature versionné contient une **clé privée**, et son certificat correspond à l'empreinte de production attendue par le workflow existant. Le dépôt est public. Les fichiers existants n'ont été ni affichés, ni réécrits, ni supprimés. Leur simple retrait d'un commit ne résoudrait pas l'exposition historique.

Les builds Store ne lisent pas les propriétés de signature versionnées. La propriété `scancamUnsigned=true` empêche également leur utilisation pour une validation. Une signature externe peut être fournie par `scancamSigningProperties`, après décision sur la continuité des mises à jour et la clé autorisée. Aucune rotation ni réécriture de l'historique n'est automatisée. La production commerciale reste bloquée jusqu'à traitement de cette exposition.

## Commandes de qualification

À la racine : `npm ci`, `npm test`, `npm run build`. Puis, avec JDK/SDK Android installés :

```sh
cd android
./gradlew --no-daemon -PscancamUnsigned=true -PscancamStoreEdition=true testDebugUnitTest lintDebug assembleDebug assembleRelease bundleRelease
```

Le debug utilise l'identité de test `.debug`. Le release/AAB sans clé externe est **non signé**, pas un paquet prêt à soumettre. La clé publique Play doit être fournie par la propriété `scancamPlayPublicKey` pour la recette des achats ; la version utilisée pour cette recette doit correspondre au paquet et à la signature configurés dans Play Console.

Le test `LocalOcrInstrumentedTest` lance l'application réelle et transmet une étiquette fictive PNG par `ScanCamHost` v2 à ML Kit ; il exige le mot `SCANCAM`, le numéro `123456` et des lignes reconnues. Pour vérifier le premier usage sans téléchargement de modèle, utiliser un émulateur neuf API 34+ avec WebView à jour, couper ses connexions avant tout lancement de l'application, puis :

```sh
./gradlew --no-daemon -PscancamUnsigned=true -PscancamStoreEdition=true -Pandroid.testInstrumentationRunnerArguments.requireOffline=true connectedDebugAndroidTest
```

L'argument `requireOffline=true` fait vérifier l'absence de réseau actif avant le lancement. Le test ne modifie pas les connexions du poste ou de l'appareil et n'ajoute pas de permission réseau à l'application de production. Les téléchargements Gradle s'effectuent sur l'hôte CI. Un test simulateur/émulateur réussi ne remplace pas l'évaluation de la caméra et de la reconnaissance sur de vraies étiquettes.

Sur Mac : générer le HTML, le copier dans `ios/ScanCam/Web/index.html`, exécuter `xcodegen generate` dans `ios`, puis :

```sh
xcodebuild test -project ios/ScanCam.xcodeproj -scheme ScanCam -destination 'platform=iOS Simulator,name=iPhone 16' CODE_SIGNING_ALLOWED=NO SCANCAM_STORE_EDITION=YES
xcodebuild build -project ios/ScanCam.xcodeproj -scheme ScanCam -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO SCANCAM_STORE_EDITION=YES
```

Adapter le nom du simulateur à celui disponible. Une compilation non signée n'est pas un archive App Store valide. Pour la soumission et la recette Sandbox, il faut la bonne équipe Apple, le produit non consommable créé, les capacités et comptes de test configurés.

### Vérifications accessibles effectuées

- XML Android et plist iOS : analysés syntaxiquement avec succès.
- Tests ajoutés : identifiants de requête, bornes/base64, noms de fichier, MIME, origine exacte ; Android vérifie en outre signature valide et refus d'un reçu modifié. Les nouveaux tests OCR font passer une étiquette fictive par les vrais services natifs : WebView/pont v2/ML Kit sur Android, pont v2/Vision sur iOS. Leur première exécution est prévue dans la prochaine CI ; aucun résultat OCR natif n'est encore revendiqué.
- Commande Gradle tentée : arrêt au téléchargement de Gradle, `Network is unreachable`. Aucun SDK Android, `javac`, Kotlin, Swift ni Xcode disponible dans ce poste Linux. Les tests natifs et les builds **n'ont pas été exécutés** ici.
- [Première CI iOS, tâche 145431727426](https://github.com/M4D135/ScanCam/actions/runs/47444896428/job/145431727426) : tests Swift et build appareil non signé réussis, artefacts IPA/projet produits. Cette exécution précède l'ajout du test Vision réel et ne valide ni une signature de distribution ni les achats.
- [Première CI Android, tâche 145431727577](https://github.com/M4D135/ScanCam/actions/runs/47444896428/job/145431727577) : la compilation Kotlin a détecté le jeton d'offre nullable de Billing 9.1. Le code exige désormais un jeton non vide fourni par le magasin avant d'afficher l'offre et d'ouvrir le paiement. Le correctif attend sa compilation dans l'exécution suivante ; aucun succès de build n'est déduit de cette correction.

### Recette encore requise

Compilation/lint CI, démarrage WebView avec pont v2, première utilisation OCR hors ligne, séries `O0I1`/zéros/tirets sans correction, sauvegarde XLSX/JSON avec réouverture, partage et annulation, rotation/arrière-plan/arrêt forcé, mise à jour d'une installation 1.7.2, compte Store absent, achat annulé/en attente/confirmé, acquittement, restauration, remboursement, changement de compte, perte de réseau après achat. iOS et au moins deux Android réels restent nécessaires.

## Sources officielles consultées le 4 décembre 2026

- [Play Billing : intégration](https://developer.android.com/google/play/billing/integrate), [notes de version](https://developer.android.com/google/play/billing/release-notes), [validation et acquittement](https://developer.android.com/google/play/billing/security).
- [API Purchase](https://developer.android.com/reference/com/android/billingclient/api/Purchase), [offres de produit ponctuel](https://developer.android.com/reference/com/android/billingclient/api/ProductDetails.OneTimePurchaseOfferDetails).
- [ML Kit : modèle embarqué et intégration](https://developers.google.com/ml-kit/vision/text-recognition/v2/android), [conditions et confidentialité](https://developers.google.com/ml-kit/terms).
- [Vision : reconnaissance de texte](https://developer.apple.com/documentation/vision/vnrecognizetextrequest), [correction linguistique](https://developer.apple.com/documentation/vision/vnrecognizetextrequest/useslanguagecorrection).
- [StoreKit : droits actuels](https://developer.apple.com/documentation/storekit/transaction/currententitlements), [mises à jour de transaction](https://developer.apple.com/documentation/storekit/transaction/updates), [restauration explicite](https://developer.apple.com/documentation/storekit/appstore/sync()).
- [WebKit : noms des enregistrements de données](https://developer.apple.com/documentation/webkit/wkwebsitedatarecord/displayname).
- [AndroidX Test : versions stables](https://developer.android.com/jetpack/androidx/releases/test), [AndroidJUnitRunner](https://developer.android.com/training/testing/instrumented-tests/androidx-test-libraries/runner), [licence Android SDK](https://developer.android.com/studio/terms.html).
