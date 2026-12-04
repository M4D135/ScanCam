# ScanCam 1.8.0 — préparation des magasins

État au **4 décembre 2026**, branche de travail `work/scancam-commercial-2-99`. Le code applicatif final testé est `3f1793cf21f14fcb68a9ee04d3d2de01129dc55c` ; les commits documentaires suivants consignent ses résultats sans changer les binaires. Ce dossier prépare un candidat ; il ne signifie ni publication, ni validation par un magasin. Les références complètes et résultats sont dans [VALIDATION.md](VALIDATION.md).

## Produit et offre

| Sujet | Décision du candidat |
| --- | --- |
| Web et éditions natives gratuites | Le fichier HTML reste gratuit. Les anciennes installations gratuites reconnues conservent un droit hérité, distinct d’un achat. |
| Nouvelle installation native Store | Découverte : **1 liste et 30 codes distincts stockés simultanément**. Relire le même code dans sa liste ne prend pas une place ; supprimer une entrée libère sa place. |
| Déblocage | Un achat permanent non consommable par magasin ; aucun abonnement, publicité ou compte ScanCam. Un compte du magasin peut être nécessaire pour payer/restaurer. |
| Prix | **Cible France : 2,99 €**, à configurer dans chaque console. Aucun produit ni prix en ligne n’a été vérifié. L’application affiche le prix localisé renvoyé par le magasin. |
| Accès aux données | Consultation, copie, exports et restauration restent accessibles après quota, perte de connexion, annulation ou révocation. Restaurer au-delà du quota ne supprime pas les données ; les nouveaux ajouts sont limités. |
| Capacité ordinaire après déblocage, ou édition gratuite | 100 listes, 2 000 codes distincts par liste, journal des 1 000 dernières lectures. Les données restaurées au-delà de ces plafonds, journal compris, sont conservées sans troncature. Pas de promesse « illimité ». |
| Inventaire | Série, référence, état, emplacement, type de matériel, note et traçabilité des corrections. Le compteur mesure des lectures, pas une quantité de matériel. |
| Fichiers | CSV d’échange, XLSX avec identifiants en cellules texte, JSON de sauvegarde complète. Une sauvegarde de données ne transporte pas un droit d’achat. |

## Niveau de preuve

« Développé » signifie que le code existe ; « construit » signifie qu’un outil a produit le binaire ; « qualifié » exige l’essai sur la cible annoncée. Un service de magasin simulé ne valide pas un achat natif.

| Cible | Développé | Construit / contrôlé | Appareil physique | Achats natifs | Distribution signée |
| --- | --- | --- | --- | --- | --- |
| HTML partagé | Inventaire, fichiers, règles de découverte, parcours FR/EN essentiels | 181 tests réussis, 1 ignoré ; 31 contrôles Chromium réussis, XLSX rouvert indépendamment ; HTML et packs construits | À qualifier selon navigateur/caméra | Sans achat web | Fichier autonome, aucun déploiement effectué |
| Android | WebView, ML Kit embarqué, fichiers, Play Billing | CI finale réussie : unitaires, lint, APK debug, APK/AAB non signés, audit manifestes/signatures et 1 test réel ML Kit en émulateur hors ligne dès le premier lancement | Non qualifié | Non exercés avec Play | APK debug signé de développement, identifiant distinct ; diffusion de production bloquée par la signature historique et la configuration Play |
| iPhone / iPad | WKWebView, Vision, fichiers, StoreKit 2 | CI 4 réussie avec Xcode 26.2 et SDK 26.2 : 10 tests, dont Vision réel, build appareil non signé et archives ; SDK et version revérifiés dans l'IPA | Non qualifiés | Non exercés en sandbox Apple | Équipe, profils et association App Store Connect manquants ; le minimum SDK Apple est satisfait |
| Windows | WPF/WebView2, fichiers, Windows OCR conditionnel, StoreContext | CI Windows finale réussie ; 46 contrôles du protocole ; deux ZIPs x64 finaux reconstruits, rouverts et contrôlés avec le HTML final | Application non exécutée sur appareil Windows | Non exercés dans Microsoft Store | MSIX non produit : identité réelle absente |

La CI commerciale prépare des **artefacts**, sans release ni publication. Le ZIP Windows `store` est une prévisualisation de découverte : sans association réelle, les achats restent indisponibles. L’OCR Windows exige une identité de paquet et une langue OCR installée ; il est indisponible dans le ZIP portable. Voir [NATIVE.md](NATIVE.md), [WINDOWS.md](WINDOWS.md) et [DATA-FILES.md](DATA-FILES.md).

**Statut commun : développé et construit, avec les essais logiciels ci-dessus.
Pas encore qualifié sur appareil, achats non validés, pas prêt à soumettre, non publié.**

## Éléments à fournir ou à qualifier avant soumission

