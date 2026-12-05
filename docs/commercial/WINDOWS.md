# ScanCam 1.8.0 — candidat Windows

## État vérifiable

La branche commerciale ajoute un hôte C# WPF avec WebView2 dans `windows/`.
Il embarque le même `dist/ScanCam.html` que les autres éditions. Le projet
cible .NET 10 LTS et Windows 10 version 2004 ou ultérieure, x64 ou ARM64.
Cette cible de compilation n'est pas une qualification matérielle.

Au seizième passage CI, les deux véritables applications WPF ont démarré
sous un jeton standard vérifié, avec WebView2 **158.0.4370.45**, un profil
temporaire effectif et un port de diagnostic exclusivement loopback.
**Les huit contrôles ont réussi dans chacune des deux éditions** :
environnement, lancement, document/pont natif réel, collecte avec relecture,
annulation du sélecteur Windows, export JSON à la destination attendue,
persistance après fermeture puis relance, absence d'erreur de page et
fermeture finale normale. Les deux fichiers exportés ont été rouverts et
leurs empreintes vérifiées dans l'artefact téléchargé. Cette qualification
porte sur la VM Windows Server 2025 x64 de CI16, sans caméra ni magasin
associé ; elle ne qualifie pas les achats ou l'installation MSIX.
Les fenêtres sont capturées en entier à **1008 × 704**, sans redimensionnement
de pixels ; ce n'est pas une preuve de capture au format 1366 × 768.
La [preuve JSON compacte](evidence/windows-ci16.json) conserve la provenance,
les seize résultats, l'isolation, les exports, la relance et les empreintes.

Au début de ce lot, l'environnement Linux ne possédait ni .NET, ni Windows,
ni WebView2, ni les outils de signature Windows. Les résultats effectivement
obtenus après préparation de l'outillage sont consignés dans la section
« Validation » ci-dessous ; aucun test de webcam, OCR Windows ou achat n'est
présenté comme réalisé par la seule inspection du code.

| Capacité | Archive libre sans identité MSIX | Paquet avec identité réelle |
| --- | --- | --- |
| Scanner commun, listes, CSV/XLSX/JSON | Développé, suit le cœur web | Identique |
| Caméra | WebView2 HTTPS local ; essai Windows requis | Identique |
| Enregistrement natif | JSON, annulation et relance qualifiés sur la VM CI16 ; confirmation après écriture | API identique ; essai du paquet associé requis |
| Partage natif | Indisponible ; l'interface doit proposer Enregistrer | Indisponible ; Enregistrer reste disponible |
| OCR | Indisponible ; saisie manuelle | Disponible uniquement si Windows possède une langue OCR adaptée |
| Achat | Indisponible, édition gratuite | API développée ; association Partner Center et produit durable requis |

## Origine, données et navigation

L'origine est fixée à `https://app.scancam.invalid/ScanCam.html` par
`SetVirtualHostNameToFolderMapping`. Le nom ne désigne pas un serveur réseau.
Le profil est fixé au dossier `ScanCam/WebView2` du `LocalApplicationData`
de l'utilisateur, avec la redirection de paquet appliquée par Windows pour
une application installée. Une mise à jour doit conserver cette origine,
ce chemin et l'identité MSIX. Le passage d'une archive libre à un MSIX utilise
des conteneurs distincts : l'export/restauration JSON du cœur est le chemin
de transfert, sans promesse de reprise automatique.

Les navigations de premier niveau sont limitées au document embarqué ; les
cadres sont bloqués. Chaque message doit venir de ce document, avec la bonne
origine, le schéma et les limites attendues. Les objets hôtes génériques
WebView2 sont désactivés. Les liens HTTP(S) explicitement ouverts sortent
dans le navigateur système. Les requêtes HTTP(S) du lecteur vers d'autres
origines sont refusées. Ces restrictions ne bloquent pas les API natives
du magasin ni les mises à jour du runtime Microsoft.

Une seule instance écrit dans le profil. Le passage à une autre application,
la minimisation, le verrouillage de session et la fermeture notifient le
cœur pour libérer la caméra ; les opérations de reconnaissance en attente
sont annulées. Les dialogues de fichier ou du magasin font partie de
l'opération en cours. Leur ouverture ne doit pas annuler leur propre action.

## Protocole natif v2

Le bootstrap annonce `platform: 'windows'` et `protocolVersion: 2`.
Les requêtes prennent la forme `{v:2,type:'request',id,action,...}` ; les
identifiants suivent `[A-Za-z0-9._:-]{1,64}`. Les réponses sont corrélées :
`{v:2,type:'response',id,status,...}`. Les statuts sont `ok`, `cancelled`,
`unavailable` et `failed`. `cancel` cible un identifiant. Les doublons,
propriétés JSON ambiguës, schémas inconnus et messages trop grands sont
refusés. Il n'y a pas d'exécution de code fourni par une étiquette.

Les capacités fournissent les MIME CSV, JSON et XLSX réellement acceptés,
une limite fichier de 16 Mio, une limite image de 4 Mio et de 4 millions
de pixels. L'image OCR doit être un JPEG ou PNG cohérent avec le MIME.
La vérification des dimensions intervient avant la conversion en bitmap.
La reconnaissance a une limite de temps de 15 secondes ; le changement de
document empêche une réponse ancienne d'être livrée à la nouvelle page.
Une annulation termine l'attente de l'appelant ; le créneau du moteur natif
reste occupé jusqu'à sa fin effective, même si Windows ne l'interrompt pas
immédiatement. Une nouvelle image est alors refusée comme occupée, afin de
ne pas accumuler les opérations ni libérer un bitmap encore utilisé.

Pour un fichier, le JavaScript fournit uniquement un nom, un MIME admis et
du base64. Le chemin vient du sélecteur Windows. L'extension découle du MIME,
les noms réservés sont nettoyés. Une écriture temporaire dans le dossier
choisi précède le remplacement ; aucun succès n'est annoncé avant la fin.
Le partage non implémenté répond `unavailable` avec `use-save-file`.

## OCR local et limites

`Windows.Media.Ocr` utilise les composants Windows et les langues déjà
installées, sans service distant et sans seconde caméra. Le code détecte
l'identité MSIX et la disponibilité d'un moteur correspondant aux langues
de l'utilisateur avant d'annoncer l'OCR. Une absence de langue n'entraîne
pas un téléchargement automatique : l'utilisateur peut configurer Windows
ou utiliser la saisie manuelle.

Le résultat comporte le texte et les lignes, sans score artificiel ni
remplacement automatique de O/0 ou I/1. La confirmation appartient au cœur
web. Les images restent temporaires en mémoire. La disponibilité hors réseau
est celle des composants installés ; le premier usage hors ligne n'est pas
garanti sur un PC sans langue OCR installée.

## Achat durable

Une archive est gratuite par défaut. La page n'a aucune commande permettant
de changer l'édition. Le fichier natif `store-config.json` est produit lors
du build. `-Store` sans `-Package` produit aussi une archive de qualification
du parcours découverte : l'édition est Store, les achats sont indisponibles
et aucun droit payé n'est simulé. Pour un paquet commercial, une édition Store exige un nom de paquet, un Publisher et un ID
de produit durable réels. Le hôte vérifie leur concordance avec le paquet
Windows en cours ; une configuration invalide conserve l'édition Store
mais signale le magasin indisponible. Aucun identifiant d'éditeur n'est
inventé dans le dépôt.

