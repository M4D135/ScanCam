# Qualification du candidat commercial

## Poursuite actuelle et séparation des preuves

La qualification du 5 décembre 2026 ajoute les parcours dans les hôtes natifs,
les captures et les transactions StoreKit locales. Les résultats des passages
5 et 6 sont consignés plus bas ; ils ne remplacent pas une validation physique
ou un essai dans les magasins réels.

La revue des captures Android de CI 6 a révélé le champ de recherche et le
compteur de lectures restés en français dans la liste anglaise. Le commit
`6fd6b84fa636f15c0a41374d71c267a172a4d896` les corrige ; les captures Android
et iPhone de CI 7 confirment les textes anglais dans leurs vraies WebView.
Son HTML mesure **1 764 853 octets**, SHA-256
`5de2925a7922b00c7020b2440acb4c1154b4471bacf3979f60e856df3b4b5dcc`.

La revue iPad de CI 7 a ensuite révélé des libellés visibles sur grand écran
dans les actions de liste et le journal. Ce lot complète les textes essentiels
de sélection, déplacement, suppression, journal et scanner, y compris les
noms accessibles réassignés au changement d'état. Aucun texte d'inventaire
n'est traduit. Localement, **181 tests passent, 1 est ignoré et aucun n'échoue**.
Le nouvel HTML mesure **1 769 783 octets**, SHA-256
`362aa8186c202e88c079c48374c1f12d884f39c26a6e0933d468380746c06136`.
Ce nouveau HTML, la stabilisation des captures de sélecteurs natifs et le jeton
Windows renforcé attendent leur qualification commune ; les images de CI 7
conservent leur ancienne empreinte et ne valident pas ces derniers correctifs.
Le workflow répartit désormais la suite Swift/build appareil, les trois tailles
de captures et StoreKit sur cinq jobs iOS indépendants, avec échecs bloquants,
machines neuves et rapports séparés. Une capture lente ne retarde plus les autres
preuves ; SDK, scénarios, limites et données fictives restent identiques.
Les relances sont ensuite ciblées par les chemins effectivement modifiés :
le code commun, les dépendances, le routage, une exécution manuelle ou une
base inconnue sélectionnent tout. Une correction isolée de test natif ne relance
que ses preuves ; elle ne transforme pas les autres résultats en réussites nouvelles.

## Référence antérieure — CI 3 et 4

