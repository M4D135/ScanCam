# Applications mobiles — candidat 1.8.0

État : **compilation, tests natifs et OCR réels réussis en CI sur le candidat `25a6a80acffd3589e7aba8d17e9a577ebfc7efb8`**, avec **Xcode 26.2 / SDK iOS 26.2** pour iOS. Android a été testé en émulateur hors ligne dès le premier lancement ; Vision a été testé en simulateur iOS. Les essais physiques et la recette des achats restent à effectuer. Les paquets de distribution sont non signés ; la validation technique n'est pas une validation des paiements ni une autorisation de publication.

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

L'audit des six manifestes Android fusionnés du candidat final relève `CAMERA`, `VIBRATE`, `INTERNET`, `ACCESS_NETWORK_STATE`, `com.android.vending.BILLING` et la permission interne `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` préfixée par le paquet. Les permissions héritées des SDK sont incluses dans cet inventaire. Le test OCR hors ligne démontre l'absence de téléchargement préalable nécessaire au modèle embarqué ; il ne constitue pas un relevé du trafic réseau, ni une preuve d'absence de métriques lors d'une connexion ultérieure. Aucun audit dynamique du trafic n'a été exécuté.

Les POM officiels des dépendances directes ont été consultés : ML Kit déclare les conditions ML Kit, qui incorporent les conditions d'API Google ; Play Billing déclare la licence Android SDK ; AndroidX déclare Apache 2.0. Les licences Apache indiquées sur les exemples de documentation ne transforment pas les SDK Google ou modèles en composants MIT. StoreKit et Vision sont fournis par les SDK Apple. Le cœur de ScanCam conserve sa licence MIT et les notices de ses dépendances.

`android/THIRD_PARTY_NOTICES.txt`, la licence Apache complète et `android/licenses/DIRECT-DEPENDENCIES.json` (URL et empreinte SHA-256 des POM vérifiés) sont copiés dans les assets APK/AAB. Les dépendances AndroidX de test sont identifiées séparément et restent dans l'APK d'instrumentation. `ios/THIRD_PARTY_NOTICES.txt` est inclus comme ressource Xcode. Ces notices couvrent les dépendances natives directes ; elles ne déclarent pas achevé l'audit de chaque dépendance transitive résolue.

## Signature Android : blocage vérifié

Le 4 décembre 2026, vérification locale sans affichage des secrets : le conteneur de signature versionné contient une **clé privée**, et son certificat correspond à l'empreinte de production attendue par le workflow existant. Le dépôt est public. Les fichiers existants n'ont été ni affichés, ni réécrits, ni supprimés. Leur simple retrait d'un commit ne résoudrait pas l'exposition historique.

Les builds Store ne lisent pas les propriétés de signature versionnées. La propriété `scancamUnsigned=true` empêche également leur utilisation pour une validation. Une signature externe peut être fournie par `scancamSigningProperties`, après décision sur la continuité des mises à jour et la clé autorisée. Aucune rotation ni réécriture de l'historique n'est automatisée. La production commerciale reste bloquée jusqu'à traitement de cette exposition.

## SDK iOS : exigence de compilation vérifiée

La première qualification du candidat `3f1793c` utilisait **Xcode 16.4 et le SDK iOS 18.5**, avec un simulateur iPhone 17 Pro exécutant **iOS 26.2**. Le runtime du simulateur et le SDK qui a compilé le binaire sont deux paramètres distincts.

Selon l'[exigence officielle Apple consultée le 4 décembre 2026](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/), depuis le **28 avril 2026**, les envois vers App Store Connect doivent être construits avec **Xcode 26 ou ultérieur et le SDK iOS/iPadOS 26 ou ultérieur**. Le premier binaire SDK 18.5 ne satisfaisait pas cette condition.