`StoreContext` est lié au HWND WPF avec `InitializeWithWindow`. Le prix
provient de `StoreProduct.Price.FormattedPrice`. L'achat appelle l'interface
Microsoft uniquement après une demande explicite ; l'état acheté n'est
établi qu'après lecture des droits du magasin. La présence du SKU durable
dans `StoreAppLicense.AddOnLicenses` est la preuve native retenue.
`StoreLicense.IsActive` n'est pas utilisé : sa documentation précise qu'il
renvoie toujours vrai et que la collection décrit les droits valides.

`GetAppLicenseAsync` utilise le cache de licences Windows hors connexion.
Une panne de requête ne transforme pas un droit positif connu en absence
de droit. Une actualisation réussie sans le droit antérieurement présent
annonce `revoked`. Les changements de licences déclenchent une actualisation.
Une restauration relit les droits ; elle ne consomme aucun produit. La
validation reste celle du client natif et de Microsoft Store, sans serveur
métier. Elle n'est pas présentée comme inviolable dans un projet public.

Les achats réels exigent une association Partner Center, une application
et un add-on durable configurés pour le test, un compte de test et le paquet
correspondant. Leur absence constitue un blocage de qualification, jamais
une permission de simuler un achat réussi en production.

## Construire

Prérequis de construction : Node 24+, .NET 10 SDK, Windows avec PowerShell,
et Windows SDK pour MSIX. Le runtime WebView2 Evergreen est requis sur le
poste utilisateur. Un écran FR/EN explique son absence et propose le lien
Microsoft sans téléchargement ou installation automatique.

Depuis la racine :

```powershell
npm ci
npm test
npm run build
dotnet run --project windows/ScanCam.ProtocolTests --configuration Release
pwsh -File windows/build.ps1
pwsh -File windows/build.ps1 -Store
```

Le script lit la version de `package.json`, lance les tests de protocole,
publie une application autonome .NET et produit l'archive libre, puis
l'archive de découverte Store si la seconde commande est demandée. La version
de WebView2 est verrouillée à `1.0.4370.26`. Le fichier NuGet
`packages.lock.json` généré et vérifié accompagne les sources ; le script
de construction impose `RestoreLockedMode=true`.

Pour un paquet, fournir les valeurs réellement réservées dans Partner
Center ou celles d'une identité de développement explicitement choisie :

```powershell
pwsh -File windows/build.ps1 -Package -Store `
  -IdentityName $scancamIdentityName `
  -Publisher $scancamPublisher `
  -PublisherDisplayName $scancamPublisherDisplayName `
  -ProductStoreId $scancamDurableProductId
```

Les variables représentent des valeurs existantes ; ce ne sont pas des
identités de démonstration à publier. Ajouter `-Runtime win-arm64` pour la
seconde architecture. Le script crée les tailles d'icône nécessaires à
partir de l'icône du projet, valide le manifeste avec MakeAppx et produit
un **MSIX non signé**. Il ne crée ni certificat, ni achat, ni soumission,
ni release. Le répertoire de disposition du paquet est conservé pour
l'enregistrement de développement autorisé et les essais OCR.

## Test d'intégration du véritable hôte Windows

Le nouveau pilote externe `windows/integration/smoke.mjs` lance successivement
les **exécutables Release publiés** des éditions gratuite et découverte Store.
Il utilise le Playwright déjà verrouillé dans `package-lock.json`, le runtime
WebView2 installé et Windows PowerShell 5.1 pour l'automatisation du sélecteur
Windows. Il n'installe pas un second navigateur et ne remplace aucun service
natif. Les fichiers de `windows/integration/` sont exclus du contenu publié
par le projet : aucun accès de test n'est ajouté au code C# ou au HTML livré.

Le préflight interroge `GetAvailableCoreWebView2BrowserVersionString` dans
le `WebView2Loader.dll` de la publication, au moyen du helper externe
`runtime-probe.ps1`. Il consigne le HRESULT et la version détectée avant
le lancement. La présence de Microsoft Edge Stable ne suffit pas : le
runtime WebView2 est un prérequis distinct. L'inventaire de l'image CI
`windows-2025-vs2026` version `20261129.326.1` annonce Edge, mais ne garantit
pas Evergreen Runtime. Si le probe constate son absence, le runner doit
recevoir le runtime par la procédure officielle Microsoft, puis être
contrôlé à nouveau. Cela ne change ni l'application ni son archive.

Après les deux constructions, depuis la racine du dépôt sous Windows :

```powershell
./windows/integration/run-standard-user.ps1
# Pour cibler une seule édition déjà construite :
./windows/integration/run-standard-user.ps1 -Edition store
# Détection seule, sans lancer ScanCam :
powershell.exe -NoProfile -File windows/integration/runtime-probe.ps1 `
  -Executable windows/output/1.8.0/win-x64/free/publish/ScanCam.exe
