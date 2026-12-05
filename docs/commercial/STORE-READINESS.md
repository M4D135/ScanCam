# ScanCam 1.8.0 — préparation des magasins

État au **5 décembre 2026**, branche de travail `work/scancam-commercial-2-99`. Le HTML partagé actuel est celui du commit `b1d43408c48bca65c635dfc6a5055c7925247cc3`, vérifié côté web par CI13 ; la qualification native et ses correctifs sont suivis séparément. Chaque preuve indique le commit effectivement exécuté. Ce dossier prépare un candidat ; il ne signifie ni publication, ni validation par un magasin. Les références complètes et résultats sont dans [VALIDATION.md](VALIDATION.md).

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
| HTML partagé | Inventaire, fichiers, règles de découverte, parcours FR/EN essentiels | 181 tests réussis, 1 ignoré ; 32 contrôles Chromium réussis, XLSX rouvert indépendamment ; HTML et packs construits | À qualifier selon navigateur/caméra | Sans achat web | Fichier autonome, aucun déploiement effectué |
| Android | WebView, ML Kit embarqué, fichiers, Play Billing | Unitaires, lint, APK debug et APK/AAB non signés, audit manifestes/signatures, vrai ML Kit hors ligne et captures WebView exercés ; résultat du dernier passage dans NATIVE.md | Non qualifié | Non exercés avec Play | APK debug signé de développement, identifiant distinct ; diffusion de production bloquée par la signature historique et la configuration Play |
| iPhone / iPad | WKWebView, Vision, fichiers, StoreKit 2 | Xcode et SDK 26.2, suite Swift, vrai Vision, captures WKWebView et build appareil non signé exercés ; les réussites antérieures et les échecs de répétition sont distingués dans NATIVE.md | Non qualifiés | Achat, restauration et remboursement simulé réussis avec le service natif en StoreKit local CI13/14/15 ; diagnostic CI12 et messages SDK de nettoyage conservés, causes précises non établies. Sandbox Apple non exercée | Équipe, profils et association App Store Connect manquants ; le minimum SDK Apple est satisfait |
| Windows | WPF/WebView2, fichiers, Windows OCR conditionnel, StoreContext | 46 contrôles du protocole par édition ; deux ZIPs x64 construits. CI16 : huit parcours réels réussis par édition, dont annulation du dialogue, export JSON à la destination demandée, relecture et persistance après relancement ; preuves dans WINDOWS.md | Pas de recette caméra ou de poste physique | Non exercés dans Microsoft Store | MSIX non produit : identité réelle absente |

La CI commerciale prépare des **artefacts**, sans release ni publication. Le ZIP Windows `store` est une prévisualisation de découverte : sans association réelle, les achats restent indisponibles. L’OCR Windows exige une identité de paquet et une langue OCR installée ; il est indisponible dans le ZIP portable. Voir [NATIVE.md](NATIVE.md), [WINDOWS.md](WINDOWS.md) et [DATA-FILES.md](DATA-FILES.md).

**Statut commun : candidat développé, avec les constructions et essais logiciels
documentés par plateforme. La recette physique et les achats dans les magasins
réels restent nécessaires avant soumission. Aucune publication effectuée.**

## Éléments à fournir ou à qualifier avant soumission

| Périmètre | Travail restant concret |
| --- | --- |
| Android | L'[inventaire public des certificats et versions](ANDROID-DISTRIBUTION-INVENTORY.md) est réalisé. Compléter le [plan de remédiation de signature](SIGNING-REMEDIATION.md) par l'état réel de Play : distinguer clé d'envoi et clé d'application, vérifier continuité APK et anciens appareils, sauvegarde et migration. Aucun certificat de console fourni et aucun état Play déduit. Aucune rotation ni suppression d'historique réalisée. La CI candidate n'emploie pas la clé exposée ; association Play, produit réel et clé publique de vérification des achats restent nécessaires. |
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
simulés. La poursuite a aussi produit les séries des vrais hôtes mobiles FR/EN,
aux quatre tailles ci-dessous. Le relevé [NATIVE.md](NATIVE.md) indique leur
provenance et le dernier lot visuellement validé ; une image créée par le pilote
mais montrant un sélecteur incomplet n'est pas déclarée conforme.

