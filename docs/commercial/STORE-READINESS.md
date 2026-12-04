# ScanCam 1.8.0 — préparation des magasins

État au **4 décembre 2026**, branche de travail `work/scancam-commercial-2-99`, sauvegardée à distance au commit `4eaeab70` avant les corrections en cours. Ce dossier prépare un candidat ; il ne signifie ni publication, ni validation par un magasin. Les références complètes du code et les résultats des exécutions sont consignés dans [VALIDATION.md](VALIDATION.md).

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
| HTML partagé | Inventaire, fichiers, règles de découverte, parcours FR/EN essentiels | Premier job CI web réussi ; parcours navigateur complémentaires en intégration. Résultats datés dans VALIDATION | À qualifier selon navigateur/caméra | Sans achat web | Fichier autonome, aucun déploiement effectué |
| Android | WebView, ML Kit embarqué, fichiers, Play Billing | Première compilation CI en échec, correction en cours ; aucun build candidat réussi encore confirmé | Non qualifié | Non exercés avec Play | Bloquée par le traitement de la signature historique et la configuration Play |
| iPhone / iPad | WKWebView, Vision, fichiers, StoreKit 2 | Première CI Xcode réussie : tests Swift en simulateur, build appareil non signé et archives ; nouveau test Vision à exécuter | Non qualifiés | Non exercés en sandbox Apple | Équipe, profils et association App Store Connect manquants |
| Windows | WPF/WebView2, fichiers, Windows OCR conditionnel, StoreContext | Compilation croisée x64 sous Linux puis premier job CI Windows réussis ; 46 contrôles du protocole réussis. Archives finales à reconstruire après intégration du HTML | Application non exécutée sur appareil Windows | Non exercés dans Microsoft Store | MSIX non produit : identité réelle absente |

La CI commerciale prépare des **artefacts**, sans release ni publication. Le ZIP Windows `store` est une prévisualisation de découverte : sans association réelle, les achats restent indisponibles. L’OCR Windows exige une identité de paquet et une langue OCR installée ; il est indisponible dans le ZIP portable. Voir [NATIVE.md](NATIVE.md), [WINDOWS.md](WINDOWS.md) et [DATA-FILES.md](DATA-FILES.md).

## Éléments à fournir ou à qualifier avant soumission

| Périmètre | Travail restant concret |
| --- | --- |
| Android | Résoudre la continuité de signature après l’exposition constatée du matériel de signature historique dans le dépôt public ; aucune rotation ni suppression d’historique n’a été réalisée. Utiliser la CI candidate sans cette clé. Fournir l’association Play, le produit non consommable réel et la clé publique de vérification ; tester installation/mise à jour et achats de test. |
| Apple | Fournir l’équipe autorisée, la fiche App Store Connect et le produit non consommable ; construire et signer par le circuit Apple. Tester iPhone **et iPad**, achats sandbox, restauration et mise à jour. Une IPA non signée n’est pas un livrable TestFlight. |
| Microsoft | Fournir IdentityName, Publisher, PublisherDisplayName et identifiant réel du complément durable ; produire le MSIX, tester son installation, Windows OCR et les droits du Store. Ne pas inventer une identité pour débloquer le packaging. |
| Tous magasins | Confirmer l’éditeur légal et le contact de support/confidentialité, publier une politique à une URL accessible, renseigner catégories/âge/territoires/prix et déclarations de données. Le seul site de projet confirmé ici est le [dépôt ScanCam](https://github.com/M4D135/ScanCam) ; aucun email ni service de support n’a été inventé. |
| Qualification | Caméra réelle, reprise après arrière-plan, autonomie, OCR sur étiquettes représentatives, stockage plein/interrompu, exports ouverts dans Excel, restauration, annulation/attente/remboursement d’achat, mode hors ligne et mise à jour depuis une version gratuite. Consigner matériel, OS, build et résultat. |

Les formulaires de confidentialité doivent tenir compte des SDK : le traitement OCR ML Kit des images et résultats est local, mais son SDK transmet des métriques d’utilisation et de performance. Ne pas sélectionner globalement « aucune donnée collectée » par déduction du seul traitement local. Voir [PRIVACY.md](PRIVACY.md) et les [indications Google](https://developers.google.com/ml-kit/android-data-disclosure).

## Captures et visuels à préparer

Les images de QA du HTML partagé, même aux bonnes dimensions, utilisent des services simulés. Elles servent à relire l’interface et les traductions ; elles ne prouvent ni rendu natif, ni OCR, ni paiement. Avant soumission, capturer le binaire qualifié sur appareil ou environnement natif accepté, avec données fictives et état exact de l’édition. Reprendre les icônes existantes ; aucune nouvelle identité graphique n’est prévue.

| Destination | Dimensions retenues | Format / état |
| --- | --- | --- |
| iPhone, Dynamic Island grand | **1320 × 2868** portrait | Taille acceptée par Apple ; capturer la version native FR/EN. |
| iPhone, Dynamic Island moyen | **1206 × 2622** portrait | Prévoir aussi cette série : la documentation Apple actuelle demande au moins une capture de taille moyenne. |
| iPad 13 pouces | **2064 × 2752** portrait | Série nécessaire puisque la cible iPad est activée ; captures manquantes. |
| Android téléphone | **1080 × 1920** portrait | PNG/JPEG, cible 9:16 conforme ; préparer 4 captures dans la plage autorisée de 2 à 8. |
| Google Play, icône / bannière | **512 × 512** / **1024 × 500** | Icône PNG 32 bits ≤1 024 Ko ; bannière JPEG ou PNG 24 bits sans alpha. À préparer depuis les éléments existants, sans badge de prix. |
| Windows desktop | **1366 × 768** paysage | PNG ≤50 Mo ; préparer 4 captures natives. Le minimum officiel est une capture, jusqu’à 10. |

Séquence proposée : scanner avec exemple fictif ; liste d’inventaire ; fiche et correction de série ; export/sauvegarde. Les légendes FR/EN sont fournies dans les fiches. Ne pas représenter un achat réussi ou un prix comme réel sans capture du magasin de test identifié.

Sources officielles consultées le 4 décembre 2026 : [Apple — dimensions](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [Google Play — visuels et description courte](https://support.google.com/googleplay/android-developer/answer/9866151), [Microsoft — captures](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images), [Apple — support et métadonnées](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), [Google Play — données et confidentialité](https://support.google.com/googleplay/android-developer/answer/18265346).

## Dossier éditorial

- [Fiche française](STORE-LISTINGS-FR.md) et [English listing](STORE-LISTINGS-EN.md) : textes prêts à relire, sans assertion de publication.
- [Confidentialité FR/EN](PRIVACY.md) : traitement local, SDK, magasins et conservation ; identité/contact à compléter avant mise en ligne.
- [Aide et FAQ FR/EN](HELP-FAQ.md) : découverte, fichiers, récupération, OCR et problèmes courants.
- [Notes de revue FR/EN](REVIEW-NOTES.md) : parcours reproductibles et conditions de test des achats.
