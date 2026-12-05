# ScanCam 1.8.0 — candidat commercial à 2,99 €

## Base vérifiée le 4 décembre 2026

Branche de travail : `work/scancam-commercial-2-99`, créée depuis `android` au commit
`632ba886adbf6c5f7fe80c98fcf8af3988b11955`. `main` :
`ba3ed907534a0efe0d41873a63eb4994bc3f663c`. Sept commits caméra supplémentaires
sont donc conservés. Aucune PR ouverte lors de la vérification initiale.
Le dépôt est public. Aucun autre travail local n'a été modifié.

### Capacités de la baseline et travail nécessaire

Cette matrice décrit **la base `632ba88`**, sans remplacer les états des lots du candidat ci-dessous. « Présent » désigne une fonction trouvée dans le code ; « à fiabiliser » un parcours existant nécessitant les garanties demandées ; « absent » une capacité non implémentée dans cette base ; « non vérifié » une preuve externe ou matérielle manquante.

| Capacité | État à la baseline | Travail ou preuve nécessaire pour 1.8.0 |
| --- | --- | --- |
| HTML autonome, moteur local Data Matrix/QR/codes-barres, caméra et image | Présent | Conserver le moteur, le fichier autonome et les sept commits caméra de la branche Android |
| Modes manuel/auto, zoom, boutons et annulations | À fiabiliser | Lier les résultats à la liste/session/géométrie de départ ; tester rotations, interruption et résultats tardifs |
| Listes, journal, relectures et CSV | Présent | Conserver les données existantes et distinguer nombre de lectures de quantité de matériel |
| Persistance, migration et fidélité CSV/tableur | À fiabiliser | Écriture atomique liste+journal, récupération explicite, erreurs de stockage sans écrasement, identifiants texte et CSV réversible |
| Fiches d’inventaire corrigibles, contexte de liste et saisie manuelle de texte | Absent | Ajouter champs métier, traçabilité des corrections et saisie utilisable sans OCR |
| XLSX natif de format, sauvegarde/restauration JSON complète | Absent | Générer/rouvrir le classeur, prévisualiser la restauration et préserver les jeux dépassant les plafonds |
| Hôtes Android et iOS, sélecteurs et retours natifs | Présent | Étendre le pont aux fichiers binaires, à l’OCR et aux droits sans casser les anciennes éditions gratuites |
| OCR natif et hôte Windows | Absent | Ajouter services locaux bornés et Windows WebView2 ; qualifier la disponibilité réelle |
| Découverte, achat permanent et restauration de droits | Absent | Ajouter une édition Store explicite, sans droit acheté issu du JavaScript, avec maintien des données et des droits hérités |
| Parcours essentiels anglais | Absent | Ajouter les traductions sans modifier le contenu des codes et numéros de série |
| Clé de production gardée confidentielle | À fiabiliser | Exposition confirmée : appliquer le [plan de remédiation](SIGNING-REMEDIATION.md), sans rotation automatique |
| Caméras/OCR physiques, paiements et associations des magasins | Non vérifié | Appareils, comptes, produits, signatures et preuves séparées des builds/simulations |

