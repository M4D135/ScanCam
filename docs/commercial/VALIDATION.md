# Qualification du candidat commercial

## Baseline locale

- Source : `632ba886adbf6c5f7fe80c98fcf8af3988b11955`, branche `android`.
- Date de départ : 4 décembre 2026 (Europe/Paris).
- Environnement : Linux, Node 24.22.3, npm ; pas de Xcode ou .NET local à la baseline.
- `npm ci` : réussi.
- `npm test` : **141 réussis, 1 ignoré, 0 échec**, 142 tests.
- `npm run build` : réussi, HTML 1 702 135 octets.
- SHA-256 HTML : `e7f58e181344706a7b9c7860c3b26daec801c3bb84bc1565a031368d8bbeab16`.
- Le test ignoré dépend d'une photo locale facultative ; aucune preuve matérielle.

## Candidat développé

Premier état intégré sauvegardé : `4eaeab70da7fd456dfd330af28d6527a2b4c833d`,
branche `work/scancam-commercial-2-99`. Les commits précédents séparent la baseline,
les données/fichiers, les enveloppes mobiles et l'hôte Windows.

| Preuve | Environnement et résultat | Limite |
| --- | --- | --- |
| Suite JavaScript après correctifs d'intégration | Linux, Node 24.22.3 : **181 réussis, 1 ignoré, 0 échec**, 182 tests | Derniers fichiers de ce lot ; aucun test matériel |
| Classeurs | openpyxl 3.1.5 : 45 valeurs texte exactes, 15 compteurs numériques, aucune formule | Fichier de qualification généré ; ouverture Excel réelle à effectuer sur cible |
| Protocole Windows | .NET 10.0.404 / runtime 10.0.15 : 46 contrôles réussis | Tests portables, sans exécution WPF locale |
| Windows x64 | Compilation croisée Linux et première CI Windows réussies, éditions gratuite et Store | Portable Store sans identité Microsoft : découverte, achats indisponibles |
| CI initiale web | Exécution [47444896428](https://github.com/M4D135/ScanCam/actions/runs/47444896428), commit `4eaeab70` : réussite | Avant les derniers correctifs et les parcours Playwright |
| CI initiale Android | Même exécution : échec Kotlin sur `offerToken` nullable de Billing 9.1 | Correctif explicite ajouté ; prochaine compilation requise |
| CI initiale iOS | Même exécution : tests Swift en simulateur, build appareil non signé et archives réussis | Avant le nouveau test Vision ; IPA non installable et non soumissible telle quelle |

Le navigateur local n'est pas installé et le téléchargement Chromium est refusé
par l'environnement. La CI installe donc le navigateur puis exécute
`npm run test:browser` sur le vrai HTML compilé. Les services natifs injectés y
sont des doubles : aucune preuve de paiement, de SDK OCR ou de caméra physique.
Le rapport `artifacts/browser/qa.json` identifie le commit, le SHA-256 du HTML,
les cas réussis/échoués et les images de l'interface avec données fictives.

La seconde CI, [47446862939](https://github.com/M4D135/ScanCam/actions/runs/47446862939),
sur `20b5ab116558ceeb09e9516ff58d0c7c75f44ce0`, a réellement exécuté le navigateur :
**28 contrôles réussis, 1 échec**. Aucune erreur JavaScript non interceptée ni
requête hors origine locale. Les cycles inventaire, restauration concurrente,
quotas, droits simulés, échec de stockage, OCR tardif, rotation, langues et
décodage du QR fictif ont réussi. L'échec est le bouclage de la tabulation dans
les dialogues ; ce lot ajoute un bouclage explicite Tab/Maj+Tab, sans affaiblir
le contrôle. Le nouveau parcours vérifie aussi l'accès à tous les champs utiles.
La revue des captures a repéré le numéro visible 1.7.2 hérité du modèle HTML :
le build injecte désormais la version de package.json. Prochaine CI requise.

Le classeur réellement exporté par cette interface a été rouvert avec openpyxl :
la série corrigée `00000999` reste une cellule texte et l'emplacement est conservé,
sans formule. Les images du rapport sont des captures Chromium de l'application
partagée, avec données fictives et services natifs simulés.

Le test Vision iOS rend une étiquette fictive et appelle réellement le pont v2
et le moteur système. Le test instrumenté Android passe par la WebView et le
pont réels, sur un émulateur neuf et sans réseau avant la première lecture.
Leurs résultats doivent être lus dans la CI ; leur présence ne vaut pas réussite.

## Commandes de reproduction

```sh
npm ci
npm test
npm run build
python3 -m pip install openpyxl==3.1.5
python3 tests/verify-xlsx.py
npx playwright install chromium
npm run test:browser
python3 scripts/package.py
```

Pour les SDK, les commandes mobiles et Windows sont dans `NATIVE.md`,
`WINDOWS.md` et `.github/workflows/commercial-validation.yml`.

## Qualification distincte encore nécessaire

- Caméras et reprise : un iPhone, deux Android différents, un Windows avec webcam.
- Corpus comparable d'étiquettes : petites, pâles, réfléchissantes et dégradées ;
  portrait/paysage, refus puis accord de caméra, verrouillage, interruption et zoom.
- Performances du stockage dans les WebView cibles et migrations depuis les
  installations gratuites distribuées, avec leurs vraies identités de signature.
- Moteurs OCR : corpus d'identifiants ambigus `O0I1`, tirets, zéros initiaux ;
  les tests d'étiquette synthétique ne mesurent pas la précision sur le terrain.
- Magasins : achat, attente, annulation, acquittement, remboursement, restauration,
  réinstallation, changement de compte, panne de catalogue et droit hors ligne.
- Enregistrement/partage natifs, ouverture du XLSX dans Excel, lecteurs d'écran,
  réseau réellement émis et déclarations de confidentialité des binaires finaux.

Aucun essai physique, achat sandbox ou dépôt en magasin n'est revendiqué.