Branche : `work/scancam-commercial-2-99`. Code applicatif de cette référence :
[`3f1793cf21f14fcb68a9ee04d3d2de01129dc55c`](https://github.com/M4D135/ScanCam/commit/3f1793cf21f14fcb68a9ee04d3d2de01129dc55c).
Les commits documentaires de clôture de ce premier lot ne changeaient pas ce code
ni son HTML. La poursuite décrite ci-dessus possède sa propre empreinte.

- [Qualification commune 47447390992](https://github.com/M4D135/ScanCam/actions/runs/47447390992) : quatre jobs réussis.
- [CI finale avec SDK Apple actuel 47448875342](https://github.com/M4D135/ScanCam/actions/runs/47448875342), commit `25a6a80acffd3589e7aba8d17e9a577ebfc7efb8` : **quatre jobs réussis**. Seul le workflow change, source applicative et HTML identiques. Les 31 contrôles navigateur et les validations Android/Windows ont aussi repassé.
- Version commune : **1.8.0**, issue de `package.json`, affichée dans le lecteur.
- HTML autonome : **1 763 723 octets**.
- SHA-256 HTML : `9ab979986a14f73ea3448a56b2d73f81a59329a2cc07b62bfb002e9722b8cbc8`.

| Preuve finale | Résultat et environnement | Limite |
| --- | --- | --- |
| JavaScript | **181 réussis, 1 ignoré, 0 échec**, 182 tests ; Node 24, Linux en CI | Le test ignoré dépend d'une photo locale facultative |
| Parcours navigateur | **31 contrôles réussis, 0 échec** ; Playwright 1.62.1, Chromium **151.0.7922.34** | Vrai HTML exécuté ; droits, OCR et enregistrement natifs explicitement simulés |
| Classeur de qualification | openpyxl **3.1.5** : **45 cellules texte exactes**, **15 compteurs numériques**, **aucune formule** | Réouverture indépendante du format, pas une exécution de Microsoft Excel |
| Classeur exporté par l'interface | Série corrigée `00000999` de type texte, référence `O0I1`, emplacement et note conservés ; zéro formule | Remise au service de fichier natif simulée |
| Android | **9 tests unitaires**, lint sans erreur (10 avertissements), APK/AAB, audit signature/manifestes et **1 test ML Kit hors ligne réussis** | Émulateur Android 14/API 34 google_apis x86_64 ; achats et appareils physiques non qualifiés |
| iOS | CI 4 réussie : **10 tests, 0 échec**, dont Vision réel en **2,995 s** ; build appareil et archives non signés | **Xcode 26.2, SDK 26.2**, simulateur iPhone 17 Pro/iOS 26.2 ; aucun paiement ni installation physique |
| Windows | **46 contrôles** du protocole ; builds x64 gratuit et Store réussis, localement et dans la CI finale | SDK .NET 10.0.404, runtime 10.0.15 ; pas de lancement interactif ni de MSIX sans identité réelle |

Les parcours navigateur couvrent collecte, correction et relecture, exports,
restauration et concurrence entre fichiers, quota/import atomique, droits simulés,
échec de stockage sans signal de réussite, caméra synthétique/rotation, annulation
OCR, anglais et retour au français, clavier et texte agrandi. Tab/Maj+Tab reste
dans les dialogues à 320/390 px en portrait et 844 px en paysage ; la saisie à
200 % réussit. Les valeurs de l'utilisateur ne sont pas traduites. Aucune erreur
JavaScript non interceptée ni requête métier hors de l'origine locale de test.
Cette observation réseau ne mesure pas les SDK natifs.

Les **13 captures** représentent l'application dans Chromium avec données
fictives et services natifs simulés. Les familles iPhone, Android et Windows
indiquent une taille d'écran, pas le système qui aurait exécuté l'image. Les
formulaires, fichiers, listes et scanner ont été relus visuellement ; le numéro
1.8.0 est visible dans la capture desktop finale.

Artefacts de la CI finale :

- [Rapport navigateur, captures et exports](https://github.com/M4D135/ScanCam/actions/runs/47447390992/artifacts/15900841218).
- [HTML et sources](https://github.com/M4D135/ScanCam/actions/runs/47447390992/artifacts/15900297100).
- [Android final : candidats et rapports](https://github.com/M4D135/ScanCam/actions/runs/47448875342/artifacts/15902220697).
- [iOS final : SDK 26.2, IPA, projet et rapports](https://github.com/M4D135/ScanCam/actions/runs/47448875342/artifacts/15902106400).
- [Windows : sorties du runner Windows](https://github.com/M4D135/ScanCam/actions/runs/47447390992/artifacts/15900911201).

Les ZIPs Windows locaux finaux contiennent chacun **419 fichiers**, un exécutable
PE x64 et le HTML au hash de référence. CRC, configuration d'édition et licences
vérifiés, aucun conteneur de clé. Leurs sommes sont dans [WINDOWS.md](WINDOWS.md).
Les deux ZIPs restent sans OCR Windows, faute d'identité de paquet ; la variante
Store permet d'examiner la découverte, avec paiement indisponible. Le runtime
WebView2 Evergreen reste un prérequis du poste.

Les artefacts Actions ont une durée de rétention ; les sources et recettes
restent versionnées. Aucun tag, release, déploiement du site, signature commerciale
ou dépôt en magasin n'a été effectué.

Apple exige Xcode 26 et SDK iOS/iPadOS 26 ou ultérieur depuis le 28 avril 2026.
Le runtime d'un simulateur 26.2 ne rend pas un build SDK 18.5 soumissible.
La CI 4 sélectionne donc explicitement Xcode 26.2 et vérifie le SDK avant compilation.
Les tests et le build réussissent. L'Info.plist de l'IPA confirme `iphoneos26.2`,
Xcode `2620`, version `1.8.0`, build `10800` et identifiant `fr.estrasse.scancam`.
Le HTML embarqué correspond au hash de référence et l'IPA reste non signée.
[Exigence Apple](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/).

Les trois binaires Android des CI 3 et 4 sont identiques octet pour octet ; leurs
HTML et notices ont été contrôlés dans les archives. Le projet iOS livré reprend
le ZIP de la CI 4 avec **seul `ios/LISEZ-MOI.txt` actualisé** pour préserver
l'identité d'application et expliquer signature et SDK. Les autres fichiers,
le projet Xcode, les sources et l'IPA sont inchangés. Sommes distinctes et preuve
de comparaison dans [NATIVE.md](NATIVE.md). Cette correction documentaire ne
requiert pas de nouvelle compilation.

## Poursuite de qualification native — 5 décembre 2026

Le commit `a670161d120ea928b6e2c903c1474bf8ac7854d4` ajoute les pilotes
de captures mobiles, un contrôle du vrai hôte Windows et un test StoreKit local.
La [CI 5, 47490442697](https://github.com/M4D135/ScanCam/actions/runs/47490442697)
ne constitue pas une qualification complète :

| Volet | Résultat observé de la CI 5 | Suite concrète |
| --- | --- | --- |
| Web | 181 tests réussis, 1 ignoré ; 31 contrôles navigateur réussis ; XLSX rouvert par openpyxl | HTML identique au hash de référence |
| Android | Builds, lint et audit réussis ; **2 tests instrumentés réussis**, dont le nouveau parcours natif FR/EN ; échec de récupération des images après désinstallation automatique UTP | Le test utilise désormais `additionalTestOutputDir`, transporté par Gradle avant nettoyage. Les variables de shell séparées et le `adb pull` tardif sont retirés. Aucune image de ce passage n'a été récupérée. |
| iOS | Swift compile ; les 10 tests existants passent, dont Vision ; capture ignorée pendant la suite ordinaire ; achat StoreKit local sans retour dans la borne de 20 secondes | Conserver l'appel natif réel et la borne ; ajouter les traces de scène, de transitions et de transactions. Exécuter les captures et StoreKit dans des étapes distinctes, chacune bloquante. |
| Windows | Deux builds et 46 contrôles du protocole par édition réussis ; précontrôle réussi, point de connexion WebView2 indisponible après 60 secondes dans les deux éditions | Détecter le vrai runtime par le loader publié, préparer ce prérequis sur le runner si absent et relever le message natif de démarrage. Aucun inventaire, dialogue ou export natif Windows n'est encore validé par cette CI. |

Un écart de reproductibilité a aussi été constaté : le checkout Windows utilise
des fins de ligne CRLF dans les trois textes directement incorporés au HTML.
Le fichier Windows de CI 5 mesure 1 765 895 octets, SHA-256
`077a151abf4b3c67bc9659bd4ce841d78ca3b03d09324baba65b51035849fc3b`.
Ses 2 172 CRLF normalisés reproduisent exactement le HTML de référence.
Le build normalise maintenant ces entrées en LF. Une copie isolée de 31 fichiers
texte convertis en CRLF a été réellement reconstruite sous Linux : le résultat
est identique octet pour octet, 1 763 723 octets et hash `9ab979…cbc8`.
La CI 6 a confirmé ce même HTML dans les deux éditions Windows reconstruites.

La [CI 6, 47492043510](https://github.com/M4D135/ScanCam/actions/runs/47492043510),
au commit `f23d615e1521e33fa6771944e67f64f1f898958a`, a réussi les jobs web
et Android. Les **9 PNG Android natifs**, **1080 × 1920**, ont été récupérés
et vérifiés : 4 écrans FR, 4 EN et le sélecteur système DocumentsUI. Les deux
tests instrumentés passent, dont ML Kit hors ligne dès le premier lancement.
Le jeu fictif contient huit codes saisis ou décodés par les vrais contrôles.
L'ouverture du sélecteur ne vaut pas preuve d'enregistrement achevé.

Le job Windows de CI 6 a confirmé un runtime WebView2 déjà installé et des
processus WPF réels, mais les variables de profil/port de test n'ont pas été
appliquées. Aucune interaction n'a eu lieu avec le profil non vérifié. Microsoft
documente cette restriction pour les hôtes élevés ; les runners GitHub Windows
sont administrateurs. Le nouveau lanceur externe abaisse et contrôle les droits
avant le pilote, sans modifier l'application, les comptes, le registre ou les ACL.
Les traces détaillées et sources sont dans [WINDOWS.md](WINDOWS.md).

Les trois pilotes iOS de CI 6 ont aussi réussi : **27 PNG**, aux dimensions
1206 × 2622, 1320 × 2868 et 2064 × 2752. Le test StoreKit local a réellement
réussi : **1 test, 0 échec, 5,510 s**, achat natif, transaction terminée,
restauration dans une nouvelle instance puis révocation après remboursement
simulé. La CI 7 reproduit ce parcours sur une VM neuve en **4,578 s**. Voir
[STOREKIT-LOCAL-VALIDATION.md](STOREKIT-LOCAL-VALIDATION.md) pour les limites,
la chronologie et les liens de preuve. La sandbox App Store reste non qualifiée.

### CI 7 et relance Windows ciblée

La [CI 7, 47493731972](https://github.com/M4D135/ScanCam/actions/runs/47493731972)
correspond au code UI `6fd6b84`. Web, Android, suite Swift/build appareil,
les trois captures iOS et StoreKit sont réussis. Web : **181 tests, 1 ignoré,
31 contrôles navigateur**, classeur rouvert avec openpyxl 3.1.5 (45 cellules
texte exactes, 15 compteurs, zéro formule). Le XLSX exporté par l'interface a
également été rouvert : série corrigée `00000999` de type texte, aucune formule.
Android : **9 unitaires et 2 instrumentés**, zéro échec ; lint zéro erreur et
10 avertissements déjà connus. iOS ordinaire : **10 tests réussis**, capture
ignorée volontairement dans cette suite, build Release appareil non signé réussi.

Les **36 PNG mobiles** de CI 7 sont récupérés avec empreintes et dimensions
vérifiées. La revue distingue génération d'image et conformité visuelle :
le sélecteur grand iPhone de CI 6 avait été capturé avant sa barre de nom,
et l'image Android du sélecteur en CI 7 montrait encore la WebView. Les pilotes
attendent maintenant la fin de présentation et la stabilisation ; Android exige
aussi le champ de nom et l'action Save visibles. Aucun clic de sauvegarde n'est
effectué par ces pilotes et l'enregistrement achevé reste non vérifié.

Windows CI 7 s'est arrêté avant tout enfant à cause de plusieurs chemins Node
convertis ensemble. La [CI 8 ciblée, 47494334782](https://github.com/M4D135/ScanCam/actions/runs/47494334782)
au commit `b699f6ace29ae6c57890e2348cfc25efed01aae9` confirme la correction,
puis refuse le jeton SAFER encore marqué élevé malgré l'intégrité Medium et
l'absence de groupe administrateur actif. Aucun contenu non isolé n'a été lu.
Le filtre supplémentaire `CreateRestrictedToken` retire les privilèges restants
et demande un jeton LUA, sans retirer les assertions ; son exécution reste à prouver.
Les détails, journaux et empreintes sont dans [WINDOWS.md](WINDOWS.md).

Les résultats de l'inventaire public Android sont consignés dans
[ANDROID-DISTRIBUTION-INVENTORY.md](ANDROID-DISTRIBUTION-INVENTORY.md).
Le navigateur connecté est indisponible et aucun certificat de console Play
n'a été fourni ; la référence vérifiée demeure les APK publics de GitHub.

## Baseline locale

- Source : `632ba886adbf6c5f7fe80c98fcf8af3988b11955`, branche `android`.
- Date de départ : 4 décembre 2026 (Europe/Paris).
- Environnement : Linux, Node 24.22.3, npm ; pas de Xcode ou .NET local à la baseline.
- `npm ci` : réussi.
- `npm test` : **141 réussis, 1 ignoré, 0 échec**, 142 tests.
- `npm run build` : réussi, HTML 1 702 135 octets.
- SHA-256 HTML : `e7f58e181344706a7b9c7860c3b26daec801c3bb84bc1565a031368d8bbeab16`.
- Le test ignoré dépend d'une photo locale facultative ; aucune preuve matérielle.

## Historique du développement et des corrections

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
| CI initiale Android | Même exécution : échec Kotlin sur `offerToken` nullable de Billing 9.1 | Corrigé ; les deuxième et troisième CI Android ont réussi |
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
le build injecte désormais la version de package.json. La CI finale a confirmé
le correctif avec **31 contrôles réussis**, sans affaiblir le contrôle de focus.

Le classeur réellement exporté par cette interface a été rouvert avec openpyxl :
la série corrigée `00000999` reste une cellule texte et l'emplacement est conservé,
sans formule. Les images du rapport sont des captures Chromium de l'application
partagée, avec données fictives et services natifs simulés.

La seconde CI a réussi les deux chemins OCR natifs : **10 tests iOS, 0 échec**,
dont `testVisionRecognizesASyntheticPrintedLabelThroughTheBridge` en **3,836 s** ;
**1 test instrumenté Android** terminé avec succès. Vision rend une étiquette
fictive et appelle le service du pont v2 puis le moteur système. Android ouvre
l'activité et la WebView réelles, traverse le pont v2 et appelle ML Kit latin
embarqué sur un émulateur neuf. Mode avion, Wi-Fi et données désactivés avant
le premier lancement ; le test vérifie l'absence de réseau avec
`requireOffline=true`. La CI Android finale reproduit cette réussite.
Le code natif n'a pas changé entre les deuxième et troisième CI.
Ces étiquettes synthétiques ne mesurent pas la précision OCR sur le terrain.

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

**Statut : développé, construit et testé selon les preuves ci-dessus ; pas encore
qualifié sur appareil, achats non validés, pas prêt à soumettre, non publié.**
