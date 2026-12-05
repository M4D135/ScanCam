# Reprise ScanCam commercial

## Mission et limites d'autorisation

Exécuter le brief de commercialisation : découverte gratuite, déblocage durable
cible France 2,99 €, iPhone/Android/Windows ; web gratuit conservé. Le travail de
code, tests, builds, documentation et sauvegarde sur la branche est autorisé.
Pas de publication, tag, fusion vers livraison, changement de prix public,
rotation de clé, réécriture de l'historique, dépense ou message à un tiers.

## État de la branche

Branche distante et locale : `work/scancam-commercial-2-99`, créée depuis
`android` `632ba886adbf6c5f7fe80c98fcf8af3988b11955`, en conservant ses sept
correctifs caméra absents de main. Dépôt public. Aucune autre branche modifiée.

Le code applicatif final est au commit
`3f1793cf21f14fcb68a9ee04d3d2de01129dc55c`. Le commit
`25a6a80acffd3589e7aba8d17e9a577ebfc7efb8` ne change que le workflow iOS :
Xcode 26.2 explicite et vérification SDK 26 minimum. Le dossier de clôture est
sauvegardé par des commits documentaires ultérieurs. Lire `git log -5 --oneline`
pour leur SHA ; ne pas assimiler un commit documentaire à une nouvelle version
binaire. Aucun changement applicatif non committé n'est attendu à la livraison.

Historique utile : `dfc2def` baseline/plan, `cd4dc2c` données/fichiers, `60ba6e5`
mobiles, `825f758` Windows, `4eaeab7` interface/découverte/CI, `20b5ab1`
droits hors ligne et qualification, `3f1793c` focus clavier et version visible.
Lorsqu'elles sont présentes, les branches locales
`work/scancam-commercial-local-checkpoint-*` conservent les commits locaux
intermédiaires ; ne pas les supprimer pour reprendre. Un nouveau clone ne les
recrée pas automatiquement.

Le CLI Git peut lire le dépôt mais n'a pas d'identifiant pour pousser dans cet
environnement. La sauvegarde utilise l'accès GitHub connecté : `create_blob`
pour les PNG, `create_tree`, `create_commit`, puis `update_ref` avec SHA attendu,
sans force. Chaque arbre distant est vérifié identique à l'arbre local avant
mise à jour de la branche. Récupérer la branche distante et préserver tout
travail local avant de poursuivre.

## Preuves établies

Version **1.8.0**. HTML partagé **1 763 723 octets**, SHA-256 :
`9ab979986a14f73ea3448a56b2d73f81a59329a2cc07b62bfb002e9722b8cbc8`.
Ce même HTML a été vérifié dans les trois candidats Android et les deux ZIPs
Windows finaux. Les preuves et sommes iOS sont dans `NATIVE.md`.

- Baseline : 141 tests réussis, 1 ignoré ; build réussi.
- CI commune `47447390992`, commit `3f1793c` : **quatre jobs réussis**.
- JavaScript : **181 réussis, 1 ignoré, 0 échec**.
- Chromium/Playwright : **31 contrôles réussis**, aucun échec ; pas d'erreur page
  non interceptée ni requête métier hors origine de test. Services natifs simulés.
- XLSX : openpyxl 3.1.5, 45 cellules texte exactes, 15 compteurs numériques,
  zéro formule ; export réel du navigateur rouvert, série `00000999` de type texte.
- Android : **9 tests unitaires**, lint sans erreur (10 avertissements), APK
  debug et APK/AAB non signés construits ; audit 3 candidats/6 manifestes ;
  **1 test ML Kit réel** passant par la WebView, premier lancement hors ligne
  sur émulateur API 34. Aucun achat Play effectué.
- iOS CI 3 : **10 tests**, dont Vision réel, build appareil non signé. Xcode 16.4
  et SDK 18.5 sont une preuve historique, pas le SDK minimal de soumission.
- CI finale `47448875342`, commit `25a6a80` : **quatre jobs réussis**. Xcode 26.2
  et SDK 26.2 vérifiés, **10 tests iOS réussis**, Vision en 2,995 s, build appareil
  réussi. L'IPA confirme SDK 26.2, version 1.8.0 / build 10800 et le hash HTML commun.
  Les trois binaires Android sont identiques à ceux de la CI 3, 9 + 1 tests réussis.
