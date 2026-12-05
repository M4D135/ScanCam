# Qualification du candidat commercial

## HTML commun et preuve web — CI 13

La [CI 13, 47500141182](https://github.com/M4D135/ScanCam/actions/runs/47500141182)
exécute le commit `b1d43408c48bca65c635dfc6a5055c7925247cc3`, arbre
`65365158d18b2beaf4d93fd13d26ccfcb6479524`. Son HTML commun mesure
**1 770 182 octets**, SHA-256
`143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e`.
Le changement applicatif préserve le nom accessible des boutons de navigation
lorsque le rail masque leur texte sur tablette. Les libellés accessibles de
navigation, d'aide et d'accès au contenu suivent aussi le choix FR/EN.

Le job web `145612104767` a réussi : **181 tests réussis, 1 ignoré, 0 échec**,
puis **32 contrôles Chromium réussis**. Le nouveau contrôle utilise les noms
accessibles réels dans le rail replié à 100 % et 200 % de taille de texte ; il
vérifie les transitions et la conservation des données en anglais, puis le
retour au français. Aucune erreur de page ni requête métier hors origine de
test n'est relevée. Les services natifs y restent explicitement simulés.

Les deux artefacts suivants ont été récupérés, leurs tailles et SHA-256
comparés aux métadonnées Actions, puis leurs CRC contrôlés :

- [Navigateur et exports, 15924700652](https://github.com/M4D135/ScanCam/actions/runs/47500141182/artifacts/15924700652) : **2 946 443 octets**, SHA-256 `15462811deeb495d75a7baec93e17cc27f283e93b0bc42e042375ce1661d62a4`.
- [HTML et sources, 15924780241](https://github.com/M4D135/ScanCam/actions/runs/47500141182/artifacts/15924780241) : **4 523 607 octets**, SHA-256 `e3068affc76b6ff4489578c388a169d3e36eba23d6f18ffef2bd8b1085639b35`.

Les sept exports réels de l'interface correspondent aux empreintes du rapport.
Le XLSX exporté est rouvert avec openpyxl : séries `00000999` et `00000123`
en cellules texte, 35 cellules texte, un compteur numérique et aucune formule.
Le classeur de qualification indépendant conserve ses 45 cellules texte exactes,
15 compteurs numériques et zéro formule. Ces contrôles ne sont pas une ouverture
dans Microsoft Excel. Les archives PROD et DEV contiennent le même HTML exact ;
PROD : **949 245 octets**, SHA-256
`7416f4d59fbe09ade4e8cf70f112c2cd890bd4a1c23e02991384782f452bdc5b` ;
DEV : **2 934 640 octets**, SHA-256
`4f874f78fd0ac1921244affd6e584d2f9ab8073e194aebcf389731f6296c15c9`.

Les résultats natifs de cette référence sont suivis dans [NATIVE.md](NATIVE.md),
[WINDOWS.md](WINDOWS.md) et [STOREKIT-LOCAL-VALIDATION.md](STOREKIT-LOCAL-VALIDATION.md).
Leurs résultats antérieurs ci-dessous ne valent pas qualification automatique
du nouveau HTML. Chaque rapport conserve le commit et l'exécution réellement testés.

### Preuves natives du même HTML

| Cible | Preuve obtenue | Portée et réserve |
| --- | --- | --- |
| Android CI13 | 9 tests unitaires et 2 instrumentés réussis ; ML Kit réel en 10,315 s, réseau coupé avant le premier lancement ; 9 captures revues ; APK debug et APK/AAB non signés contrôlés | Émulateur API 34 ; lint sans erreur, 10 avertissements connus ; aucun achat Play ni mise à jour physique qualifiés |
| Build iOS CI13 | 12 tests Swift effectifs réussis, un test de capture ignoré ; Vision réel en 2,429436 s ; deux tests de fermeture du service d'achats réussis ; build appareil et IPA non signés | Xcode et SDK 26.2 ; l'IPA contient exactement le HTML ci-dessus et conserve version 1.8.0 / build 10800 ; aucune signature commerciale |
| StoreKit local CI13/14/15 | Achat natif vérifié, transaction terminée, restauration dans une nouvelle instance puis révocation après remboursement fictif ; un test réussi à chaque passage, mêmes sources natives | CI12 révèle une réponse rejetée par storekitd après confirmation locale, sans cause précise établie. Deux messages SDK de finalisation tardifs dans CI14/15 sont conservés séparément ; ni sandbox App Store ni paiement réel |
| Captures mobiles CI13/14 | 36 images originales relues, neuf par cible : Android, iPhone moyen et iPad CI13, grand iPhone CI14 ; mêmes sources produit et de capture | Sélecteurs grand CI13 et moyen CI15 incomplets, et échec interne de snapshot XCTest moyen CI14 conservés. Le ZIP atteste quatre passages réussis, pas une réussite systématique des répétitions ; aucun Save final n'est actionné |
| Windows CI16 | Deux éditions réelles, huit contrôles sur huit réussis chacune : lancement standard et isolé, document exact/pont natif, collecte/relecture, annulation, export JSON au chemin demandé, relecture puis persistance après relancement | 46 contrôles du protocole par édition et builds x64 réussis ; VM Windows Server, sans caméra physique, OCR sous identité MSIX ni achat Microsoft Store ; captures de fenêtre 1008 × 704 |

La [CI14, 47501130333](https://github.com/M4D135/ScanCam/actions/runs/47501130333)
porte le commit `5b244e734c7002a3fbf3037836304d70fcf7276d`. Ses changements
concernent le pilote Windows, son rapport et la lecture d'un ancien résultat
StoreKit ; le produit et les tests mobiles sont identiques à CI13. La
[CI15, 47501982455](https://github.com/M4D135/ScanCam/actions/runs/47501982455),
au commit `d7f68e93c1f0a2956861b0ff295fe7df00259d50`, corrige le ciblage du
ComboBox Windows et préserve les événements valides du journal natif même si
un suffixe de sortie reste inconnu. Elle ne modifie toujours pas le produit.
La [CI16 ciblée Windows, 47503250138](https://github.com/M4D135/ScanCam/actions/runs/47503250138),
au commit `9044e5e611fd37604d91e7a3671d121bf60a6dc9`, corrige l'entrée du chemin
par les messages natifs du contrôle Edit effectivement observé. Le
[job Windows 145621806850](https://github.com/M4D135/ScanCam/actions/runs/47503250138/job/145621806850)
réussit **les huit contrôles dans chacune des deux éditions**. Web, Android et
iOS sont explicitement ignorés par le routage, leurs sources étant inchangées.
Le produit et son HTML ne changent pas depuis CI13 ; les échecs des anciens
pilotes restent conservés dans [WINDOWS.md](WINDOWS.md).

L'[artefact Windows CI16, 15926220174](https://github.com/M4D135/ScanCam/actions/runs/47503250138/artifacts/15926220174)
mesure **292 100 843 octets**, SHA-256
`e60ba7d9f80e576cb1c4bb007a4f477efd707fe798e7176314e6a0f481cc5109`.
Les deux exports JSON réels ont été relus et leurs empreintes recalculées :
**3 411 octets** pour Gratuit, **3 416 octets** pour Store. Le nom renvoyé par
le pont correspond exactement au fichier demandé. Une fiche, deux lectures,
la série texte `000012345678901234567890`, la référence `O0I1-DEMO` et deux
entrées de journal sont conservées. Deux PID WPF distincts par édition
confirment le relancement dans le même profil isolé ; les quatre processus
sont Medium/RID 8192, non administrateurs et non élevés. Les profils Gratuit
et Store sont différents, les écouteurs limités à `127.0.0.1`, les erreurs de
page absentes et le nettoyage final consigné. La preuve détaillée figure dans
[WINDOWS.md](WINDOWS.md) et la [preuve CI16 versionnée](evidence/windows-ci16.json) ;
ce parcours utilise le véritable service natif et aucun service simulé.

Le workflow ponctuel de lecture des traces CI12 a été retiré après son usage.
Le script, les références des exécutions et la sélection de preuves restent
versionnés ; aucun nouveau scénario d'achat n'a été lancé par ce diagnostic.
La vérification finale du 5 décembre confirme les références protégées
inchangées : `main` `ba3ed907534a0efe0d41873a63eb4994bc3f663c`,
`android` `632ba886adbf6c5f7fe80c98fcf8af3988b11955`. Le travail est enregistré
sur `work/scancam-commercial-2-99`, sans tag, release, site déployé ni soumission.

Le dossier **`ScanCam-1.8.0-captures-natives.zip`**, **13 358 902 octets**,
SHA-256 `ba3512f7e4a0706029b4d7b989f9a449a4416dee4429e15bddecefd6aa87f747`,
contient les 36 PNG, quatre `qa.json` originaux, quatre manifestes, un README
et `SHA256SUMS.txt` : **46 fichiers**, dont 45 couverts par le relevé d'empreintes.
Les PNG et rapports ont été comparés aux octets des archives CI ; les CRC,
dimensions, empreintes et références de chaque cible ont été contrôlés après
assemblage. Il n'y a aucune retouche de pixels. [NATIVE.md](NATIVE.md) conserve
les liens des artefacts d'origine, les résultats et les limites matérielles.

## Historique de la poursuite et séparation des preuves

La qualification du 5 décembre 2026 ajoute les parcours dans les hôtes natifs,
les captures et les transactions StoreKit locales. Les résultats successifs
sont consignés plus bas ; ils ne remplacent pas une validation physique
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
La CI 9 valide ce HTML côté web : **181 tests réussis, 1 ignoré et 31 contrôles
navigateur réussis**, sans erreur de page ni requête métier externe. Le classeur
de qualification est rouvert avec openpyxl 3.1.5 : 45 cellules texte exactes,
15 compteurs numériques et aucune formule. Les sept exports réels de l'interface
ont été récupérés et leurs empreintes vérifiées ; le XLSX conserve notamment
`00000999` et `00000123` en cellules de type texte, sans formule. Ce contrôle
du fichier n'est pas une ouverture dans Microsoft Excel.
Les images de CI 7 conservent leur ancienne empreinte et ne valident pas ces
derniers correctifs. Les résultats natifs de CI 9, distincts, figurent plus bas.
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

### CI 9 : résultats et défauts réellement observés

La [CI 9, 47495236739](https://github.com/M4D135/ScanCam/actions/runs/47495236739)
correspond au commit `1e1967e464c680c53d3343666e7f89cb579c42cb` et au HTML
`362aa818…6136` décrit ci-dessus. Son premier passage n'est pas entièrement réussi.

| Volet | Résultat du premier passage | Conséquence |
| --- | --- | --- |
| Web | 181 tests, 1 ignoré ; 31 contrôles navigateur ; fichiers et HTML récupérés et vérifiés | Le cœur et les nouveaux libellés sont qualifiés dans Chromium ; services natifs simulés. |
| Android | Échec de résolution Gradle avant compilation : Maven Central répond HTTP 429 sur les dépendances | Aucun test ni binaire nouveau dans cette tentative. Une relance du seul job, après temporisation, est distincte du premier échec. Aucun changement de dépôt ou de dépendance pour contourner cette réponse. |
| iOS ordinaire | Compilation réussie ; 9 tests existants passent, capture volontairement ignorée ; Vision échoue en 16,041 s avec réponse `failed` et texte attendu absent | Le build Release appareil n'est pas atteint. La durée seule ne démontre pas la cause : le message d'erreur natif n'était pas attaché au résultat. Le fixture dépendait implicitement de l'échelle écran (3000 × 720 pixels sur écran 3× pour 1000 × 240 points). |
| Captures iOS | Trois jobs réussis, 27 PNG récupérés ; iPad relu avec libellés EN corrigés | La réussite du pilote n'établit pas à elle seule une image complète. Les sélecteurs moyen et grand iPhone restent réservés après inspection visuelle : chargement du pied ou choix de destination incomplet. |
| StoreKit local | Achat réel local vérifié et terminé ; restauration de la nouvelle instance sans retour dans la borne de 20 s malgré un événement `purchased` ; remboursement non atteint | La restauration CI 9 est en échec. Les succès complets des CI 6 et 7 restent historiques. Une notification tardive après `close()` a révélé un défaut de cycle de vie à corriger ; la cause initiale du blocage de restauration reste indéterminée. |
| Windows | Deux builds et contrôles du protocole réussis ; jeton dérivé confirmé Medium/RID 8192, non administrateur et non élevé ; création de processus refusée avec erreur 1314 | Aucun enfant lancé et aucun des huit contrôles interactifs exécuté. Le contrôle du jeton ne vaut pas preuve d'exécution de l'application. |

Artefacts web de cette référence, vérifiés en taille, SHA-256 et CRC avant extraction :

- [Navigateur et exports, 15922251297](https://github.com/M4D135/ScanCam/actions/runs/47495236739/artifacts/15922251297) : 2 942 263 octets, SHA-256 `08871b69711cb11169f09948b228d1b4ccc96cdf2bdd99db0a00345aa718da79`.
- [HTML et sources, 15922321165](https://github.com/M4D135/ScanCam/actions/runs/47495236739/artifacts/15922321165) : 4 494 747 octets, SHA-256 `b888124b980c724f99bba33b0a56010fecbb02d800e3f9a322da5b675c1fc080`.

La **seconde tentative du seul job Android**, `145600247444`, a réussi sans
changement de source : **9 tests unitaires et 2 instrumentés**, zéro échec,
erreur ou test ignoré dans la suite instrumentée. Celle-ci dure 36,198 s,
dont ML Kit hors ligne 10,696 s et le parcours de captures 22,431 s. Lint :
zéro erreur et 10 avertissements déjà connus. Les trois candidats contiennent
le HTML exact de 1 769 783 octets au SHA-256 `362aa818…6136`.
Les **9 PNG originaux, 1080 × 1920**, ont été récupérés, leurs empreintes
vérifiées et les écrans relus. DocumentsUI affiche réellement Downloads,
le nom du fichier et SAVE ; aucun enregistrement n'a été exécuté.
L'[artefact 15922414437](https://github.com/M4D135/ScanCam/actions/runs/47495236739/artifacts/15922414437)
mesure **66 369 960 octets**, SHA-256
`7afffba36eec7a67da8240c7af3887e2130dbf6e50e86abe6e1a280456c52c96`.

La [CI 10 ciblée Windows, 47496406860](https://github.com/M4D135/ScanCam/actions/runs/47496406860),
au commit `0c94718003c93888460cb861076661a43a79eca4`, ajoute une alternative
documentée de création avec le même jeton standard vérifié. Aucun privilège
n'est ajouté ou activé. Les détails et le résultat sont tenus dans
[WINDOWS.md](WINDOWS.md), les preuves mobiles dans [NATIVE.md](NATIVE.md), et
la chronologie StoreKit dans [STOREKIT-LOCAL-VALIDATION.md](STOREKIT-LOCAL-VALIDATION.md).

La [CI 11 ciblée Windows, 47497202618](https://github.com/M4D135/ScanCam/actions/runs/47497202618),
au commit `b6bdb5ae73e421f6a35acf40777603b71bf6764e`, a ensuite validé
**quatre contrôles sur huit dans chaque édition** : environnement, démarrage
isolé, document exact/pont natif/droits et collecte/relecture. Le cinquième
contrôle a rencontré une cible Annuler non identifiée de manière unique par
le pilote UI Automation dans le vrai dialogue. Ce résultat n'est pas déclaré
comme un défaut du produit ni comme une réussite d'annulation ou d'export.

La [CI 12 ciblée iOS, 47497492170](https://github.com/M4D135/ScanCam/actions/runs/47497492170)
porte le commit `6d446c2a62ec1fb82d0a05bc3cb4169e090ca11b`. Elle qualifie
le correctif de fermeture StoreKit avec deux nouveaux tests de cycle et le
fixture Vision en pixels explicites. Elle introduit aussi un contrôle du
sélecteur Fichiers via une cible XCUITest distincte ; les trois exécutions de
ce contrôle échouent dans CI12 avant d'atteindre Fichiers. Cette cible exige
nom visible, destination locale et bouton
Save activé et accessible, puis recontrôle l'état après le PNG système ; elle ne
touche pas Save. Les huit vues applicatives sont conservées même si cette
phase indépendante échoue. Les résultats exacts sont consignés dans les
rapports natifs cités ci-dessus après exécution.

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
qualifié sur appareil ni dans les magasins réels, pas prêt à soumettre, non publié.**