```

Le lanceur externe exécute le pilote sous un jeton **standard, non élevé,
sans appartenance Administrateurs active et d'intégrité Medium**. Cette
condition est nécessaire sur les runners GitHub Windows, documentés comme
administrateurs avec UAC désactivé : les WebView2 récents ignorent les
overrides `WEBVIEW2_*` lorsque l'hôte est élevé. Le manifeste `asInvoker` de
ScanCam hérite normalement du contexte de son appelant.

Si nécessaire, `SaferCreateLevel` / `SaferComputeTokenFromLevel` avec
`SAFER_LEVELID_NORMALUSER` restreignent le jeton courant. La reprise après
CI8 ajoute `CreateRestrictedToken` avec `DISABLE_MAX_PRIVILEGE | LUA_TOKEN`
pour retirer les privilèges restants et demander un jeton LUA. Aucun flag
`SANDBOX_INERT` ou `MAKE_INERT` n'est utilisé. Le helper abaisse son intégrité
à Medium et la relit, sans jamais l'augmenter. Le rapport distingue le jeton
SAFER du jeton final et consigne l'étape exacte atteinte ; tous les critères
Medium, non administrateur et non élevé restent obligatoires.
`CreateProcessAsUser` tente le lancement suspendu dans la même session.
Si cette API renvoie précisément l'erreur 1314 et si le privilège
`SeImpersonatePrivilege` est déjà activé chez l'appelant, la reprise emploie
`CreateProcessWithTokenW` avec le même jeton vérifié et `logonFlags=0`.
Le helper ne demande ni n'active aucun privilège. Il utilise un
`STARTUPINFO` simple, sans héritage de handles, `HANDLE_LIST`,
`STARTF_USESTDHANDLES` ou `EXTENDED_STARTUPINFO_PRESENT`. Un petit enfant
Node de test ouvre ses propres journaux avec ses droits standard, puis
lance le pilote avec ces seuls descripteurs. Le bloc d'environnement Unicode
du parent est copié explicitement, sans être modifié ni journalisé.

Le jeton effectif de l'enfant est relu avant de reprendre l'exécution.
Aucun compte, registre,
politique, ACL ou fichier publié n'est modifié. Un job Windows ne contient
que le pilote et ses descendants et les termine si le pilote dépasse
15 minutes. Son code de sortie et ses journaux sont conservés dans
`standard-user-launcher.json` et les fichiers associés.

Le pilote refuse un contexte encore élevé avant de lancer ScanCam. Il
contrôle l'écriture puis la relecture dans le dossier des rapports et crée
son profil temporaire avec les droits effectivement disponibles. Il ne
compense pas un refus d'accès par une élévation ou des permissions élargies.
Le jeton de WPF est vérifié de nouveau avant toute interaction avec son DOM.

Le lancement reçoit uniquement dans son environnement enfant les variables
officielles `WEBVIEW2_USER_DATA_FOLDER` et
`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`. Un répertoire temporaire propre au
test isole les données ; le débogueur écoute un port aléatoire sur loopback.
Avant toute saisie ou capture, le pilote contrôle dans Windows que le runtime
descend bien du processus lancé, que son `--user-data-dir` effectif appartient
à ce répertoire et que ce même processus possède le port, exclusivement sur
`127.0.0.1` ou `::1`. Microsoft documente le remplacement du paramètre de
`CreateAsync` par cette variable d'environnement. Aucun réglage du registre
ou de l'environnement global n'est changé.

Le test refuse de démarrer lorsqu'une instance ScanCam existe déjà. Il ne la
ferme pas et n'efface pas un profil utilisateur. Sa fermeture et son nettoyage
ne ciblent que son propre processus et le dossier temporaire portant son
marqueur unique. Les deux éditions sont exécutées séparément, conformément
au verrou d'instance de l'application.

| Contrôle effectif | Preuve attendue |
| --- | --- |
| Origine HTTPS locale et version | URL exacte, contexte sécurisé, version du PE et du lecteur, SHA-256 du HTML réellement servi identique au HTML publié |
| Pont natif réel | Objet figé, protocole v2, réponses corrélées, édition et limites exactes ; OCR et achats indisponibles, aucun droit acheté ni prix inventé |
| Collecte puis relecture | Formulaire de l'interface, identifiant fictif, série longue avec zéros, référence `O0I1-DEMO` ; une fiche, deux lectures et deux entrées du journal |
| Annulation native | Vrai `SaveFileDialog`, bouton Annuler via UI Automation, réponse native `cancelled`, inventaire intact et aucun export créé |
| Sauvegarde native | JSON produit par le bouton de l'interface, chemin choisi dans le vrai sélecteur, réponse `ok`, fichier rouvert puis listes et journal comparés |
| Persistance | Fermeture normale de WPF puis second lancement dans le même profil isolé ; données et journal inchangés |

Le contrôle de l'empreinte relit la ressource du document chargé avec
`Page.getResourceTree` puis `Page.getResourceContent` dans la session CDP
du seul WebView2 vérifié. Il exige le cadre principal, l'URL embarquée et
le même SHA-256 que le fichier publié. Il ne sérialise pas le DOM et ne
réexécute pas de `fetch` dans la page : la politique livrée
`connect-src 'none'` reste appliquée, sans désactivation ni interception.

Après l'échec UI Automation de CI11, le pilote consigne les propriétés
d'au plus 128 boutons, éditeurs et listes combinées du seul dialogue natif
de ce processus. Les valeurs des champs ne sont pas relevées. Le ciblage exige un contrôle unique, visible et
activé, par identifiant ou par libellé exact déjà observé (`Save`, `Cancel`,
`File name:`). Le nom de fichier peut aussi être le seul éditeur du conteneur
`FileNameControlHost`. Le processus et, lorsqu'il existe, le HWND enfant
doivent correspondre au dialogue exact. `InvokePattern` reste obligatoire
pour les boutons. Après CI15, l'écriture utilise une seule voie native :
`EM_SETSEL(0, -1)` puis `EM_REPLACESEL` au HWND de l'Edit `1001`
effectivement observé dans le ComboBox `FileNameControlHost`. Le contrôle
doit avoir le focus et son dialogue être au premier plan avant et après
l'opération. Chaque message revérifie le processus, la classe `Edit`, son
parent, son appartenance au dialogue et son état visible/activé.
`SendMessageTimeoutW` borne chaque envoi à deux secondes. Le chemin est
ensuite relu dans le ComboBox et l'Edit : les deux doivent contenir la
destination neuve autorisée dans le dossier du test, avant le même Invoke
sur Save. Les anciens setters `ValuePattern` sont retirés ; aucune
notification conjecturée du parent ni saisie clavier globale n'est ajoutée.
Le nom confirmé par le pont et la relecture du fichier à la destination
prévue restent les preuves décisives ; CI16 les obtient dans les deux éditions.
Un diagnostic JSON borné accompagne la capture même si la sélection échoue.

La reprise après CI13 charge explicitement l'assembly Microsoft
`UIAutomationClientsideProviders` de .NET Framework et l'enregistre avec
`ClientSettings.RegisterClientSideProviderAssembly`, uniquement dans le
processus externe du pilote. Le nom attendu de l'assembly est vérifié ;
sa version et son jeton public doivent correspondre à ceux du client UIA
Microsoft installé.
Une méthode C# ordinaire appelle cette API ; l'initialisation automatique
des proxys inspecte la pile appelante et ne réessaie pas après un échec.
Le rapport conserve l'identité, l'emplacement et le résultat effectif de
l'enregistrement. Il n'y a pas de fournisseur maison ni de repli par clic,
registre, élévation ou modification du code produit. Les deux messages
documentés d'édition du texte décrits ci-dessus ne remplacent ni le
fournisseur UIA ni l'action native d'enregistrement.
CI14 prouve cet enregistrement et l'apparition des contrôles Win32 attendus,
avec les mêmes gardes de sélection et les vrais patterns natifs.

Les rapports se trouvent dans `windows/output/integration/`, avec un
`summary.json` par édition, les versions observées, empreintes, réponses
natives et résultats de chaque étape. Le JSON exporté et les PNG sont
conservés. Les images du contenu viennent du **vrai contrôle WebView2 de
l'application WPF**, avec les données fictives saisies. Une capture de la
fenêtre ou du sélecteur système est ajoutée si le bureau Windows est
interactif et si la fenêtre cible peut être placée au premier plan ; à défaut,
le rapport conserve la raison et ne présente pas une capture Chromium de
substitution. Les éventuelles dimensions tronquées par le bureau du runner
sont signalées : ces PNG ne sont pas automatiquement des visuels de magasin.
Le pilote mesure désormais le bureau, la zone de travail hors barre des
tâches et les dimensions avant/après de sa propre fenêtre. `SetWindowPos`
réduit ou déplace uniquement celle-ci pour la faire tenir dans cette zone,
avec une marge de huit pixels ; la taille minimale imposée par l'application
reste respectée par Windows. Les sélecteurs du test font l'objet du même
ajustement si nécessaire. Aucune résolution d'écran ni aucun pixel du PNG
n'est redimensionné. Les dimensions réelles et un éventuel échec de mise en
place sont consignés ; le format de magasin 1366 × 768 n'est pas déclaré
qualifié tant qu'il n'a pas été réellement obtenu et relu.

**État au cinquième passage CI :** les deux publications et leurs 46 contrôles
de protocole ont réussi, mais le pilote n'a pas obtenu de point de connexion
WebView2 dans les 60 secondes imparties, pour aucune édition. Les processus
WPF sont restés ouverts et ont accepté la fermeture normale ; cela ne prouve
pas que WebView2 ait été initialisé. Le résultat ne qualifie donc pas encore
le pont exécuté, la collecte, les dialogues ou la persistance. Aucun PNG ni
export n'a été produit. Le diagnostic initial n'établit pas si le runtime
était absent ou si une autre erreur d'initialisation est intervenue.

La reprise ajoute la détection du runtime décrite plus haut. En cas d'échec
du point de connexion, elle relève uniquement les processus descendants du
PID de test, la présence et la conformité de leurs arguments de profil/port,
les écouteurs associés et le message de démarrage natif WPF `StartupMessage`.
Elle ne lit ni le DOM, ni les données métier, ni une capture d'un profil dont
l'isolation n'a pas été vérifiée. Les résultats de CI6 précisent maintenant
ce point : WebView2 **158.0.4370.45** était déjà installé (`installed: false`,
HRESULT nul). Chaque hôte a créé des processus `msedgewebview2.exe`, mais
leurs profils ne correspondaient pas au répertoire demandé et aucun ne
portait le port de débogage demandé. Le message WPF de démarrage n'était
pas visible ou identifiable. **Pour chaque édition : un contrôle sur huit
réussi, le deuxième échoué, six non atteints ; zéro PNG et zéro export.**
Le test n'a pas interagi avec le contenu du profil non vérifié.

Ce résultat correspond à la restriction Microsoft des overrides en contexte
élevé, combinée au contexte administrateur documenté du runner ; le premier
rapport ne mesurait pas encore le jeton du processus. CI7 mesure désormais
le jeton de l'appelant : **High, RID 12288, élevé et administrateur**.
Les helpers C# du lanceur ont compilé sur Windows, mais une erreur de
résolution du chemin de Node a arrêté ce passage avant toute création de
jeton dérivé ou lancement d'enfant. Les huit contrôles de parcours n'ont
donc pas démarré dans CI7. La résolution sélectionne désormais explicitement
le premier `ApplicationInfo.Path`, vérifie séparément les chemins de Node
et du pilote et les consigne dans le rapport. À ce passage, la réduction
effective des privilèges et le parcours n'étaient pas encore confirmés.
Aucune modification du code produit n'a été effectuée pour ce diagnostic.

CI8 confirme la correction des chemins : deux candidats Node étaient
présents, le premier chemin sélectionné et celui du pilote existent.
Le jeton SAFER obtenu est **Medium, RID 8192, sans appartenance
Administrateurs active**, mais `TokenElevation` reste vrai. Le lanceur
refuse donc ce jeton avant de créer un enfant : aucun garde-fou n'est retiré
pour obtenir artificiellement un succès. Le filtre LUA supplémentaire
décrit ci-dessus a ensuite été exécuté par CI9 ; à ce passage CI8, le contexte
standard et les huit contrôles de parcours n'étaient pas encore qualifiés.

CI9 prouve désormais le résultat du filtre : le jeton final est **Medium,
RID 8192, non administrateur et non élevé**. Son contrôle réussit.
La création du processus échoue ensuite avec l'erreur Windows **1314,
privilège requis absent**, avant tout enfant. Les huit contrôles restent
non exécutés ; cette preuve de jeton dérivé n'est pas une preuve de lancement
de ScanCam. L'alternative `CreateProcessWithTokenW` décrite plus haut,
ajoutée au helper, est exécutée par CI10 avec les mêmes contrôles sur
l'enfant suspendu avant reprise.

CI10 prouve le lancement par **`CreateProcessWithTokenW`**, après l'erreur
1314 de la première API et la vérification d'un privilège d'usurpation déjà
activé. Le jeton dérivé, le véritable enfant suspendu puis les deux hôtes WPF
sont **Medium, RID 8192, non administrateurs et non élevés**. Les dossiers
temporaires et rapports sont accessibles avec ces droits, sans changement
de permissions. Les deux contrôles d'environnement et de lancement passent :
les profils `EBWebView` restent sous les répertoires temporaires uniques,
les ports appartiennent à leurs processus WebView2 et n'écoutent que
`127.0.0.1`. Les profils de test ont été supprimés après fermeture.

Le troisième contrôle échoue immédiatement sur le `fetch(location.href)`
du pilote. La CSP livrée impose `connect-src 'none'` ; cette connexion est
donc interdite comme prévu. La reprise décrite plus haut utilise le document
déjà chargé via CDP et attend la relance. Les assertions du pont réel,
la collecte, les dialogues et la persistance ne sont pas déclarés réussis.
**Par édition : deux contrôles réussis, un échoué, cinq non atteints ; aucun
export.** Deux PNG par édition montrent le scanner vide du vrai hôte :
surface WebView2 de **1028 × 749**, fenêtre de **966 × 738** tronquée par
le bureau (`clipped: true`). Aucune donnée ni réponse native n'est simulée.
La reprise adapte la fenêtre du test au bureau, sans étirer ces images.

CI11 confirme le contrôle CDP : le document principal chargé contient les
**1 769 783 octets attendus**, avec le SHA-256 exact de la publication.
L'origine est HTTPS locale et sécurisée ; `ScanCamHost` est figé, annonce
Windows et le protocole 2, et échange de vraies réponses natives corrélées.
Les éditions annoncées correspondent aux deux configurations. Les limites
fichier/image et les trois MIME sont conformes ; OCR et achats restent
indisponibles, `owned` est faux et aucun prix n'est fabriqué. L'état natif
est `discovery` pour l'édition gratuite et `unavailable` pour la variante
Store non associée.

Le formulaire manuel enregistre puis relit la même fiche deux fois :
**une fiche, un compteur de deux lectures et deux entrées du journal**,
avec la série longue commençant par des zéros et la référence `O0I1-DEMO`
conservées exactement. Le vrai `SaveFileDialog` s'ouvre ensuite. Son image
montre les boutons `Save` et `Cancel`, mais la sélection initiale fondée
uniquement sur l'ID UIA `2` échoue ; son rapport ne permet pas de distinguer
l'absence de cet ID d'une ambiguïté. La reprise décrite ci-dessus observe
les contrôles et les cible plus précisément.

**Par édition dans CI11 : quatre contrôles réussis, un échoué, trois non
atteints ; aucun export.** Le bureau mesure **1024 × 768**, la zone de travail
**1024 × 720** et la fenêtre ajustée **1008 × 704** à la position `(8,8)`.
Les captures de fenêtre portent `clipped: false` ; la surface WebView2
mesure **992 × 665**, à l'échelle 1. Cinq PNG par édition sont conservés :
inventaire et état d'échec en vues WebView2/fenêtre, ainsi que le dialogue
natif. Les résultats restent ceux d'une VM Windows Server 2025, sans caméra
physique ni magasin associé.

CI13 reproduit les quatre réussites des deux éditions avec le HTML commun
actualisé : **1 770 182 octets**, SHA-256
`143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e`.
Les diagnostics UIA du dialogue sont cette fois conservés. Ils montrent
**34 contrôles par édition** : neuf boutons du contenu DirectUI et
25 éditeurs de propriétés de colonnes ou de recherche. Aucun ne représente
Save, Cancel ou le champ de nom de fichier, bien que leurs images montrent
ces contrôles visibles. Aucun candidat n'a donc été rejeté à cause du
libellé ou de l'unicité. Ce résultat soutient la piste d'un fournisseur
client Win32 manquant ; il ne mesure pas à lui seul le chargement effectif
de l'assembly. La reprise décrite plus haut rend cet enregistrement explicite
et observable. Les captures du sélecteur mesurent **625 × 480**, sans
troncature ; les autres dimensions et l'isolation restent conformes à CI11.

CI14 confirme l'enregistrement de **UIAutomationClientsideProviders 4.0.0.0**
depuis le GAC Microsoft. Chaque dialogue expose alors **59 contrôles**, dont
Save `1`, Cancel `2`, l'Edit `1001` et son parent ComboBox
`FileNameControlHost`, avec leurs HWND et processus vérifiés. L'annulation
réelle renvoie `cancelled`, conserve l'inventaire et ne crée pas d'export.

L'essai Save échoue malgré la relecture du texte saisi dans l'Edit. Pour
l'édition gratuite, le dialogue ferme et le pont confirme le nom initial
`ScanCam-sauvegarde-2026-12-05.json`. Le fichier a réellement été écrit dans
le dossier `free/publish`, à une destination différente de celle demandée
par le test. La variante Store ouvre ensuite une confirmation d'écrasement
de ce même fichier ; le pilote ne l'accepte pas. **Le contrôle 6 reste un
échec dans les deux éditions**, sans réussite implicite de l'export attendu.

La source Microsoft du fournisseur Edit n'envoie que `WM_SETTEXT` pour
`SetValue`, tandis que celle du fournisseur ComboBox notifie en plus son
parent de la modification. Cette différence a motivé l'essai CI15 via le
`ValuePattern` du ComboBox exact ; elle ne prouvait pas le callback exécuté
pour le conteneur observé, de classe `AppControlHost`.

CI15 a bien exécuté ce setter et relu le chemin attendu dans le parent
**et** son enfant, selon les deux rapports `save-dialog.json`. Il reproduit
pourtant l'enregistrement Free au nom initial et la confirmation
d'écrasement Store. Le changement de setter ne suffit donc pas sur ce
dialogue. Les cinq premiers contrôles restent réussis ; le sixième échoue
et les deux derniers ne sont pas atteints. La nouvelle saisie adressée à
l'Edit, décrite plus haut, remplace ce setter dans le pilote externe.
Microsoft documente la sélection et le remplacement du texte ; CI16
confirme désormais que cette voie fait retenir le chemin demandé dans ce
dialogue précis. Aucun changement du produit ni assouplissement de la
destination n'a été ajouté.

CI16 termine les deux parcours avec **huit réussites chacun**. Les réponses
natives renvoient exactement les noms uniques demandés, les JSON existent
dans les dossiers `integration/free` et `integration/store`, et leur contenu
correspond aux listes et au journal en mémoire. La fermeture est normale ;
un second processus WPF de chaque édition retrouve la même fiche, ses deux
lectures, les identifiants texte et les deux événements du journal dans le
même profil temporaire. Les quatre processus observés sont Medium
(`8192`), sans groupe administrateur activé ni élévation ; leurs écouteurs
sont limités à `127.0.0.1`. Les deux profils sont distincts entre éditions,
puis supprimés après les contrôles. Aucune erreur de page ni terminaison
forcée du processus de test n'est relevée.

| Contrôle CI16 | Gratuit | Découverte Store |
| --- | --- | --- |
| Environnement et distribution publiée | Réussi | Réussi |
| WPF réel, jeton standard, profil et port vérifiés | Réussi | Réussi |
| Document, version, pont, capacités et droits réels | Réussi | Réussi |
| Collecte manuelle puis relecture | Réussi | Réussi |
| Annulation du sélecteur natif | Réussi | Réussi |
| Export JSON natif et relecture du fichier | Réussi | Réussi |
| Fermeture et relance avec persistance | Réussi | Réussi |
| Absence d'erreur de page et fermeture finale | Réussi | Réussi |

Un échec du lancement, de l'isolation, du pont, du sélecteur ou de la
persistance donne un code de sortie non nul. Les artefacts sont à récupérer
même en cas d'échec.
Ce parcours ne qualifie ni caméra physique, ni OCR Windows, ni achat ou
restauration Microsoft Store, ni installation MSIX, ni machine ARM64.

Références : [variables officielles WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/webview2-idl),
[Playwright et WebView2](https://playwright.dev/docs/webview2),
[automatisation native et WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/how-to/webdriver),
[ValuePattern](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.valuepattern.setvalue)
et [InvokePattern](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.invokepattern),
[EM_SETSEL](https://learn.microsoft.com/en-us/windows/win32/controls/em-setsel),
[EM_REPLACESEL](https://learn.microsoft.com/en-us/windows/win32/controls/em-replacesel)
et [SendMessageTimeoutW](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendmessagetimeoutw),
[distribution et détection du runtime Microsoft](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution),
[inventaire exact du runner CI5](https://github.com/actions/runner-images/blob/win25-vs2026/20261129.326/images/windows/Windows2025-VS2026-Readme.md),
[restrictions des hôtes WebView2 élevés](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security#for-an-elevated-host-app-use-appropriate-override-flags),
[privilèges des runners GitHub](https://docs.github.com/en/actions/reference/runners/github-hosted-runners#administrative-privileges),
[SaferCreateLevel](https://learn.microsoft.com/en-us/windows/win32/api/winsafer/nf-winsafer-safercreatelevel),
[SaferComputeTokenFromLevel](https://learn.microsoft.com/en-us/windows/win32/api/winsafer/nf-winsafer-safercomputetokenfromlevel)
et [CreateProcessAsUser](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessasuserw),
[CreateRestrictedToken et flags LUA](https://learn.microsoft.com/en-us/windows/win32/api/securitybaseapi/nf-securitybaseapi-createrestrictedtoken).

Pour la reprise après erreur 1314 :
[CreateProcessWithTokenW](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-createprocesswithtokenw),
[conditions d'héritage de HANDLE_LIST](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-updateprocthreadattribute)
et [ResumeThread](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-resumethread).

Pour la reprise après CI10 : [ressources du document via CDP](https://chromedevtools.github.io/devtools-protocol/tot/Page/#method-getResourceContent),
[directive CSP connect-src](https://www.w3.org/TR/CSP3/#directive-connect-src),
[SetWindowPos](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowpos)
et [zone de travail Windows](https://learn.microsoft.com/en-us/dotnet/api/system.windows.forms.screen.workingarea).

Pour le ciblage du dialogue : [portée des AutomationId](https://learn.microsoft.com/en-us/dotnet/framework/ui-automation/use-the-automationid-property),
[TryGetCurrentPattern](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.automationelement.trygetcurrentpattern)
et [IsChild](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-ischild).
Pour les fournisseurs Win32 : [support Microsoft des contrôles standard](https://learn.microsoft.com/en-us/dotnet/framework/ui-automation/ui-automation-support-for-standard-controls),
[RegisterClientSideProviderAssembly](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.clientsettings.registerclientsideproviderassembly)
et [implémentation officielle du chargement des proxys](https://github.com/dotnet/wpf/blob/main/src/Microsoft.DotNet.Wpf/src/UIAutomation/UIAutomationClient/MS/Internal/Automation/ProxyManager.cs).
Pour la reprise du nom de fichier : [fournisseur Microsoft Edit](https://github.com/dotnet/wpf/blob/bddc4298f5d714c9bc5d8a7441a14ef415c4be32/src/Microsoft.DotNet.Wpf/src/UIAutomation/UIAutomationClientSideProviders/MS/Internal/AutomationProxies/WindowsEditBox.cs)
et [fournisseur Microsoft ComboBox](https://github.com/dotnet/wpf/blob/bddc4298f5d714c9bc5d8a7441a14ef415c4be32/src/Microsoft.DotNet.Wpf/src/UIAutomation/UIAutomationClientSideProviders/MS/Internal/AutomationProxies/WindowsComboBox.cs).

## Validation

Exécution locale effectuée sur Linux Debian 13, SDK .NET 10.0.404 et runtime
10.0.15, sources de la branche commerciale basées sur `632ba88` : **46
contrôles du protocole réussis**. Les manifestes/projets XAML sont également
analysés comme XML valide. Le SDK a été téléchargé depuis la source officielle
et son SHA-512 vérifié.

La compilation WPF vers `net10.0-windows10.0.19041.0/win-x64` a réussi
avec **zéro avertissement et zéro erreur**. La publication autonome x64 et
le script `windows/build.ps1 -Store` ont également été exécutés, avec le
verrouillage NuGet activé et PowerShell 7.7.0 installé temporairement depuis
sa distribution officielle vérifiée par SHA-256. L'archive produite contient
un exécutable PE x64, le lecteur HTML, les ressources .NET/WebView2, la
configuration de découverte Store et les notices de redistribution.

Le [troisième passage CI, exécution 47447390992](https://github.com/M4D135/ScanCam/actions/runs/47447390992),
au commit `3f1793cf21f14fcb68a9ee04d3d2de01129dc55c`, a également réussi le job
Windows et produit l'artefact Actions **15900911201**. Il s'agit d'une preuve
de construction sur le runner Windows, distincte d'un lancement interactif.
À ce passage, le navigateur, la caméra, l'OCR, les dialogues et les achats
n'avaient pas été qualifiés sur Windows. Le MSIX n'est pas construit : l'identité
réelle et les informations Partner Center ne sont pas fournies.

Le [cinquième passage CI, exécution 47490442697](https://github.com/M4D135/ScanCam/actions/runs/47490442697),
au commit `a670161d120ea928b6e2c903c1474bf8ac7854d4`, conserve une compilation
et une publication réussies pour les deux éditions. Le job Windows
`145581721439` échoue ensuite sur le test d'intégration décrit ci-dessus.
L'[artefact de diagnostic 15919848585](https://github.com/M4D135/ScanCam/actions/runs/47490442697/artifacts/15919848585)
a été téléchargé et contrôlé avant extraction : 291 325 293 octets,
SHA-256 `9ebb525718247195d3c42adcf32130031effb9d7530957d81cdd3b3907c355f8`.
Ses rapports `integration/free/summary.json` et
`integration/store/summary.json` attestent de l'échec de démarrage, sans
résultat positif implicite pour les étapes non atteintes.

Le [sixième passage CI, exécution 47492043510](https://github.com/M4D135/ScanCam/actions/runs/47492043510),
au commit `f23d615e1521e33fa6771944e67f64f1f898958a`, a également construit
les deux éditions et réussi les 46 contrôles du protocole par édition.
Son job Windows `145586752894` échoue au deuxième contrôle d'intégration,
comme décrit plus haut. L'[artefact 15920787108](https://github.com/M4D135/ScanCam/actions/runs/47492043510/artifacts/15920787108)
contient les rapports de démarrage et le probe : **291 325 537 octets**,
SHA-256 `b39c263f5b9cfaa0c3dfcfea9beb51c29e116729f254e4567108d4a71f36ff7d`,
vérifié avant extraction bornée. Le HTML embarqué des deux éditions retrouve
l'empreinte qualifiée `9ab979986a14f73ea3448a56b2d73f81a59329a2cc07b62bfb002e9722b8cbc8`
après normalisation des fins de ligne à la construction.

Le [septième passage CI, exécution 47493731972](https://github.com/M4D135/ScanCam/actions/runs/47493731972),
au commit `6fd6b84fa636f15c0a41374d71c267a172a4d896`, a réussi la construction,
les contrôles de protocole et le probe WebView2. Le job Windows
`145592023804` s'arrête dans le lanceur externe avant Node, avec zéro enfant,
zéro parcours exécuté, zéro PNG et zéro export. Le rapport du lanceur
confirme le contexte élevé décrit ci-dessus ; il n'annonce aucun jeton
standard obtenu.

L'[artefact 15921473487](https://github.com/M4D135/ScanCam/actions/runs/47493731972/artifacts/15921473487)
a été vérifié avant extraction bornée : **291 324 503 octets**, SHA-256
`18f515b5ba02ae3a8c0f2bc4a73a8e5d733ddd4837fa239afc37e22e213f223e`.
Le HTML actualisé pour les libellés de l'interface a été rouvert dans chaque
publication : **1 764 853 octets**, SHA-256
`5de2925a7922b00c7020b2440acb4c1154b4471bacf3979f60e856df3b4b5dcc`,
identique à l'empreinte attendue de ce commit. Les modifications du lanceur
de test n'affectent ni le HTML ni les binaires distribués.

Le [huitième passage CI, exécution 47494334782](https://github.com/M4D135/ScanCam/actions/runs/47494334782),
au commit `b699f6ace29ae6c57890e2348cfc25efed01aae9`, cible Windows ; les
autres plateformes sont explicitement ignorées par le routage des changements.
Le job `145593977445` construit les deux éditions et réussit le protocole
et le probe, puis échoue au contrôle du jeton SAFER décrit plus haut.
L'[artefact 15921748484](https://github.com/M4D135/ScanCam/actions/runs/47494334782/artifacts/15921748484)
contient uniquement les diagnostics de prérequis et du lanceur pour ce
parcours : zéro processus enfant, zéro PNG et zéro export. Il a été contrôlé
avant extraction bornée : **291 324 619 octets**, SHA-256
`0a6096864fa2ac9e2598d2fbca5b8b56d62f65ada2b464fcf313d8d6aadac070`.
Les deux HTML embarqués conservent les 1 764 853 octets et l'empreinte
`5de2925a7922b00c7020b2440acb4c1154b4471bacf3979f60e856df3b4b5dcc` de CI7.

Le [neuvième passage CI, exécution 47495236739](https://github.com/M4D135/ScanCam/actions/runs/47495236739),
au commit `1e1967e464c680c53d3343666e7f89cb579c42cb`, construit les deux
éditions et réussit leurs contrôles de protocole et le probe WebView2.
Le job Windows `145596772706` échoue dans le lanceur externe après acceptation
du jeton LUA, avant tout enfant. L'[artefact 15922097340](https://github.com/M4D135/ScanCam/actions/runs/47495236739/artifacts/15922097340)
a été vérifié avant extraction bornée : **291 332 210 octets**, SHA-256
`8b52eb28fddcb8ba8fd41e993072710b13407bc13dea125042fdd73683f9c4c0`.
Il contient le rapport du lanceur, le probe et deux journaux vides ; aucun
PNG ni export. Le HTML actualisé pour les libellés de l'interface est
identique dans les deux publications : **1 769 783 octets**, SHA-256
`362aa8186c202e88c079c48374c1f12d884f39c26a6e0933d468380746c06136`.

Le [dixième passage CI, exécution 47496406860](https://github.com/M4D135/ScanCam/actions/runs/47496406860),
au commit `0c94718003c93888460cb861076661a43a79eca4`, construit les deux
éditions et réussit leurs contrôles de protocole et le probe WebView2.
Le job Windows `145600425963` atteint le troisième contrôle d'intégration,
avec les preuves de lancement standard, d'isolation et les PNG décrits
ci-dessus. Le runtime était déjà présent ; aucun installateur n'a été lancé.
L'[artefact 15922547126](https://github.com/M4D135/ScanCam/actions/runs/47496406860/artifacts/15922547126)
a été vérifié avant extraction bornée : **291 961 695 octets**, SHA-256
`7718aa772415904d9397b3fb147d90751161fecd15bdf892a9725588073e6441`.
Les diagnostics sont extraits localement dans `artifacts/ci10-windows/`.
Le HTML a été rouvert indépendamment dans les deux publications :
**1 769 783 octets**, SHA-256
`362aa8186c202e88c079c48374c1f12d884f39c26a6e0933d468380746c06136`,
identique à l'empreinte attendue de ce commit. Le changement de pilote
proposé après cet échec n'affecte ni cette CSP ni les binaires distribués.

Le [onzième passage CI, exécution 47497202618](https://github.com/M4D135/ScanCam/actions/runs/47497202618),
au commit `b6bdb5ae73e421f6a35acf40777603b71bf6764e`, cible uniquement Windows.
Les builds, contrôles du protocole et prérequis réussissent. Le job
`145602904751` atteint le cinquième contrôle et conserve les preuves du
document, du pont réel, de la collecte et des fenêtres décrites plus haut.
L'[artefact 15922604859](https://github.com/M4D135/ScanCam/actions/runs/47497202618/artifacts/15922604859)
a été contrôlé avant extraction bornée : **292 035 862 octets**, SHA-256
`a8ab1806db5403f5fff909ff484e33682fc98b5d77d10a64d9ac18ebce91c138`.
Les diagnostics et les dix PNG sont dans `artifacts/ci11-windows/`. Le HTML
rouvert dans les deux publications reste identique aux **1 769 783 octets**
et au SHA-256 `362aa8186c202e88c079c48374c1f12d884f39c26a6e0933d468380746c06136`
attendus, également retrouvés par le contrôle du document exécuté via CDP.

Le [treizième passage CI, exécution 47500141182](https://github.com/M4D135/ScanCam/actions/runs/47500141182),
au commit `b1d43408c48bca65c635dfc6a5055c7925247cc3`, réussit les builds,
contrôles du protocole et prérequis, puis son job Windows `145612104795`
s'arrête au cinquième contrôle comme décrit ci-dessus. L'[artefact 15923889478](https://github.com/M4D135/ScanCam/actions/runs/47500141182/artifacts/15923889478)
a été vérifié avant extraction bornée : **292 043 706 octets**, SHA-256
`f427a15078d21cb4af50a4f5304df8bf624e748442f60bec7549dad9a9de6cec`.
Les diagnostics, les deux JSON UIA et les dix PNG sont dans
`artifacts/ci13-windows/`. Aucun export n'a été créé. Les deux fichiers HTML rouverts
dans les publications et les deux documents exécutés via CDP ont les
**1 770 182 octets** et le SHA-256
`143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e`
attendus. Les profils temporaires ont été supprimés ; aucune donnée d'un
profil utilisateur existant n'a été utilisée pour ces parcours.

Le [quatorzième passage CI, exécution 47501130333](https://github.com/M4D135/ScanCam/actions/runs/47501130333),
au commit `5b244e734c7002a3fbf3037836304d70fcf7276d`, réussit les builds,
le protocole et le prérequis, puis son job Windows `145615201789` atteint
le sixième contrôle. L'[artefact 15924429246](https://github.com/M4D135/ScanCam/actions/runs/47501130333/artifacts/15924429246)
a été vérifié avant extraction bornée : **292 062 433 octets**, SHA-256
`cf650ecce9f8deaabb754ff412edcbcbbf8740de8476a37c18c463556ee8f035`.
Les preuves sont dans `artifacts/ci14-windows/`, avec quatre rapports de
dialogue et douze PNG. Le HTML publié et chargé conserve les **1 770 182
octets** et le SHA-256 `143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e`.

Le fichier Free écrit à la destination inattendue a également été relu
indépendamment dans cet artefact : **3 411 octets**, SHA-256
`8fa915dcaa07089d4d04eb8ddf36a4693e629f5c48d813d305e1570f31a4b602`.
Il contient bien la sauvegarde fictive attendue : une fiche, deux lectures,
deux événements et les identifiants texte intacts. Sa copie locale
`unexpected-native-export.json` et `unexpected-export-verification.json`
conservent cette preuve limitée : **la destination attendue n'a pas été
atteinte et le contrôle 6 n'est pas validé**. Le second scénario n'a pas
confirmé son écrasement. Ces écritures concernent uniquement les sorties
éphémères du test ; les profils temporaires ont été supprimés.

Le [quinzième passage CI, exécution 47501982455](https://github.com/M4D135/ScanCam/actions/runs/47501982455),
au commit `d7f68e93c1f0a2956861b0ff295fe7df00259d50`, réussit les builds,
le protocole et le prérequis, puis son job Windows `145617883365` reproduit
les cinq réussites et l'échec du sixième contrôle par édition.
L'[artefact 15925615356](https://github.com/M4D135/ScanCam/actions/runs/47501982455/artifacts/15925615356)
a été vérifié avant extraction bornée : **292 065 175 octets**, SHA-256
`e2887ef7ccdf9a0e451e772d9c2358c34cf392d0df263dc51f3fdb06f484232f`.
Les quatre rapports de dialogue et les douze PNG sont conservés dans
`artifacts/ci15-windows/`. Les deux publications et les documents chargés
conservent le HTML commun de **1 770 182 octets**, SHA-256
`143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e`.
Les captures de fenêtre mesurent toujours **1008 × 704**, avec
`clipped: false`, et celles du sélecteur **625 × 480**.

Le fichier Free écrit au nom initial dans cet artefact a été relu :
**3 411 octets**, SHA-256
`d815718bfded994557f412bf824f327ab4ff449a8640b475688e120adecb7434`.
Il contient la sauvegarde fictive attendue mais n'atteint pas le chemin
demandé. Les copies `unexpected-native-export.json` et
`unexpected-export-verification.json` en consignent la portée limitée.
La confirmation d'écrasement Store n'a pas été acceptée. Les profils
temporaires ont été supprimés ; la persistance n'avait pas encore été
exécutée dans ce passage.

Le [seizième passage CI, exécution 47503250138](https://github.com/M4D135/ScanCam/actions/runs/47503250138),
au commit `9044e5e611fd37604d91e7a3671d121bf60a6dc9`, réussit les builds,
les 46 contrôles du protocole par édition, le prérequis et les deux parcours
de huit contrôles du job Windows `145621806850`. Cette exécution est ciblée
Windows : les jobs web, Android et iOS sont explicitement ignorés.
WebView2 **158.0.4370.45** était déjà présent ; aucun installateur n'a été
exécuté. L'[artefact 15926220174](https://github.com/M4D135/ScanCam/actions/runs/47503250138/artifacts/15926220174)
a été contrôlé avant extraction bornée : **292 100 843 octets**, SHA-256
`e60ba7d9f80e576cb1c4bb007a4f477efd707fe798e7176314e6a0f481cc5109`.
Ses rapports, les deux exports et les douze PNG sont conservés dans
`artifacts/ci16-windows/`. Les octets publiés et les documents chargés
conservent le HTML commun de **1 770 182 octets**, SHA-256
`143e900c31dfd2424ab9bd8f35e3022930885eaa3489e91109571d0bc032c49e`.

| Export JSON réel CI16 | Octets | SHA-256 |
| --- | ---: | --- |
| Gratuit : `native-backup-88195cdd-5629-4b72-8c0d-ec872c68eef7.json` | 3 411 | `0e43b28c4b5cfbf18ac33b51a58fa3469ac3a38a82af759d963552f458866f44` |
| Store : `native-backup-6b55e8f7-f4c7-48f9-85d9-fa6c2dc8f8c0.json` | 3 416 | `3782b39ff7c5c33fbeb541c64985270ba4790675d62f522c6f0ae3dedb84041e` |

Chaque fichier contient une sauvegarde `scancam-backup` v1, schéma 2,
avec une liste, une fiche, deux lectures et deux événements. La série
`000012345678901234567890` et la référence `O0I1-DEMO` restent du texte.
Le nom du fichier présent correspond exactement à celui confirmé par le
pont. Les captures après relance montrent une fiche et deux lectures dans
les fenêtres WPF complètes, **1008 × 704**, avec `clipped: false`. Les vues
WebView2 mesurent **992 × 665** ; les sélecteurs **625 × 480**. Les images du
sélecteur sont prises avant la modification du nom : les fichiers et les
réponses natives, et non le texte visible sur ces PNG, prouvent l'export.

Les ZIPs portables inclus dans cet artefact ont également été empreintés :

| Archive CI16 | Octets | SHA-256 |
| --- | ---: | --- |
| `free/ScanCam-1.8.0-win-x64-free.zip` | 73 155 231 | `a828f0f1b51f6b93f14ae8abf6293153cf6892debe8bc5260ab5e14ec0c7da07` |
| `store/ScanCam-1.8.0-win-x64-store.zip` | 73 155 229 | `5643babf20e4dc821c59bb9025ed2116b79d173385b3cedbe296c4c2ec106fc3` |

Les exécutables des deux dossiers publiés ont le SHA-256
`fdc6a42176999b042930d64609f523e9b3fa7251d5aabac3dab12a03f691a5ff` ;
leur configuration native distingue les éditions et conserve les champs
d'identité et de produit Microsoft vides. Les résultats ne qualifient ni
caméra, ni OCR, ni achat/restauration Store, ni MSIX, ni machine physique ou
ARM64. Le vrai export testé est le JSON ; les capacités CSV/XLSX ont été
lues sur le pont mais leurs fichiers n'ont pas fait partie de ce parcours.

### Archives locales du candidat, reconstruites le 4 décembre 2026

Après validation du cœur au commit `3f1793cf21f14fcb68a9ee04d3d2de01129dc55c`,
les deux commandes de build ont été réexécutées localement sous Linux avec
le même outillage. Ces archives historiques précèdent les corrections de
libellés présentes dans les artefacts CI7 à CI10 décrits plus haut. Les **46
contrôles du protocole ont réussi pour chacune des deux éditions**. Le HTML
source et le HTML rouvert dans chaque ZIP ont exactement le SHA-256 suivant :

```text
9ab979986a14f73ea3448a56b2d73f81a59329a2cc07b62bfb002e9722b8cbc8
```

| Archive dans `windows/output/1.8.0/win-x64/` | Octets | SHA-256 du ZIP local |
| --- | ---: | --- |
| `free/ScanCam-1.8.0-win-x64-free.zip` | 73 085 740 | `19e88b152625f866ca49f6077e861904d12f84304c89d387c9610f657d614ab8` |
| `store/ScanCam-1.8.0-win-x64-store.zip` | 73 085 742 | `b416cb980fae400cbd2b5067554bffed62aeceba2c56721dfc5a856750495ced` |

Chaque archive contient **419 fichiers**, un exécutable PE x64 (`0x8664`),
les runtimes autonomes .NET/WindowsDesktop **10.0.15**, le HTML et les notices.
La réouverture et le contrôle CRC des ZIPs ont réussi. Les éditions natives
ont été vérifiées dans `store-config.json` : respectivement `free` et `store`,
avec les trois champs d'association Microsoft vides. Aucun identifiant de
produit, Publisher ou droit acheté n'a été fabriqué. La variante Store reste
donc un candidat de découverte sans achat disponible, et les deux ZIPs restent
sans OCR Windows faute d'identité de paquet.

Les licences MIT de .NET/WindowsDesktop, la licence de redistribution du SDK
WebView2 **1.0.4370.26**, la licence ScanCam et les notices du projet sont
présentes et non vides. Aucun conteneur de clé `.p12`, `.pfx` ou `.keystore`
n'est inclus. Le runtime WebView2 Evergreen reste un prérequis du poste,
distinct du SDK embarqué.

`BUILD-VERIFICATION.json` et `SHA256SUMS.txt` accompagnent ces sorties dans
`windows/output/1.8.0/win-x64/` ; chaque dossier d'édition possède aussi son
fichier de somme. Ces sommes identifient les **ZIPs locaux contrôlés**, pas
une promesse de ZIP identique octet pour octet à celui de la CI. Aucune
installation, signature Windows ou soumission au magasin n'a été effectuée.

La suite porte sur les origines, URI externes, versions,
identifiants, tailles, propriétés JSON dupliquées, base64, conservation
des identifiants texte et noms de fichiers Windows. Ces essais ne couvrent
pas un moteur WebView2, une webcam, le sélecteur système ou le magasin.

Recette physique à effectuer avec le candidat construit : installation
et mise à jour ; refus puis acceptation caméra ; caméra occupée ; webcam
intégrée et USB ; bascule/fenêtre réduite/verrouillage ; export rouvert
CSV/XLSX/JSON ; annulation du sélecteur ; stockage plein ; reprise après
fermeture ; OCR avec/sans langue ; hors réseau ; achat/restauration/retour
du magasin avec compte de test ; droit conservé hors réseau ; révocation ;
clavier, thème et texte agrandi. Un résultat doit préciser appareil,
Windows/runtime, paquet et commit.

## Sources primaires consultées le 4 décembre 2026

- [Contenu local WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/working-with-local-content)
- [Sécurité WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security)
- [OCR Windows et identité de paquet](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr)
- [Langues OCR installées](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr.ocrengine.availablerecognizerlanguages)
- [StoreContext dans une application de bureau](https://learn.microsoft.com/en-us/windows/uwp/monetize/in-app-purchases-and-trials)
- [Licences hors connexion](https://learn.microsoft.com/en-us/uwp/api/windows.services.store.storecontext.getapplicenseasync)
- [Droits durables valides](https://learn.microsoft.com/en-us/uwp/api/windows.services.store.storeapplicense.addonlicenses)
- [Limite de StoreLicense.IsActive](https://learn.microsoft.com/en-us/uwp/api/windows.services.store.storelicense.isactive)
- [Construction MSIX manuelle](https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-manual-conversion)
- [.NET 10 LTS](https://dotnet.microsoft.com/en-us/platform/support/policy)
- [WebView2 1.0.4370.26 et licence](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4370.26/License)