Le dossier distinct **`ScanCam-1.8.0-captures-natives.zip`** rassemble maintenant
**36 PNG originaux relus** : neuf vues par cible, avec quatre rapports CI
inchangés, quatre manifestes de provenance, un README et les empreintes.
Android, iPhone moyen et iPad proviennent de CI13 ; le grand iPhone de CI14.
Les quatre lots embarquent le même HTML `143e900c…c49e` ; les sources produit
et le pilote mobile n'ont pas changé entre ces deux commits. L'archive mesure
**13 358 902 octets**, SHA-256
`ba3512f7e4a0706029b4d7b989f9a449a4416dee4429e15bddecefd6aa87f747`.
Les captures ont gardé leurs pixels et dimensions d'origine. Les sélecteurs
incomplets grand iPhone CI13 et moyen iPhone CI15 et l'échec XCTest du moyen iPhone CI14 restent
documentés dans NATIVE ; ils ne sont pas inclus comme preuves validées. Le
dossier atteste les quatre passages retenus, pas une réussite systématique.
Ces images montrent la présentation de l'enregistrement, sans action sur Save.

Les images de QA du HTML partagé, même aux bonnes dimensions, utilisent des services simulés. Elles servent à relire l’interface et les traductions ; elles ne prouvent ni rendu natif, ni OCR, ni paiement. Avant soumission, capturer le binaire qualifié sur appareil ou environnement natif accepté, avec données fictives et état exact de l’édition. Reprendre les icônes existantes ; aucune nouvelle identité graphique n’est prévue.

| Destination | Dimensions retenues | Format / état |
| --- | --- | --- |
| iPhone, Dynamic Island grand | **1320 × 2868** portrait | Série WKWebView native FR/EN produite ; version exacte et revue dans NATIVE.md. |
| iPhone, Dynamic Island moyen | **1206 × 2622** portrait | Série WKWebView native FR/EN produite ; conserver cette taille demandée par la documentation Apple actuelle. |
| iPad 13 pouces | **2064 × 2752** portrait | Série WKWebView native FR/EN produite puisque la cible iPad est activée. |
| Android téléphone | **1080 × 1920** portrait | Série WebView native FR/EN produite ; choisir les 4 vues applicatives par langue pour la fiche, dans la plage autorisée de 2 à 8. |
| Google Play, icône / bannière | **512 × 512** / **1024 × 500** | Préparées : icône PNG 32 bits ≤1 024 Ko et bannières FR/EN PNG 24 bits sans alpha, sans badge de prix. |
| Windows desktop | **1366 × 768** paysage, cible de préparation | PNG ≤50 Mo ; les captures QA natives doivent être complètes et conserver leurs dimensions réellement obtenues. Le minimum officiel est une capture, jusqu’à 10. |

Séquence proposée : scanner avec exemple fictif ; liste d’inventaire ; fiche et correction de série ; export/sauvegarde. Les légendes FR/EN sont fournies dans les fiches. Ne pas représenter un achat réussi ou un prix comme réel sans capture du magasin de test identifié.

Sources officielles consultées le 4 décembre 2026 : [Apple — dimensions](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [Google Play — visuels et description courte](https://support.google.com/googleplay/android-developer/answer/9866151), [Microsoft — captures](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images), [Apple — support et métadonnées](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), [Google Play — données et confidentialité](https://support.google.com/googleplay/android-developer/answer/18265346).

## Dossier éditorial

- [Fiche française](STORE-LISTINGS-FR.md) et [English listing](STORE-LISTINGS-EN.md) : textes prêts à relire, sans assertion de publication.
- [Confidentialité FR/EN](PRIVACY.md) : traitement local, SDK, magasins et conservation ; identité/contact à compléter avant mise en ligne.
- [Aide et FAQ FR/EN](HELP-FAQ.md) : découverte, fichiers, récupération, OCR et problèmes courants.
- [Notes de revue FR/EN](REVIEW-NOTES.md) : parcours reproductibles et conditions de test des achats.
