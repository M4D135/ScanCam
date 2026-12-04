# ScanCam 1.8.0 — notes de revue / review notes

**Candidat, non soumis.** Ces notes sont destinées à l’équipe de recette puis aux équipes de revue des magasins une fois le build signé et qualifié. Aucun compte de test, achat réel, produit en ligne ou résultat de revue n’est revendiqué. Voir [STORE-READINESS.md](STORE-READINESS.md) pour les blocages et [VALIDATION.md](VALIDATION.md) pour les preuves.

## Français — parcours de revue

ScanCam collecte localement des codes d’équipements, séries et métadonnées puis les exporte. Aucun compte ScanCam ni serveur métier n’est requis. La caméra est facultative : la saisie manuelle et l’ouverture d’une image permettent d’essayer l’inventaire. Les paiements passent exclusivement par le magasin natif de l’édition ; aucun paiement externe ou abonnement.

Utiliser une **installation de test neuve de l’édition Store**, sans droit hérité, avec le produit réel associé et le compte de test du magasin. Ne pas réinitialiser une installation contenant des données utilisateur pour ce scénario. Le fichier HTML gratuit et une ancienne installation gratuite reconnue ne présentent pas la même limite.

| Étape | Action et résultat attendu |
| --- | --- |
| 1 — Lecture / saisie | Dans Scanner, utiliser **Saisir / lire du texte** pour `SCANCAM-DEMO-000001`. Ajouter série `000012345678901234567890`, référence `O0I1-DEMO`, emplacement `Atelier test`. Contrôler que les caractères sont conservés. Une étiquette fictive peut ensuite exercer caméra/image. |
| 2 — Relecture | Relire le même contenu dans le même format et la même liste. Une seule fiche reste présente, son compteur augmente ; les corrections manuelles sont conservées. |
| 3 — Limite | Ajouter des contenus distincts jusqu’à `SCANCAM-DEMO-000030`. Le 31e nouveau code et une deuxième liste sont refusés en découverte. Consultation, copie et export fonctionnent. Supprimer une entrée puis ajouter un nouveau code : la place est disponible. |
| 4 — Fichiers | Exporter CSV et XLSX ; vérifier série longue, zéros initiaux et `O0I1`. Enregistrer un JSON, le prévisualiser puis le restaurer. Vérifier annulation du sélecteur sans faux message de succès. |
| 5 — Restauration volumineuse | Préparer dans une édition gratuite un JSON fictif dépassant 1 liste/30 codes, puis le restaurer dans la découverte. Toutes les lignes valides doivent rester consultables/copiables/exportables ; les nouveaux ajouts restent limités. Aucun droit d’achat ne provient du fichier. |
| 6 — OCR | Sur cible native compatible, lire une image fictive avec `O0I1` et une série à zéros initiaux. Vérifier le texte proposé et la confirmation humaine. Annuler ou passer en arrière-plan pendant l’analyse ; aucun résultat tardif ne doit remplir une autre fiche/liste. |
| 7 — Mise à jour | Sur un appareil de recette distinct, sauvegarder une version gratuite existante puis la mettre à jour avec la même identité et une signature compatible. Vérifier conservation des données et droit hérité distinct d’un achat. |

### Recette des achats, à exécuter dans le magasin de test

Vérifier prix localisé et produit non consommable ; annulation ; état en attente sans déblocage ; confirmation vérifiée ; relance ; restauration explicite avec le même compte ; absence de droit sur un autre compte ; usage hors ligne après droit vérifié ; remboursement/révocation après retour du magasin. Dans chaque cas, les données restent accessibles. L’écran ne doit annoncer un achat réussi qu’après confirmation native valide.

Ne pas modifier `localStorage`, injecter une réponse positive du pont ou utiliser un prix de simulation pour valider un achat. Une simulation sert seulement à la recette de l’interface. Aucun achat facturé ne doit être effectué pour ce dossier sans autorisation explicite.

### Particularités par cible