- Windows : **46 contrôles** du protocole ; builds x64 gratuits et Store réussis
  en CI et localement ; ZIPs finaux rouverts, CRC/configurations/licences contrôlés.
- Visuels : **13 captures Chromium** avec données fictives et services natifs
  simulés ; **14 PNG d'icône/bannière** dans `docs/commercial/store-assets`,
  provenance, générateur et empreintes compris. Aucune capture native fabriquée.

Détails : `docs/commercial/VALIDATION.md`, `NATIVE.md`, `WINDOWS.md`.
Le pack DEV contient les sources, notices et dossier commercial. La clé de
production Android et ses propriétés sont exclues des archives de sources ;
le magasin de clés de développement Android, volontairement public, reste disponible pour les builds debug.

## Prochaine action exacte

La reprise du 5 décembre ajoute le checkpoint `a670161d` et la CI 5
`47490442697`. Web réussi ; Android 2 tests instrumentés réussis mais images
perdues au nettoyage UTP ; Windows bloqué avant connexion WebView2 ; iOS achat
local StoreKit en timeout après les 10 tests antérieurs réussis. Voir le relevé
détaillé dans `VALIDATION.md`. Les corrections de collecte, de reproductibilité
CRLF et les diagnostics natifs doivent être requalifiés. Aucun résultat de
captures récupérées, d'achat local complet ou de parcours WPF n'est encore acquis
par ce checkpoint. Les consoles Store restent à configurer/vérifier ; aucun
certificat Play n'a été fourni dans cette reprise.

Le dossier de clôture et les visuels sont sauvegardés sans modifier le code
qualifié. Le ZIP du projet iOS livré ne change que son guide `LISEZ-MOI.txt` ;
sources, projet et IPA restent identiques aux sorties CI. Les packs et le manifeste
des empreintes identifient chaque fichier livré. La prochaine étape est la
qualification de distribution :

1. Examiner `SIGNING-REMEDIATION.md` avec les certificats publics réellement
   installés et la console Play : distinguer clé d'envoi et clé d'application,
   choisir une transition préservant les mises à jour et les données. Ne pas
   manipuler ni imprimer les secrets exposés. Aucune rotation ou réécriture faite.
2. Fournir les associations et produits Store réels : Apple équipe/produit,
   Play fiche/produit/clé publique de reçus, Microsoft IdentityName/Publisher/
   PublisherDisplayName et complément durable. Configurer 2,99 € France puis
   exercer achats et restaurations en environnement de test, sans achat facturé.
3. Signer les candidats dans le circuit autorisé, produire le MSIX avec identité
   réelle et vérifier Windows OCR avec une langue installée.
4. Exécuter `REVIEW-NOTES.md` sur un iPhone, deux Android différents et un PC
   avec webcam ; ajouter iPad puisque la cible est activée. Relever OS, build,
   runtime, caméra, corpus fictif, migrations, stockage, fichiers et résultats.
5. Compléter identité légale/contact, politique à URL publique, déclarations SDK,
   captures natives FR/EN aux tailles requises, métadonnées et fiche de revue.
   Une autorisation de publication distincte reste nécessaire avant soumission.

Les données métier, OCR et codes sont traités localement ; les services de
magasin et certains SDK peuvent communiquer. L'audit du manifeste ne remplace
pas l'observation du trafic réel. Les ZIPs Windows portables n'ont pas d'OCR,
ni d'achat Store effectif. Une IPA non signée n'est pas installable directement.

## Commandes de départ

```sh
git status --short
git log -5 --oneline
npm ci
npm test
npm run build
python3 tests/verify-xlsx.py
python3 scripts/package.py
```

Le navigateur et les outils natifs sont documentés dans la CI commerciale,
`NATIVE.md` et `WINDOWS.md`. Les anciens workflows Android/iOS peuvent remplacer
les préversions partagées et réutiliser la signature exposée : ne pas les
utiliser pour valider ce candidat. Ne pas pousser sur `main` ou `android`.
