# ScanCam 1.8.0 — confidentialité / privacy

**Projet de politique, 4 décembre 2026.** Ce texte décrit le candidat développé. Avant publication, l’éditeur doit confirmer son identité légale, un contact effectif pour la confidentialité et le support, ainsi que l’URL publique de cette politique. Aucun nom légal, email ou hébergement de politique n’a été inventé. Le [dépôt du projet](https://github.com/M4D135/ScanCam) est une référence de source, pas un contact légal désigné. Les déclarations des consoles restent à valider sur les binaires effectivement distribués.

## Français

### Données d’inventaire et images

ScanCam lit des codes et du texte d’étiquettes pour constituer un inventaire local. Les images de caméra et les images choisies sont traitées sur l’appareil ; l’application ne les envoie pas à un serveur d’inventaire et n’en conserve pas une copie permanente. Le fichier image original reste à l’endroit où vous l’avez choisi. Le texte OCR que vous confirmez peut être enregistré dans une fiche, avec les codes, séries, références, contexte, notes, dates et corrections.

Les listes, le journal et les préférences sont conservés dans le stockage du navigateur ou de l’application lorsque la mémorisation est activée. Elle est active par défaut dans les hôtes natifs. ScanCam ne crée pas de compte personnel ni de synchronisation d’inventaire entre appareils et ne contient pas de publicité. Le dépôt ne contient pas de service de collecte de ces inventaires par l’éditeur.

### Communications des composants

| Composant | Traitement et communications |
| --- | --- |
| Lecteur web embarqué | Images et décodage local, sans API distante de lecture. Charger le site hébergé ou télécharger l’application nécessite un accès au service d’hébergement concerné. Ouvrir volontairement un lien quitte le lecteur pour le navigateur système. |
| OCR Android : Google ML Kit | Les images, le texte fourni et les résultats de reconnaissance restent sur l’appareil selon les [conditions ML Kit](https://developers.google.com/ml-kit/terms). Le modèle latin est embarqué. Le SDK peut néanmoins communiquer avec Google pour son fonctionnement, ses correctifs et ses métriques. |
| Métriques ML Kit | Google décrit notamment les informations d’appareil/application, identifiants par installation, latence, configuration, tailles des entrées/sorties, versions, événements et erreurs pour le diagnostic et l’analyse d’utilisation. Ces métadonnées ne sont pas le contenu reconnu. Voir la [déclaration officielle du SDK](https://developers.google.com/ml-kit/android-data-disclosure). |
| OCR iOS / Windows | Reconnaissance avec Vision / Windows.Media.Ocr sur l’appareil ; aucun service OCR cloud propre à ScanCam. Sur Windows, le système doit disposer de la langue OCR nécessaire. |
| Achats natifs | Google Play, Apple et Microsoft gèrent leurs comptes, la transaction et les droits. ScanCam reçoit des informations de produit et des droits/reçus nécessaires à la vérification et à la restauration ; son code ne demande pas les coordonnées de carte bancaire. Ces échanges utilisent les services du magasin. |
| Système et moteur web | Les mises à jour et diagnostics éventuels d’Android System WebView, WebKit, WebView2 et des systèmes relèvent de ces composants et de leurs réglages. Le caractère local de l’inventaire ne signifie pas que l’ensemble de l’appareil reste sans réseau. |

La déclaration ML Kit précise que ses métriques sont chiffrées en transit par HTTPS ; cela ne signifie pas que les fichiers d’inventaire exportés sont chiffrés. Le candidat ne propose pas de réglage garantissant la désactivation de toute télémétrie du SDK. La vérification réseau des binaires finaux reste à effectuer.

### Exports, sauvegardes et accès

CSV, XLSX et JSON sont écrits seulement à votre demande. Le sélecteur système peut proposer un emplacement local ou un fournisseur cloud. Un partage transmet le fichier à la destination que vous choisissez ; ses règles de conservation s’appliquent ensuite. Les hôtes mobiles utilisent des fichiers temporaires privés d’export et nettoient les fichiers anciens de plus de 24 heures à un lancement ultérieur. La copie place le contenu dans le presse-papiers du système, accessible selon les règles de ce système. ScanCam ne peut pas effacer les copies externes.

L’application demande la caméra pour la capture. La saisie manuelle et l’ouverture de fichiers restent disponibles sans caméra. Les sélecteurs natifs donnent accès aux fichiers choisis. L’audit du manifeste Android réellement fusionné du candidat confirme caméra, vibrations, Internet, état du réseau, facturation Play et permission interne AndroidX de réception non exportée. La preuve est décrite dans [VALIDATION.md](VALIDATION.md) et [NATIVE.md](NATIVE.md). Ce contrôle ne mesure pas les communications effectives des SDK ; l’analyse réseau et les déclarations du paquet signé final restent à effectuer avant distribution.

### Conservation et suppression

Supprimer un code d’une liste ne l’efface pas du journal ; vider le journal est une action distincte. Le journal conserve normalement 1 000 lectures. Des données restaurées plus volumineuses sont préservées jusqu’à suppression explicite, dans les limites du stockage disponible.

La migration et la récupération gardent des copies locales d’origine pour prévenir les pertes. Désactiver la mémorisation supprime la copie active et les anciens historiques, mais **ne supprime pas les copies de récupération**. Pour retirer l’ensemble des données locales, utilisez l’effacement des données du site ou de l’application proposé par votre système, en vérifiant auparavant vos sauvegardes. Une désinstallation, un nettoyage du navigateur ou un changement de profil peuvent perdre l’accès aux données ; ils ne suppriment pas les exports ni les sauvegardes conservés ailleurs. Les sauvegardes/transferts du système peuvent dépendre de l’appareil et de ses réglages ; ScanCam ne fournit pas son propre cloud.

Les droits vérifiés sont conservés par les mécanismes natifs afin de permettre l’usage hors connexion quand le magasin le permet. Ils ne sont pas inclus dans le JSON d’inventaire. La suppression des données locales n’annule pas une transaction du magasin. Pour un reçu, un remboursement ou la suppression des données d’un compte de magasin, utilisez les moyens du fournisseur concerné. Les durées de conservation chez ces fournisseurs ne sont pas fixées par ScanCam.

### Avant mise en ligne de cette politique

L’éditeur doit fournir le contact de confidentialité, confirmer les destinataires et finaliser les informations requises pour les territoires de distribution. La présence de traitement local ne suffit pas à déclarer « aucune donnée collectée ». Les formulaires doivent refléter les SDK et les communications de l’édition distribuée. Voir [Google Play — données utilisateur](https://support.google.com/googleplay/android-developer/answer/18265346) et [Apple — déclarations de confidentialité](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/).

## English

**Draft policy, 4 December 2026.** The legal publisher, an effective privacy/support contact and a public policy URL must be confirmed before publication. None has been invented. The [project repository](https://github.com/M4D135/ScanCam) identifies the source project; it is not a designated legal contact. Store disclosures must be checked against the binaries actually distributed.

### Inventory and images

ScanCam processes camera frames and selected images on the device to read codes or label text. It does not send them to an inventory server or save a permanent image copy. Your original selected image stays in its original location. OCR text you confirm can be saved with the record’s codes, serials, references, context, notes, dates and corrections.

Lists, the journal and preferences use browser/app storage when remembering data is enabled, which is the native default. There is no ScanCam account, inventory synchronization service or advertising. The project includes no publisher-operated inventory collection service.

### Native components and network traffic

The bundled web reader decodes locally without a remote reading API. Accessing a hosted page, downloading the app or intentionally opening a link uses the relevant hosting or browser service.

Android OCR uses bundled Google ML Kit. Its [terms](https://developers.google.com/ml-kit/terms) state that image/text inputs and recognition results remain on the device. Its SDK can still contact Google for operation, updates and metrics. The [SDK disclosure](https://developers.google.com/ml-kit/android-data-disclosure) includes device/app details, per-installation identifiers, latency, API configuration, input/output sizes, versions, events and errors for diagnostics and usage analytics. These are metadata, not recognized content. Google describes HTTPS protection in transit for those metrics. ScanCam has no setting guaranteeing that all SDK telemetry is disabled; final binary network verification is pending.

iOS Vision and Windows.Media.Ocr perform recognition on the device, with no ScanCam OCR cloud. Windows requires the relevant OCR language. Google Play, Apple and Microsoft handle store accounts, payment and licensing. ScanCam receives product/entitlement or receipt information for verification and restoration; its code does not request payment-card details. Store operations use those providers’ services. Web engines and operating systems may separately communicate for updates or diagnostics according to their settings.

### Files, permissions and retention

Exports and backups are created on request. The system picker may offer local storage or a cloud provider. Sharing hands the file to your chosen destination, and copying uses the system clipboard. Mobile hosts use private temporary export files and clean files older than 24 hours at a later launch. ScanCam cannot delete external copies and does not encrypt exported inventory files.

Camera permission is needed for capture; manual entry and selected files remain available without it. Native pickers grant access to chosen files. The candidate's actual merged Android manifest has been checked: camera, vibration, Internet, network state, Play billing and an internal AndroidX permission for non-exported receivers are present. Evidence is recorded in [VALIDATION.md](VALIDATION.md) and [NATIVE.md](NATIVE.md). This does not measure SDK traffic; network analysis and disclosures for the final signed package remain required before distribution.

Deleting a list entry does not delete the journal entry; clearing the journal is separate. Its ordinary limit is 1,000 reads, but larger restored data is preserved until explicitly removed, subject to storage capacity. Local migration/recovery copies protect against data loss. Turning off remembering removes active saved data and old histories, **but keeps recovery copies**. Use the system’s site/app-data clearing controls to remove all local data after checking your backups. Uninstallation, browser cleanup or profile changes may lose access to data; they do not erase exported files or backups elsewhere. Operating-system backup/transfer behavior depends on the device and its settings.

Native verified rights are retained to support offline use where available. They are excluded from inventory JSON. Clearing local data does not cancel a store transaction. Use the relevant store’s channels for receipts, refunds or store-account privacy requests. ScanCam does not determine those providers’ retention periods.

Before publishing this policy, supply the publisher’s privacy contact and complete the disclosures applicable to the selected territories and actual SDKs. Do not equate on-device processing with “no data collected”. See [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/18265346) and [Apple privacy declarations](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/).

## Références techniques / technical references

Sources officielles consultées le 4 décembre 2026 : [ML Kit modèle embarqué](https://developers.google.com/ml-kit/vision/text-recognition/v2/android), [Vision](https://developer.apple.com/documentation/vision/vnrecognizetextrequest), [Windows OCR](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr), [Play Billing](https://developer.android.com/google/play/billing/integrate), [StoreKit droits](https://developer.apple.com/documentation/storekit/transaction/currententitlements), [Microsoft licences hors ligne](https://learn.microsoft.com/en-us/uwp/api/windows.services.store.storecontext.getapplicenseasync). Détails du candidat : [DATA-FILES.md](DATA-FILES.md), [NATIVE.md](NATIVE.md), [WINDOWS.md](WINDOWS.md).
