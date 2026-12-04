# Reprise ScanCam commercial

## Mission

Exécuter le brief de commercialisation : découverte gratuite, déblocage durable
2,99 € cible France, iPhone/Android/Windows ; web gratuit conservé. Pas de publication,
tag de livraison, rotation de clé ou réécriture de l'historique sans accord spécifique.

## Dernier état

Branche `work/scancam-commercial-2-99` depuis `android` `632ba88`. État distant
précédant ce lot : `20b5ab116558ceeb09e9516ff58d0c7c75f44ce0`. Premiers commits distants :
`dfc2def` (plan), `cd4dc2c` (données/fichiers), `60ba6e5` (mobiles), `825f758`
(Windows), `4eaeab7` (interface, découverte et CI), `20b5ab1` (droits hors ligne,
tests d'intégration et dossier magasins). Les anciens commits locaux
sont conservés dans `work/scancam-commercial-local-checkpoint-1` et `-2` ; leurs arbres
ont été vérifiés identiques à ceux des commits sauvegardés par le connecteur GitHub.

Le CLI Git peut lire le dépôt mais ne dispose pas d'identifiants pour pousser.
La sauvegarde utilise l'accès GitHub connecté : `create_tree`, `create_commit`,
`update_ref` avec SHA attendu, sans push forcé. Après sauvegarde, récupérer la
branche distante et vérifier l'identité de son arbre ; préserver tout travail local.

Baseline : 141 tests réussis, 1 ignoré. Dernière suite locale : 181 réussis,
1 ignoré ; compilation HTML et vérification indépendante XLSX réussies. Windows :
46 contrôles, build croisé puis CI Windows réussis. CI initiale `47444896428` :
web/Windows/iOS réussis ; Android échoue sur `offerToken` nullable, corrigé dans ce
lot. Le nouveau test Vision reste à exécuter. Les résultats exacts à actualiser sont dans
`docs/commercial/VALIDATION.md`.

Ce lot ajoute droits vérifiés conservés en panne de catalogue, correctifs natifs,
géométrie de capture périmée rejetée, parcours essentiels FR/EN, tests Playwright,
tests des moteurs OCR mobiles, audit des manifestes Android et dossier magasins.
Les fichiers de signature Android exposés sont confirmés réels ; ne jamais en
afficher le contenu. Aucun identifiant produit Store, certificat MSIX ou compte
marchand réel n'a été inventé.

## Prochaine action

La CI `47446862939` a exécuté 28 contrôles navigateur avec succès et un échec de
tabulation. Inventaire/restauration/races/quota/langues et exports ont passé.
Ce nouveau lot ajoute le bouclage du focus et injecte le bon numéro de version
visible, observé incorrect dans les captures. Les tests natifs de cette CI sont
encore en cours ; Windows a réussi. Le groupe de concurrence est désormais par
commit pour préserver leurs preuves lorsqu'un correctif d'interface est poussé.

Sauvegarder ce correctif, lire la nouvelle CI, inspecter `qa.json` et les captures, lire les rapports
natifs et le manifeste Android fusionné. Recompiler ensuite les archives Windows
avec le HTML final, générer les packs web/DEV, vérifier leurs empreintes et absence
de secrets. Mettre à jour matrice, plan, validation et ce journal avant livraison.

Les prochaines étapes de publication exigent les comptes et produits Store,
l'identité Microsoft réelle, les appareils de recette et une décision de
remédiation/continuité de signature Android. Elles ne bloquent pas les candidats
non signés et la qualification logicielle disponible.

## Commandes de départ

```sh
git status --short
npm ci
npm test
npm run build
```

Consulter `docs/commercial/VALIDATION.md`, `DECISIONS.md`, `BRIDGE-V2.md`, puis les
notes natives. Ne pas déclencher les anciens workflows Android/iOS : ils remplacent
des préversions partagées. Ne pas pousser sur `main` ou `android`.
