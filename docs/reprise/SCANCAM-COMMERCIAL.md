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

Le premier lot applicatif a été clôturé au commit
`3f1793cf21f14fcb68a9ee04d3d2de01129dc55c`. Le commit
`25a6a80acffd3589e7aba8d17e9a577ebfc7efb8` ne change que le workflow iOS :
Xcode 26.2 explicite et vérification SDK 26 minimum. Le dossier de clôture est
sauvegardé par des commits documentaires ultérieurs. La poursuite du 5 décembre
a ensuite ajouté les tests et captures natifs, complété les libellés anglais
et corrigé le cycle de fermeture iOS ainsi que les noms accessibles du rail
replié sur tablette. Le HTML partagé actuel vient du commit
`b1d43408c48bca65c635dfc6a5055c7925247cc3` : **1 770 182 octets**, SHA-256
`143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e`.
Lire `git status --short`, `git log -8 --oneline` et les derniers résultats de
`VALIDATION.md`, `NATIVE.md`, `WINDOWS.md` et `STOREKIT-LOCAL-VALIDATION.md`.
Chaque plateforme conserve la référence de son code réellement exécuté ; ne pas
assimiler un commit documentaire à une nouvelle version binaire.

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

## Preuves de la première clôture — CI 3 et 4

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

## Poursuite native du 5 décembre et point de reprise

La progression après la première clôture est documentée avec ses réussites et
ses échecs, sans remplacer un résultat ancien par une réussite supposée :

- **Web CI13** : 181 tests réussis, 1 ignoré ; 32 contrôles navigateur réussis
  avec le HTML actuel. Le nouveau contrôle vérifie les noms accessibles du rail
  replié en FR/EN et à 200 % de texte. Les sept exports récupérés, leurs empreintes
  et le XLSX rouvert sont vérifiés ; les services natifs y sont simulés.
- **Android** : les captures natives sont récupérées depuis CI6 grâce à la
  sortie de test gérée par Gradle. CI9 a d'abord subi des réponses Maven HTTP429
  avant compilation ; sa relance ciblée a réussi. Le résultat détaillé et la
  revue des captures figurent dans `NATIVE.md`.
- **StoreKit local** : les CI6 et CI7 réussissent achat natif vérifié, transaction
  terminée, restauration dans une nouvelle instance puis révocation après
  remboursement fictif. CI9 échoue pendant la restauration dans la borne de
  20 s ; CI12 échoue pendant l'achat dans cette même borne. Un callback après
  fermeture a révélé un défaut distinct, corrigé avec des gardes et deux tests
  de cycle. CI13/14/15 réussissent ensuite le parcours complet avec les mêmes
  sources StoreKit que CI12. La lecture ultérieure du xcresult CI12 montre un
  achat confirmé par le serveur local puis une réponse rejetée par storekitd ;
  les données manquantes et leur cause ne sont pas connues. Le diagnostic reste
  incomplet (suffixe de chemin et sortie bornée), avec la séquence citée conservée.
  Les erreurs SDK tardives de finalisation CI14/15 sont distinctes des assertions
  XCTest réussies. Lire `STOREKIT-LOCAL-VALIDATION.md` et ses preuves séparées.
- **Captures mobiles** : le dossier de 36 PNG originaux est complet et relu,
  avec Android/iPhone moyen/iPad CI13 et grand iPhone CI14. Les quatre lots
  conservent le même HTML et leurs preuves distinctes ; aucun pixel n'est modifié.
  Les échecs grand CI13 et moyen CI15 (nom absent), ainsi que moyen CI14
  (snapshot XCTest), restent consignés ; ces répétitions ne sont pas déclarées
  réussies et le pilote n'actionne jamais Save. L'archive mesure 13 358 902 octets,
  SHA-256 `ba3512f7e4a0706029b4d7b989f9a449a4416dee4429e15bddecefd6aa87f747`.
- **iOS et OCR** : CI13 réussit 12 tests effectifs plus une capture ignorée.
  Vision reconnaît l'étiquette fictive en 2,429436 s sur 1 000 × 240 pixels ;
  la borne native de 15 s est conservée. L'IPA est non signée, SDK 26.2,
  version 1.8.0 / build 10800, HTML commun exact.
- **Windows** : les deux vrais WPF démarrent en contexte standard,
  non administrateur/non élevé/Medium ; profil temporaire et port loopback
  vérifiés. La lecture du document par CDP garde la CSP et l'égalité SHA-256.
  Les fournisseurs UIA Microsoft sont effectivement enregistrés. La CI16,
  run `47503250138`, commit `9044e5e611fd37604d91e7a3671d121bf60a6dc9`, valide
  les huit contrôles dans chacune des deux éditions, dont annulation réelle,
  export JSON à la destination demandée, fichier rouvert et persistance après
  relancement. Les deux fichiers et leurs empreintes ont été vérifiés ; les
  erreurs des anciens pilotes restent dans `WINDOWS.md`. Les captures natives
  de fenêtre mesurent 1008 × 704, pas 1366 × 768. Caméra, OCR Windows, achat
  Microsoft Store et installation MSIX restent non qualifiés.
- **Distribution Android** : sept versions publiques et cinq APK inventoriés,
  même certificat public, versions internes comparées. Le candidat 10800 reste
  non signé en production. L'état Play App Signing n'est pas établi ; aucun
  certificat de console n'a été fourni. Ne pas déduire une absence de fiche Play.

Les parcours natifs utilisent des données fictives. Les preuves de capture
doivent conserver les pixels d'origine, les dimensions, le SHA-256 du HTML,
le commit et le run. Les images Chromium restent marquées comme simulant les
services natifs. StoreKit local n'est ni la sandbox App Store ni un paiement.

Le routage CI sélectionne les plateformes réellement affectées par les fichiers
modifiés. Chaque job sélectionné reste bloquant ; les autres sont ignorés, pas
déclarés réussis. Le code commun, les dépendances, le routage ou une base inconnue
relancent l'ensemble. Utiliser uniquement le workflow commercial, sans publication.

Après fermeture des défauts de qualification encore ouverts dans les rapports,
les étapes de distribution qui nécessitent les comptes et appareils réels sont :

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
   sélection des captures natives FR/EN qualifiées, métadonnées et fiche de revue.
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