| Périmètre | Travail restant concret |
| --- | --- |
| Android | Appliquer le [plan concret de remédiation de signature](SIGNING-REMEDIATION.md) : inventaire des certificats/versions, distinction clé d’envoi et clé d’application Play, continuité APK et anciens appareils, sauvegarde et recette de migration. Aucune rotation ni suppression d’historique réalisée. Utiliser la CI candidate sans la clé exposée ; fournir association Play, produit réel et clé publique de vérification des achats. |
| Apple | Fournir l’équipe autorisée, la fiche App Store Connect et le produit non consommable ; construire et signer par le circuit Apple. Tester iPhone **et iPad**, achats sandbox, restauration et mise à jour. Une IPA non signée n’est pas un livrable TestFlight. |
| Microsoft | Fournir IdentityName, Publisher, PublisherDisplayName et identifiant réel du complément durable ; produire le MSIX, tester son installation, Windows OCR et les droits du Store. Ne pas inventer une identité pour débloquer le packaging. |
| Tous magasins | Confirmer l’éditeur légal et le contact de support/confidentialité, publier une politique à une URL accessible, renseigner catégories/âge/territoires/prix et déclarations de données. Le seul site de projet confirmé ici est le [dépôt ScanCam](https://github.com/M4D135/ScanCam) ; aucun email ni service de support n’a été inventé. |
| Qualification | Caméra réelle, reprise après arrière-plan, autonomie, OCR sur étiquettes représentatives, stockage plein/interrompu, exports ouverts dans Excel, restauration, annulation/attente/remboursement d’achat, mode hors ligne et mise à jour depuis une version gratuite. Consigner matériel, OS, build et résultat. |

Les formulaires de confidentialité doivent tenir compte des SDK : le traitement OCR ML Kit des images et résultats est local, mais son SDK transmet des métriques d’utilisation et de performance. Ne pas sélectionner globalement « aucune donnée collectée » par déduction du seul traitement local. Voir [PRIVACY.md](PRIVACY.md) et les [indications Google](https://developers.google.com/ml-kit/android-data-disclosure).

## Visuels préparés et captures restantes

Le dossier [store-assets](store-assets/README.md) contient **14 PNG contrôlés**,
leur provenance, leurs empreintes et le générateur déterministe : icône Apple
1024 identique à l'original, icône Google Play 512, bannières FR/EN 1024 × 500,
bases et variantes d'échelle Microsoft, vignette Store 300. Il reprend l'identité
existante sans réinterprétation du symbole. Les visuels Microsoft sont préparés
pour intégration ; ce sont des dérivés de l'icône, pas des extractions d'un MSIX.

La qualification Chromium fournit **13 captures** (scanner, inventaire, fiche et
fichiers aux tailles iPhone/Android/Windows, plus le parcours anglais en thème
clair). Le rapport les marque explicitement comme utilisant des services natifs
simulés. Les séries natives FR/EN et les tailles iPhone moyenne/iPad restent à produire.

Les images de QA du HTML partagé, même aux bonnes dimensions, utilisent des services simulés. Elles servent à relire l’interface et les traductions ; elles ne prouvent ni rendu natif, ni OCR, ni paiement. Avant soumission, capturer le binaire qualifié sur appareil ou environnement natif accepté, avec données fictives et état exact de l’édition. Reprendre les icônes existantes ; aucune nouvelle identité graphique n’est prévue.

| Destination | Dimensions retenues | Format / état |
| --- | --- | --- |
| iPhone, Dynamic Island grand | **1320 × 2868** portrait | Taille acceptée par Apple ; capturer la version native FR/EN. |
| iPhone, Dynamic Island moyen | **1206 × 2622** portrait | Prévoir aussi cette série : la documentation Apple actuelle demande au moins une capture de taille moyenne. |
| iPad 13 pouces | **2064 × 2752** portrait | Série nécessaire puisque la cible iPad est activée ; captures manquantes. |
| Android téléphone | **1080 × 1920** portrait | PNG/JPEG, cible 9:16 conforme ; préparer 4 captures dans la plage autorisée de 2 à 8. |
| Google Play, icône / bannière | **512 × 512** / **1024 × 500** | Préparées : icône PNG 32 bits ≤1 024 Ko et bannières FR/EN PNG 24 bits sans alpha, sans badge de prix. |
| Windows desktop | **1366 × 768** paysage | PNG ≤50 Mo ; préparer 4 captures natives. Le minimum officiel est une capture, jusqu’à 10. |

Séquence proposée : scanner avec exemple fictif ; liste d’inventaire ; fiche et correction de série ; export/sauvegarde. Les légendes FR/EN sont fournies dans les fiches. Ne pas représenter un achat réussi ou un prix comme réel sans capture du magasin de test identifié.

Sources officielles consultées le 4 décembre 2026 : [Apple — dimensions](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [Google Play — visuels et description courte](https://support.google.com/googleplay/android-developer/answer/9866151), [Microsoft — captures](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images), [Apple — support et métadonnées](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), [Google Play — données et confidentialité](https://support.google.com/googleplay/android-developer/answer/18265346).

## Dossier éditorial

- [Fiche française](STORE-LISTINGS-FR.md) et [English listing](STORE-LISTINGS-EN.md) : textes prêts à relire, sans assertion de publication.
- [Confidentialité FR/EN](PRIVACY.md) : traitement local, SDK, magasins et conservation ; identité/contact à compléter avant mise en ligne.
- [Aide et FAQ FR/EN](HELP-FAQ.md) : découverte, fichiers, récupération, OCR et problèmes courants.
- [Notes de revue FR/EN](REVIEW-NOTES.md) : parcours reproductibles et conditions de test des achats.