La [CI 47448875342](https://github.com/M4D135/ScanCam/actions/runs/47448875342) a ensuite recompilé et testé le même code avec `DEVELOPER_DIR=/Applications/Xcode_26.2.app/Contents/Developer`. Les journaux attestent **Xcode 26.2, build 17C52, SDK 26.2**, dix tests réussis et le build Release réussi. L'IPA produite confirme `DTSDKName=iphoneos26.2`, `DTXcode=2620`, version 1.8.0 / build 10800 et l'identifiant conservé `fr.estrasse.scancam`. **Le blocage du SDK est donc résolu pour ce nouveau candidat.** L'absence de signature de distribution, la configuration Apple et la recette des achats restent à traiter avant soumission.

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

### Vérifications effectuées et preuves

La [CI finale 47448875342](https://github.com/M4D135/ScanCam/actions/runs/47448875342) porte sur le commit `25a6a80acffd3589e7aba8d17e9a577ebfc7efb8`. Le changement depuis `3f1793c` concerne exclusivement le choix explicite de Xcode 26.2 et la vérification du SDK dans le workflow iOS ; le code applicatif et le HTML sont identiques. Les conclusions des jobs, leurs journaux et les rapports extraits des artefacts ont été lus ; les résultats ci-dessous ne sont pas déduits de la seule présence du code.

| Plateforme et preuve | Environnement attesté | Résultat observé |
| --- | --- | --- |
| [Android, job 145445240633](https://github.com/M4D135/ScanCam/actions/runs/47448875342/job/145445240633) | Ubuntu 26.04, Temurin JDK 21, SDK de compilation/cible 36 ; émulateur Android 14 / API 34 `google_apis`, x86_64 | **9 tests unitaires**, aucun échec ni test ignoré ; lint sans erreur ; APK debug, APK release non signé et AAB non signé construits ; audit des 3 candidats et des 6 manifestes fusionnés réussi. |
| Android, `LocalOcrInstrumentedTest` | Émulateur neuf ; mode avion activé, Wi-Fi et données mobiles désactivés avant lancement ; `requireOffline=true` | **1 test instrumenté**, aucun échec, erreur ni test ignoré. L'application réelle et sa WebView transmettent l'étiquette synthétique par le pont v2 à ML Kit embarqué ; les assertions sur `SCANCAM`, `123456` et les lignes reconnues réussissent. |
| [iOS, job 145445240516](https://github.com/M4D135/ScanCam/actions/runs/47448875342/job/145445240516) | Runner `macos-15-arm64`, Xcode 26.2 / SDK 26.2 ; simulateur iPhone 17 Pro, iOS 26.2, arm64 ; mode de langage Swift 5 | **10 tests**, aucun échec ; `testVisionRecognizesASyntheticPrintedLabelThroughTheBridge` réussit avec le vrai moteur Vision ; build Release pour appareil réussi, IPA non signée et archive du projet produites. |

Les tests de protocole couvrent les identifiants, les bornes/base64, les noms de fichier, les MIME et l'origine exacte. Android vérifie également une signature RSA valide et le refus d'un reçu altéré. Les tests OCR utilisent des images synthétiques en mémoire ; le test iOS appelle le service natif du pont et ne pilote pas la caméra ni la WebView. La connectivité du simulateur iOS n'a pas été coupée pour ce test : seul le test Android apporte une preuve explicite de premier usage hors ligne.

L'audit Android vérifie que les trois binaires embarquent le HTML attendu, SHA-256 `9ab979986a14f73ea3448a56b2d73f81a59329a2cc07b62bfb002e9722b8cbc8`. Une nouvelle lecture des trois paquets téléchargés confirme ce HTML, les notices natives présentes et des binaires identiques à ceux de `3f1793c`. L'APK debug utilise l'identité de test publique ; l'APK release et l'AAB ne contiennent pas de signature de distribution. Les artefacts sont [Android 15902220697](https://github.com/M4D135/ScanCam/actions/runs/47448875342/artifacts/15902220697) et [iOS 15902106400](https://github.com/M4D135/ScanCam/actions/runs/47448875342/artifacts/15902106400). Les archives ZIP ont respectivement pour SHA-256 `fcadc63c2c4404a4b3575b4bff0025f30249063a65b6062b842e26e6484a87fa` et `50cfac6bf7bc49ac5418f2387b93a5df2dee61c31b896d13bf83c8eae765e3fc`.

L'IPA iOS 26.2 mesure 933 387 octets, SHA-256 `89a5e550fde1f36fa505164ae821ddb450562242842625e3d9c64a5fda4fee97`. Son HTML a la même empreinte que les paquets Android et elle ne contient pas de répertoire `_CodeSignature`. L'archive originale du projet produite par la CI mesure 718 611 octets, SHA-256 `ae4dfe8ab18a857fba74b4146cc4fd2d490e45e838ff4fb38efdd4887c9d9ffd`, avec le même HTML et sans profil de provisionnement ni clé.

Le ZIP de projet livré, `ScanCam-1.8.0-ios-project.zip`, met à jour le guide `ios/LISEZ-MOI.txt` après la CI : Xcode requis, conservation de l'identifiant et limites de signature/provisionnement. Il mesure **719 025 octets**, SHA-256 `a65ee0d50a5e6151bc58a8c483acf2ca60ff84d5d868acb9f0b54360d0341a78`. La comparaison avec le ZIP original de la CI confirme les mêmes entrées et un seul contenu modifié, ce guide ; tous les autres fichiers sont identiques et les CRC ont été vérifiés. Cette correction est documentaire. L'IPA livrée reste exactement celle produite par la CI avec le SDK 26.2.

Le lint Android conserve **10 avertissements** : `ApplySharedPref` (2), `RequiresFeature` (3), `DataExtractionRules` (1), `ObsoleteSdkInt` (1), `UseKtx` (3). Les builds Swift 5 sous Xcode 26.2 conservent des avertissements de capture `Sendable` autour de Vision et de `OCRJob`, ainsi qu'un avertissement de métadonnées App Intents absentes. Ces avertissements n'ont pas empêché les tests ou le build ; un changement ultérieur de mode de concurrence, notamment vers Swift 6, devra être revalidé.

Historique : la [première CI Android](https://github.com/M4D135/ScanCam/actions/runs/47444896428/job/145431727577) a détecté le jeton d'offre nullable de Billing 9.1 ; le code exige désormais un jeton non vide fourni par le magasin, et les trois exécutions suivantes ont compilé avec succès. La [première CI iOS](https://github.com/M4D135/ScanCam/actions/runs/47444896428/job/145431727426) avait déjà validé compilation et tests Swift avant ajout du test Vision. Les deux tests OCR réels ont d'abord réussi dans [47446862939](https://github.com/M4D135/ScanCam/actions/runs/47446862939), puis dans [47447390992](https://github.com/M4D135/ScanCam/actions/runs/47447390992) avec le dernier HTML mais le SDK iOS 18.5. La CI finale ci-dessus conserve le même lecteur et revalide iOS avec le SDK 26.2.

Sur le poste Linux de travail, XML Android, plist iOS et métadonnées JSON ont été analysés syntaxiquement ; la compilation native locale était indisponible faute de SDK/compilateurs, et une tentative Gradle a échoué au téléchargement. Les preuves de compilation et d'exécution natives proviennent donc des runners CI décrits ci-dessus.

### Recette encore requise

Sur un iPhone et au moins deux Android réels : caméra et recadrage/redressement, première utilisation hors ligne sur appareil, séries `O0I1`/zéros/tirets sans correction et variations d'éclairage, sauvegarde XLSX/JSON avec réouverture, partage et annulation, rotation/arrière-plan/arrêt forcé, mise à jour d'une installation 1.7.2, compte Store absent, achat annulé/en attente/confirmé, acquittement, restauration, remboursement, changement de compte, perte de réseau après achat. Les tests CI n'ont effectué aucun achat réel ou Sandbox et ne démontrent ni la qualité OCR sur des étiquettes physiques ni les performances de la caméra. Traiter la signature Android exposée, configurer les produits et produire des archives de distribution signées avec les comptes autorisés restent des prérequis distincts.

## Captures des applications natives — qualification supplémentaire

État de ce complément après la [CI 47490442697](https://github.com/M4D135/ScanCam/actions/runs/47490442697) : **parcours Android exécuté, collecte de ses images à corriger ; captures iOS non exécutées après un échec du test StoreKit local**. Aucun PNG mobile exploitable n'a été récupéré à ce stade. Les résultats OCR ci-dessus restent les preuves déjà obtenues ; aucun succès visuel n'est déduit de la présence ou de l'exécution des nouveaux tests.

`NativeScreenshotsInstrumentedTest` (Android) et `NativeScreenshotTests` (iOS) ouvrent la véritable application, attendent son pont v2 et interrogent ses capacités et ses droits natifs. Ils saisissent sept matériels fictifs par les formulaires ordinaires, puis fournissent `examples/qr-demo.png` à l'importeur d'image réel, depuis leurs seules ressources de test. Ils n'écrivent pas directement l'inventaire dans `localStorage`, ne remplacent pas `ScanCamHost`, ne créent aucun droit et ne codent aucun prix. Une installation ayant déjà des matériels est refusée pour préserver son contenu ; une session avec droit Store acquis est également refusée, afin d'éviter une confusion avec un éventuel test StoreKit local précédent.

Chaque appareil parcourt les versions **française et anglaise** des écrans scanner, inventaire, fiche matériel et fichiers. Le scanner est capturé après import de l'image QR fictive, avec la caméra arrêtée. Un neuvième cliché présente le véritable sélecteur natif d'export Excel, en complément des huit écrans de l'application. Cette dernière image prouve sa présentation ; elle ne prouve pas une sauvegarde aboutie. Aucun paiement, restauration d'achat ou image de caméra physique n'est simulé pour ces captures.

Android utilise `UiAutomation.takeScreenshot()`. iOS synchronise des points d'arrêt de test avec `xcrun simctl io screenshot` ; les PNG viennent du système du simulateur, sans rendu HTML Chromium ni reconstruction d'une interface. Les dimensions et empreintes des PNG, le modèle, la version de l'OS, l'identifiant de l'application, l'empreinte du HTML et les réponses réelles du pont sont consignés dans `qa.json`. Aucun redimensionnement graphique n'est effectué.

### Android

Sur un émulateur CI neuf, par exemple `pixel_2` / API 34 / `google_apis` / x86_64, conserver la coupure réseau avant lancement et l'assertion existante :

```sh
cd android
./gradlew --no-daemon -PscancamUnsigned=true -PscancamStoreEdition=true \
  -Pandroid.testInstrumentationRunnerArguments.requireOffline=true \
  -Pandroid.testInstrumentationRunnerArguments.captureNativeScreenshots=true \
  connectedDebugAndroidTest
```

Le test écrit les captures dans `additionalTestOutputDir`, fourni par Gradle/UTP. Le runner les copie avant sa désinstallation automatique dans `android/app/build/outputs/connected_android_test_additional_output/debugAndroidTest/connected/<device>/native-screenshots/`. Ce répertoire hôte doit être conservé comme artefact ; un `adb pull` après le test depuis le dossier externe de l'application arrive après sa suppression. La [documentation Android de collecte des sorties de tests](https://developer.android.com/topic/performance/benchmarking/benchmarking-in-ci) décrit ce transport géré.

Le test ML Kit existant reste exécuté séparément par le même runner et conserve son rapport. Sans `captureNativeScreenshots=true`, le test de capture est ignoré ; ses ressources et son code restent dans l'APK d'instrumentation. Les captures portent sur l'application debug réelle, dont l'identifiant figure dans le rapport.

La première exécution de ce parcours, [CI 47490442697](https://github.com/M4D135/ScanCam/actions/runs/47490442697/job/145581721678), valide les deux tests instrumentés Android (ML Kit et parcours de captures ; zéro échec, erreur ou test ignoré). La collecte a ensuite échoué : les PNG se trouvaient dans le dossier externe de l'application, supprimé par UTP avant l'appel `adb pull`. Aucun PNG exploitable n'a donc été récupéré et aucune réussite visuelle n'est déduite de ce passage. Le test utilise désormais le répertoire géré ci-dessus ; la preuve visuelle attend sa nouvelle exécution.

### iPhone et iPad

Après génération du projet Xcode et du HTML embarqué, lancer le pilote sur des simulateurs dédiés disponibles, avec Xcode 26.2 sélectionné. Les labels sont libres ; les profils prévus sont iPhone 17 Pro, iPhone 17 Pro Max et iPad Pro 13 pouces. La résolution effectivement obtenue est lue dans chaque PNG.

```sh
python3 ios/scripts/capture-native-screenshots.py \
  --udid "$SIMULATOR_UDID" --label iphone-medium \
  --output artifacts/native-ios/iphone-medium
```

Répéter avec les labels `iphone-large` et `ipad13` et leurs UDID. Le pilote compile pour les tests, active uniquement `NativeScreenshotTests` dans une copie du fichier `.xctestrun`, et attend les points de capture. Le test utilise `XCTSkip` pendant un `xcodebuild test` ordinaire : aucune attente du pilote n'y est introduite. Les tests Swift/Vision ordinaires et leurs résultats restent distincts. Les ressources fictives, le JavaScript de conduite et la synchronisation sont exclusivement dans la cible `ScanCamTests` ; l'application de production ne reçoit aucun crochet de test.

Le pilote conserve le journal Xcode, le résultat `.xcresult`, le rapport du test et les PNG, y compris les éléments disponibles en cas d'échec. Les installations et dossiers de preuve doivent être frais pour chaque nouvelle qualification. Les validations accessibles avant CI sont les syntaxes JavaScript/Python et `git diff --check` ; le smoke DOM local n'a pas pu démarrer, le binaire Chromium étant absent et son téléchargement ayant été refusé par l'environnement.

Dans la [première CI de ce parcours iOS](https://github.com/M4D135/ScanCam/actions/runs/47490442697/job/145581721685), la cible de tests compile avec Xcode 26.2. Les dix tests précédents, dont Vision réel, réussissent ; `NativeScreenshotTests` est correctement ignoré pendant le passage ordinaire. Le nouveau test StoreKit local dépasse ensuite son attente d'achat de vingt secondes. Cette erreur arrête le job avant le lancement du pilote de captures et du build Release ; elle n'est pas présentée comme une validation Store ni comme un résultat visuel iOS. Le log et le `.xcresult` de cet échec sont conservés dans l'artefact de la CI.

## Achat iOS avec StoreKit Testing local

`StoreKitIntegrationTests` exerce le service de production `NativePurchases`
avec `SKTestSession` et le produit non consommable de
`ScanCamTests/Fixtures/ScanCamLocal.storekit`. Le fichier appartient uniquement
au bundle de tests ; son libellé et son prix fictifs ne configurent aucun
produit App Store Connect. Aucun compte de magasin ni paiement réel n'est
nécessaire pour ce mode de test Apple.

La séquence contrôle la découverte, l'achat vérifié et terminé, une nouvelle
instance du service, la restauration explicite sans seconde transaction,
puis le remboursement local et l'événement de révocation. Elle vérifie
l'environnement `.xcode`, borne les attentes et nettoie les transactions
même en cas d'échec. La CI désactive le parallélisme des tests iOS, car cette
session StoreKit de test est partagée. Les parcours de capture refusent un
droit Store acquis afin de conserver leur état de découverte explicite.

**Premier résultat, CI 5 :** compilation et lecture du catalogue local réussies ;
l'appel d'achat n'a pas rendu son résultat dans la borne de 20 secondes.
Restauration et révocation ne sont pas encore atteintes. Les traces ajoutées
relèvent les états réels du service, de la scène et de la session ; l'appel
d'achat et la borne restent inchangés. La nouvelle CI exécute ce test dans une
étape distincte après les captures, avec son propre journal, et un échec reste
bloquant pour le job. Ce contrôle ne qualifie pas le
catalogue réel, les reçus de la sandbox Apple, le prix France ou une
restauration entre appareils. Apple distingue ces environnements dans sa
[documentation de test des achats](https://developer.apple.com/documentation/storekit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox),
consultée le 5 décembre 2026.

## Sources officielles consultées le 4 décembre 2026

- [Play Billing : intégration](https://developer.android.com/google/play/billing/integrate), [notes de version](https://developer.android.com/google/play/billing/release-notes), [validation et acquittement](https://developer.android.com/google/play/billing/security).
- [API Purchase](https://developer.android.com/reference/com/android/billingclient/api/Purchase), [offres de produit ponctuel](https://developer.android.com/reference/com/android/billingclient/api/ProductDetails.OneTimePurchaseOfferDetails).
- [ML Kit : modèle embarqué et intégration](https://developers.google.com/ml-kit/vision/text-recognition/v2/android), [conditions et confidentialité](https://developers.google.com/ml-kit/terms).
- [Vision : reconnaissance de texte](https://developer.apple.com/documentation/vision/vnrecognizetextrequest), [correction linguistique](https://developer.apple.com/documentation/vision/vnrecognizetextrequest/useslanguagecorrection).
- [StoreKit : droits actuels](https://developer.apple.com/documentation/storekit/transaction/currententitlements), [mises à jour de transaction](https://developer.apple.com/documentation/storekit/transaction/updates), [restauration explicite](https://developer.apple.com/documentation/storekit/appstore/sync()).
- [WebKit : noms des enregistrements de données](https://developer.apple.com/documentation/webkit/wkwebsitedatarecord/displayname).
- [AndroidX Test : versions stables](https://developer.android.com/jetpack/androidx/releases/test), [AndroidJUnitRunner](https://developer.android.com/training/testing/instrumented-tests/androidx-test-libraries/runner), [licence Android SDK](https://developer.android.com/studio/terms.html).
- [Apple : SDK minimum depuis le 28 avril 2026](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/), [versions Xcode et SDK](https://developer.apple.com/xcode/system-requirements).