| Cible | Préconditions et limites |
| --- | --- |
| Android | ID prévu `fr.estrasse.scancam`, debug distinct `.debug`. Produit configuré en source `scancam_unlock`, à créer/confirmer dans Play. Clé publique Play nécessaire à la vérification locale des reçus. Bloquer la distribution tant que l’exposition de la signature historique n’est pas traitée. ML Kit embarqué ; métriques SDK décrites dans la confidentialité. |
| Apple | ID prévu `fr.estrasse.scancam`, produit de configuration `fr.estrasse.scancam.unlock`, à créer/confirmer. StoreKit 2 et produit non consommable. Équipe, signature et sandbox nécessaires ; tester iPad, cible déjà activée, en plus d’iPhone. |
| Microsoft | Identité du paquet et complément durable réels à fournir. Les ZIPs candidats n’ont pas d’association de magasin : achat indisponible. OCR seulement avec identité de paquet et langue installée. Enregistrer les fichiers avec le sélecteur ; pas de partage natif annoncé. |

Les captures de QA du HTML avec services simulés ne sont pas des captures natives de soumission. Les contacts de revue/support/confidentialité et l’URL publique de politique doivent être complétés avec les coordonnées réelles de l’éditeur, sans valeurs fictives.

## English — reviewer briefing

**Candidate, not submitted.** ScanCam collects equipment codes, serials and record metadata locally, with CSV/XLSX exports and JSON backup/restore. No ScanCam account or business server is required. Camera permission is optional for testing: use **Enter / read text** or an image. Payments use the edition’s native store only; there are no external payments or subscriptions.

Use a **fresh Store test installation** with no legacy entitlement, the real associated non-consumable product and the store’s test account. Do not clear an installation containing user inventory for this test. The free HTML and recognized earlier free installations have different access rules.

1. Enter `SCANCAM-DEMO-000001`, serial `000012345678901234567890`, reference `O0I1-DEMO`, location `Test workshop`. Confirm exact text preservation. Read again using the same format: one record remains, the read count increases, existing edits stay intact.
2. Add distinct codes through `SCANCAM-DEMO-000030`. Discovery rejects the 31st new code and a second list while keeping view/copy/export available. Delete one entry and confirm another can be added.
3. Export CSV/XLSX and verify leading zeroes, long serials and `O0I1`. Save, preview and restore JSON. Cancel the file picker and check that no successful save is reported.
4. Prepare a fictional backup above 1 list/30 codes in the free edition. Restore it in discovery: valid data remains accessible and exportable; new additions remain limited. JSON does not grant ownership.
5. On a compatible native target, test OCR with a fictional label and review/confirm the proposed text. Test cancellation/backgrounding and rejection of late results. Windows requires package identity and an installed OCR language; portable ZIPs have no OCR.
6. On a separate test device, back up an existing free installation and upgrade with compatible identity/signing. Verify data migration and a legacy entitlement distinguished from a purchase.

Purchase qualification must use the real test store: localized price, cancellation, pending without ownership, verified confirmation, relaunch, explicit restore, other account, offline use after verification and refund/revocation. Data access must persist. Simulated bridge replies, page storage edits and mock prices are not purchase evidence. No billed purchase has been authorized or performed for this dossier.

Android and iOS candidates have been built in CI; the real bundled ML Kit pathway passed on an emulator offline from its first launch, and the real Vision pathway passed on an iOS simulator. Windows x64 was cross-built on Linux and built successfully on the Windows runner. These results do not qualify physical cameras, native file dialogs or store purchases. See [VALIDATION.md](VALIDATION.md) for exact commits, SDKs and current candidate artifacts. The Android signing exposure, Apple team/signing and real Microsoft package identity remain submission blockers. Source-configured Android/Apple product names are proposals, not evidence that console products exist.

Privacy: inventory images and OCR results are processed locally. Android ML Kit can send usage/performance metadata; stores and system components can use the network. The full [privacy draft](PRIVACY.md) describes these distinctions. Real publisher review/support/privacy contacts and a public privacy policy URL must be supplied before submission. No test credentials or fictitious contact details are included here.
