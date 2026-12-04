# ScanCam 1.8.0 — candidat commercial à 2,99 €

## Base vérifiée le 4 décembre 2026

Branche de travail : `work/scancam-commercial-2-99`, créée depuis `android` au commit
`632ba886adbf6c5f7fe80c98fcf8af3988b11955`. `main` :
`ba3ed907534a0efe0d41873a63eb4994bc3f663c`. Sept commits caméra supplémentaires
sont donc conservés. Aucune PR ouverte lors de la vérification initiale.
Le dépôt est public. Aucun autre travail local n'a été modifié.

| Lot | Résultat et critère de passage | Dépendances | État du candidat |
| --- | --- | --- | --- |
| 0 | Baseline reproductible, signature et CI examinées | Dépôt réel | 141 tests réussis, 1 ignoré ; build HTML réussi |
| 1 | Chaque analyse reste liée à la liste et session initiales | Cœur et annulation | Développé : contexte et géométrie vérifiés après les opérations asynchrones ; recette caméra synthétique en préparation, matériel non qualifié |
| 2 | Inventaire v2, migration sans écrasement, écriture atomique liste+journal | Ancien schéma v1 | Développé et tests de données réussis ; schémas inconnus et échecs de stockage refusent l'écrasement |
| 3 | CSV protégé, vrai XLSX, sauvegarde/restauration complète | Schéma v2 | Développé ; XLSX rouvert par openpyxl, 45 cellules texte exactes et 15 compteurs numériques ; parcours navigateur à exécuter |
| 4 | OCR local borné et confirmation humaine, saisie manuelle partout | Pont natif v2 | Développé : Vision, ML Kit embarqué, Windows OCR selon capacités ; tests des vrais moteurs mobiles préparés, appareils non qualifiés |
| 5 | Hôtes iOS/Android/Windows, achat durable, découverte 1 liste/30 codes | Comptes et produits Store pour essais réels | Développé ; Windows construit, 46 contrôles du protocole réussis ; builds mobiles CI en cours, achats Store non validés |
| 6 | Artefacts candidats, preuves, fiches FR/EN, recette matérielle | Lots 1–5 | Dossier FR/EN et CI sans publication prêts ; captures d'interface simulée et artefacts finaux à vérifier ; comptes, identité MSIX et signature commerciale manquants |

## Répartition et fichiers

- Intégration : `src/app.js`, `src/platform.js`, interface, politique de découverte,
  protocoles, scripts racine, CI et documentation de livraison.
- Cœur : `src/lists.js`, `src/core.js`, `src/storage.js`, `src/files.js`, tests associés.
- Mobile : `android/`, `ios/`, tests natifs, `NATIVE.md`.
- Windows : `windows/`, tests du protocole, `WINDOWS.md`.

Un seul intégrateur réalise les commits/pushs. Pas d'édition concurrente des fichiers communs.
Les CI nouvelles ne produisent que des artefacts Actions : ni release, ni tag, ni site.

## Blocages de qualification

La clé Android suivie contient une clé privée correspondant à l'identité de production
documentée. Sa présence dans l'historique public exige une décision de remédiation
après analyse de la continuité des mises à jour. Aucun secret n'est consigné ici.
Les builds de validation ne l'emploient pas. Pas de rotation ni réécriture automatique.
Les essais caméra physiques, paiements sandbox et signatures finales restent des
critères distincts du build et des tests logiciels.
