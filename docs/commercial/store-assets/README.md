# ScanCam — ressources magasin préparées

Ces fichiers reprennent l’icône existante du projet, sans génération d’image ni réinterprétation du symbole. Ils constituent un lot de ressources graphiques pour revue et intégration dans les consoles de publication.

## Fichiers

| Destination | Fichier ou groupe | Dimensions | Format exact |
| --- | --- | --- | --- |
| Apple | `apple/app-icon-1024.png` | 1024 × 1024 | PNG RGB, 8 bits par canal, 24 bits, sans alpha ; copie binaire de l’original |
| Google Play — icône | `google-play/app-icon-512.png` | 512 × 512 | PNG RGBA, 8 bits par canal, 32 bits ; alpha présent et entièrement opaque |
| Google Play — bannière française | `google-play/feature-graphic-fr-1024x500.png` | 1024 × 500 | PNG RGB, 24 bits, sans alpha |
| Google Play — bannière anglaise | `google-play/feature-graphic-en-1024x500.png` | 1024 × 500 | PNG RGB, 24 bits, sans alpha |
| Microsoft — bases du packaging | `microsoft/package/Logo44.png`, `Logo50.png`, `Logo150.png` | 44, 50 et 150 pixels carrés | PNG RGBA, 32 bits, opaque |
| Microsoft — variantes préparées | `microsoft/package/Logo*.scale-200.png`, `Logo*.scale-400.png` | 88/176, 100/200 et 300/600 pixels carrés | PNG RGBA, 32 bits, opaque |
| Microsoft Store — vignette | `microsoft/listing/app-tile-300.png` | 300 × 300 | PNG RGBA, 32 bits, opaque |

Les 14 images utilisent l’espace sRGB. Les dimensions, la signature PNG, le type de couleur IHDR, la profondeur de 8 bits, l’opacité et la limite de 1 Mio de l’icône Google sont contrôlés par le générateur. `provenance.json` contient pour chacune le poids et l’empreinte SHA-256 ; `SHA256SUMS.txt` permet un contrôle rapide.

## Provenance et rendu

- Icône source : `ios/ScanCam/Assets.xcassets/AppIcon.appiconset/AppIcon.png`, déjà présente en 1024 × 1024, RGB opaque. Le fichier Apple est identique octet pour octet.
- Déclinaisons : redimensionnement de l’image entière avec le filtre Lanczos d’ImageMagick. Le symbole, ses proportions, ses marges et ses couleurs sont conservés. Les icônes de magasin restent carrées ; le magasin applique son propre masque.
- Bannières : fond sombre `#0d121e` repris de `src/styles.css`, nom ScanCam et description des fonctions actuelles. La même icône complète est posée à 192 × 192. Il s’agit d’un visuel promotionnel typographique ; aucune interface ou capture d’appareil n’y a été recréée.
- Typographie des bannières : DejaVu Sans Book et Bold. Les empreintes des fichiers de polices sont enregistrées dans la provenance. Leur notice est jointe dans `FONT-LICENSE.txt` ; les fichiers de police ne sont pas redistribués.
- Le pipeline `windows/build.ps1` génère actuellement `Assets/Logo44.png`, `Assets/Logo50.png` et `Assets/Logo150.png` depuis la même icône avec `System.Drawing` et `HighQualityBicubic`. Les fichiers Microsoft de ce lot sont des dérivés préparés par Lanczos, donc pas des extractions ni des copies binaires du MSIX. Les variantes d’échelle sont préparées pour une future intégration ; ce travail ne change pas le packaging.

Le commit source, les commandes exactes, la version d’ImageMagick et les tailles des fichiers figurent dans `provenance.json`. Aucun fichier d’application, catalogue d’icônes, manifeste, capture existante ou document partagé n’a été modifié.

## Reproduction

Depuis un checkout du projet contenant ce dossier, avec Node.js, ImageMagick 7 et les polices DejaVu Sans installés :

```sh
node docs/commercial/store-assets/build.mjs
cd docs/commercial/store-assets
sha256sum --check SHA256SUMS.txt
```

Les chemins des polices peuvent être définis avec `SCANCAM_ASSET_FONT_REGULAR` et `SCANCAM_ASSET_FONT_BOLD`. Pour reproduire les mêmes octets, conserver les versions d’ImageMagick et les fichiers de polices indiqués dans la provenance. Le rendu a été exécuté deux fois avec comparaison des 14 empreintes PNG.

## Textes alternatifs des bannières

- Français : « ScanCam — scannez, classez et exportez un inventaire local en CSV et Excel. »
- Anglais : “ScanCam — scan, organize and export a local inventory to CSV and Excel.”

## Références officielles contrôlées le 4 décembre 2026

- [Apple — configuration d’une icône par catalogue d’assets](https://developer.apple.com/documentation/xcode/configuring-your-app-icon) : source unique de 1024 × 1024 et emplacement App Store iOS.
- [Google — spécifications de l’icône Play](https://developer.android.com/distribute/google-play/resources/icon-design-specifications) : 512 × 512, PNG 32 bits, sRGB, 1024 Ko maximum, carré sans masque ou ombre extérieure ajoutés.
- [Google — ressources de présentation](https://support.google.com/googleplay/android-developer/answer/9866151) : bannière de 1024 × 500 en JPEG ou PNG 24 bits sans alpha. Google recommande un visuel décrivant les fonctions plutôt qu’une duplication proéminente de l’icône seule.
- [Microsoft — construction des icônes Windows](https://learn.microsoft.com/en-us/windows/apps/design/iconography/app-icon-construction) : tailles de base 44, 50 et 150 pixels et variantes d’échelle.
- [Microsoft — images de fiche MSIX](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images) : vignette d’application de 300 × 300.

Le lot ne constitue pas une soumission ni une approbation des magasins. Les captures déjà produites par la qualification navigateur restent identifiées séparément comme des captures de Chromium avec services natifs simulés.
