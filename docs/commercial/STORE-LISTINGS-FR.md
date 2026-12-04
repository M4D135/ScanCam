# ScanCam 1.8.0 — fiche française candidate

Texte préparé pour relecture, **non publié**. Les fonctionnalités natives décrites doivent réussir la qualification de [STORE-READINESS.md](STORE-READINESS.md) avant copie dans une console. Aucun prix, nom réservé, achat ou classement réel de magasin n’est revendiqué.

## Champs courts

| Champ | Texte proposé | Taille |
| --- | --- | --- |
| Nom App Store / Google Play | ScanCam - Inventaire | 20 caractères |
| Nom Microsoft | ScanCam | 7 caractères |
| Sous-titre App Store | Codes, séries et export Excel | 29 caractères |
| Description courte Google Play | Scannez vos codes, complétez les fiches et exportez votre inventaire | 68 caractères |
| Texte promotionnel App Store | Regroupez codes et numéros de série, ajoutez état, emplacement et notes, puis exportez en CSV ou Excel. Sauvegardez vos listes en JSON. | 135 caractères |
| Mots-clés App Store | datamatrix,code-barres,serie,materiel,liste,CSV,XLSX,OCR,sauvegarde | 67 octets UTF-8 |

Limites vérifiées : Apple nom/sous-titre 30 caractères, texte promotionnel 170, mots-clés 100 octets ; Google description courte 80 caractères. Les mots-clés OCR restent soumis à la qualification du service sur la plateforme. Sources : [Apple — informations](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/), [Apple — version](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), [Google Play — présentation](https://support.google.com/googleplay/android-developer/answer/9866151).

## Description principale proposée

ScanCam rassemble les codes de vos équipements dans des listes d’inventaire. Lisez des Data Matrix, QR codes et codes-barres avec la caméra ou une image, ou saisissez les informations manuellement.

Complétez chaque fiche avec le numéro de série, la référence produit, l’état, l’emplacement, le type de matériel et vos notes. Un contexte de liste prépare les nouvelles fiches. Les champs extraits et vos corrections restent distincts : vous gardez la main sur ce qui est enregistré.

Une nouvelle lecture d’un code déjà présent actualise sa date et son compteur. Ce compteur représente des lectures, pas une quantité de matériel. Les listes et le journal permettent de retrouver les résultats de la collecte.

Vos données restent utilisables dans vos outils : copiez un champ, exportez en CSV ou en véritable classeur XLSX, puis sauvegardez ou restaurez les listes en JSON. Les identifiants du classeur sont des cellules texte pour préserver les zéros initiaux et les longues séries de chiffres. Le JSON conserve les données complètes de ScanCam ; le CSV sert à l’échange.

Le traitement des codes et des images d’inventaire s’effectue sur l’appareil. Aucun compte ScanCam n’est demandé. Les communications des magasins et des composants natifs sont détaillées dans la politique de confidentialité. L’application ne contient ni publicité ni abonnement.

La découverte permet de conserver simultanément 1 liste et 30 codes distincts. Relire le même code dans sa liste n’utilise pas une nouvelle place ; supprimer une entrée en libère une. Un achat unique permet le déblocage permanent sur le magasin utilisé. Le prix exact est celui affiché par ce magasin avant confirmation. Les achats de magasins différents sont séparés.

Consultation, copie, export et restauration restent disponibles, y compris lorsque la limite de découverte est atteinte ou qu’un droit d’achat n’est plus disponible. Les données restaurées au-delà du quota sont conservées ; les nouveaux ajouts restent soumis aux limites de l’édition.

La capacité ordinaire après déblocage est de 100 listes, avec 2 000 codes par liste et un journal de 1 000 lectures. Une sauvegarde plus volumineuse restaurée n’est pas tronquée. Le fichier web et les anciennes installations gratuites reconnues conservent leur usage gratuit.

## Paragraphe natif à ajouter après qualification

| Magasin | Texte spécifique |
| --- | --- |
| Google Play | L’OCR local aide à lire le texte d’une étiquette. Vérifiez la proposition avant de l’enregistrer : aucune confusion O/0 ou I/1 n’est corrigée automatiquement. Les boutons de volume peuvent déclencher le scan manuel. L’enregistrement et le partage utilisent les sélecteurs Android. |
| App Store | L’OCR local aide à lire le texte d’une étiquette. Vérifiez la proposition avant de l’enregistrer : aucune confusion O/0 ou I/1 n’est corrigée automatiquement. Enregistrez avec Fichiers et partagez avec les actions iOS. |
| Microsoft Store | Utilisez votre webcam ou une image et enregistrez vos exports dans le dossier choisi. L’OCR local dépend de la présence d’une langue OCR compatible dans Windows. La saisie manuelle reste disponible. |

Ne pas reprendre le paragraphe Microsoft pour le ZIP portable : son OCR est indisponible. Aucun taux de réussite OCR, vitesse mesurée ou compatibilité avec tous les appareils n’a été établi. L’aide explique la disponibilité et les limites.

## Notes de version proposées

Inventaire enrichi avec contexte de liste, fiches modifiables et corrections tracées. Exports XLSX, sauvegarde et restauration JSON. Parcours essentiels en français et anglais. Services natifs pour les fichiers, l’OCR local et le déblocage permanent selon l’édition. Reprise des données existantes et maintien de leur accès.

## Légendes des captures

1. **Lire un code** — Visez une étiquette ou ouvrez une image pour alimenter la liste active.
2. **Organiser la collecte** — Retrouvez codes, séries, emplacements et dates dans vos listes.
3. **Vérifier la fiche** — Complétez les champs et confirmez les corrections avant de les enregistrer.
4. **Réutiliser les données** — Exportez en CSV ou Excel et gardez une sauvegarde JSON complète.

## Informations de console encore nécessaires

Prix de travail France **2,99 € en achat unique**, à configurer dans les consoles ; ne pas le figer dans la description internationale. Catégorie proposée : Productivité, à confirmer dans chaque console. Éditeur légal, contact de support et URL publique de confidentialité restent à fournir. Le [dépôt du projet](https://github.com/M4D135/ScanCam) existe ; il ne remplace pas à lui seul ces informations. Politique préparée : [PRIVACY.md](PRIVACY.md). Aucun lien de téléchargement de magasin n’est inventé.