| Lot | Résultat et critère de passage | Dépendances | État du candidat |
| --- | --- | --- | --- |
| 0 | Baseline reproductible, signature et CI examinées | Dépôt réel | 141 tests réussis, 1 ignoré ; build HTML réussi |
| 1 | Chaque analyse reste liée à la liste et session initiales | Cœur et annulation | Développé ; capture synthétique, rotation et résultat périmé vérifiés dans la CI finale ; caméras physiques non qualifiées |
| 2 | Inventaire v2, migration sans écrasement, écriture atomique liste+journal | Ancien schéma v1 | Développé et tests de données réussis ; schémas inconnus et échecs de stockage refusent l'écrasement |
| 3 | CSV protégé, vrai XLSX, sauvegarde/restauration complète | Schéma v2 | Développé ; 32 contrôles navigateur réussis, dont exports/restauration ; XLSX rouvert par openpyxl, 45 cellules texte exactes et 15 compteurs numériques |
| 4 | OCR local borné et confirmation humaine, saisie manuelle partout | Pont natif v2 | Développé ; vrais moteurs Vision et ML Kit exercés en CI sur étiquettes fictives, Android hors ligne dès le premier lancement. Les réussites et échecs de répétition sont rattachés à leurs commits dans VALIDATION ; OCR Windows sous identité de paquet et appareils non qualifiés. |
| 5 | Hôtes iOS/Android/Windows, achat durable, découverte 1 liste/30 codes | Comptes et produits Store pour essais réels | Hôtes construits ; contrôles Android, Swift et protocole Windows exécutés. Achat/restauration/révocation StoreKit locaux réussis en CI13/14/15 ; réponse locale rejetée par storekitd observée dans CI12, cause précise non établie ; échecs antérieurs conservés. Essais de magasins réels non validés. Voir les rapports natifs pour le dernier état. |
| 6 | Artefacts candidats, preuves, fiches FR/EN, recette matérielle | Lots 1–5 | Dossier FR/EN, visuels de marque et captures des vrais hôtes mobiles produits. La revue distingue capture créée et écran complet. Qualification et provenance dans VALIDATION ; comptes, identité MSIX, signature commerciale et recette physique restent nécessaires. |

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
Le [plan de remédiation de signature](SIGNING-REMEDIATION.md) décrit les cas Play,
APK directs, anciens appareils, sauvegardes et autorisations précises nécessaires.
Les essais caméra physiques, paiements sandbox et signatures finales restent des
critères distincts du build et des tests logiciels.

## Poursuite de qualification — 5 décembre 2026

La reprise part du commit documentaire `1cfc279`, après la CI commune réussie
`47448875342`. Les travaux suivants complètent les preuves sans modifier les
canaux de distribution existants :

- Capturer les parcours FR/EN dans les vrais hôtes Android, iPhone et iPad,
  avec un jeu fictif injecté uniquement par les cibles de test. Vérifier les
  dimensions, les écrans et la provenance des captures obtenues.
- Lancer les deux exécutables Windows publiés sur le runner Windows. Vérifier
  le pont natif, la saisie/relecture, la persistance après relancement et les
  exports via le dialogue natif dans des profils de test isolés.
- Exercer l'achat, la restauration et la révocation iOS avec StoreKit Testing
  local et le service natif réel. Le produit fictif appartient uniquement au
  bundle de tests ; cet essai ne valide ni le catalogue ni la sandbox App Store.
- Inventorier les APK déjà publiés, leurs versions internes et leurs certificats
  publics afin de préciser la continuité des mises à jour Android. L'état Play
  App Signing doit être lu dans la console réelle avant toute décision de clé.

L'inventaire des distributions Android est terminé : sept versions publiques,
cinq APK, versions internes et certificats publics comparés dans
[ANDROID-DISTRIBUTION-INVENTORY.md](ANDROID-DISTRIBUTION-INVENTORY.md).
Le catalogue des APK ne prouve pas l'état de Play App Signing. Aucun certificat
de console n'a été fourni dans cette reprise ; l'état Play reste à établir.

La revue des captures a conduit à compléter les libellés anglais des listes,
du journal et du scanner, sans traduire les données saisies. La navigation
conserve désormais ses noms accessibles dans le rail replié sur tablette.
Le HTML du commit `b1d43408c48bca65c635dfc6a5055c7925247cc3` mesure
**1 770 182 octets**, SHA-256
`143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e` ;
les 181 tests et 32 contrôles navigateur de CI13 passent sur cette référence.
Les quatre lots mobiles relus sont réunis dans un dossier de **36 captures
natives originales** : Android, iPhone moyen et iPad CI13, grand iPhone CI14,
avec le même HTML. Les échecs intermédiaires de sélecteur et de pilote restent
documentés ; la sélection d'images complètes n'est pas une affirmation de
réussite de tous les jobs de ces exécutions.
La CI16 valide aussi huit contrôles interactifs dans chacune des deux éditions
Windows : véritable annulation, JSON enregistré au chemin demandé puis rouvert,
et persistance après relancement, avec processus standard et profils isolés.
Les détails, les échecs réellement rencontrés et les correctifs natifs sont
consignés dans [VALIDATION.md](VALIDATION.md), [NATIVE.md](NATIVE.md),
[WINDOWS.md](WINDOWS.md) et [STOREKIT-LOCAL-VALIDATION.md](STOREKIT-LOCAL-VALIDATION.md).

L'accès au navigateur connecté n'est pas disponible dans cette session ; aucun
état de compte ou de console Store n'est donc déduit de ces essais.
