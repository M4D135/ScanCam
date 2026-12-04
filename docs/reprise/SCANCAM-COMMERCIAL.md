# Reprise ScanCam commercial

## Mission

Exécuter le brief de commercialisation : découverte gratuite, déblocage durable
2,99 € cible France, iPhone/Android/Windows ; web gratuit conservé. Pas de publication,
tag de livraison, rotation de clé ou réécriture de l'historique sans accord spécifique.

## Dernier état

Branche `work/scancam-commercial-2-99` depuis `android` `632ba88`. Baseline : 141 tests
réussis, 1 ignoré ; HTML compilé. Premier point de sauvegarde commercial en préparation ; le hash exact est celui du commit contenant ce journal.
Modifications en cours réparties dans `docs/commercial/PLAN.md`. Les fichiers de
signature Android exposés sont confirmés réels ; ne jamais en afficher le contenu.

## Prochaine action

Données v2, fichiers, ponts et interface intégrés ; tests logiciels en cours.
La CI commercial-validation.yml compile sans publication les candidats mobiles et Windows.
Prochaines actions : lire ses résultats, corriger les erreurs, exécuter les parcours
Playwright et finaliser les documents de publication et artefacts. Mettre à jour ce journal avant chaque sauvegarde.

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
