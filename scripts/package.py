#!/usr/bin/env python3
"""Package the already-built reader and its reproducible sources."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent.parent
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
OUTPUT = ROOT / "artifacts"
OUTPUT.mkdir(exist_ok=True)
READER = ROOT / "dist" / "ScanCam.html"
if not READER.is_file():
    raise SystemExit("Run npm ci, npm test and npm run build before packaging.")

GUIDE = f"""SCANCAM {VERSION} — GUIDE D'UTILISATION

Ce pack est le fichier web gratuit. La version {VERSION} est un candidat de
développement ; les applications Store sont qualifiées et distribuées séparément.

NOUVEAUTÉS INVENTAIRE

Scanner > Aa permet de saisir un code ou un identifiant. Ouvrir les détails
d'une capture puis Modifier la fiche pour corriger série, référence produit,
état du matériel, emplacement, type et note. Les relectures préservent les
corrections ; leur compteur mesure des lectures, pas une quantité de matériel.
Réglages > Copie et listes > Contexte des prochaines lectures préremplit
état, emplacement, type et note sans modifier les captures existantes.

Listes > Fichiers propose CSV, vrai classeur Excel (.xlsx) et sauvegarde JSON.
Choisir explicitement le périmètre : liste entière, résultats filtrés,
sélection de toutes les pages, toutes les listes ou journal. Le classeur
conserve les identifiants en cellules texte, y compris les zéros initiaux.
Le CSV protège les débuts de formules ; choisir des colonnes texte dans le
tableur pour conserver les identifiants. Le JSON conserve toutes les données
de l'inventaire, le journal et les préférences prises en charge.

Pour restaurer, choisir le JSON, vérifier l'aperçu, choisir Remplacer après
sauvegarde ou Ajouter les listes, puis confirmer. Le remplacement garde une
copie de récupération locale des données précédentes. Exporter une sauvegarde
externe avant d'effacer le stockage du navigateur. Les anciens formats sont
migrés prudemment ; une copie illisible bloque les modifications et reste
exportable avec Copie de récupération. Un échec d'écriture n'annonce pas une
lecture enregistrée.

Le bouton Aa permet aussi l'OCR dans les applications natives compatibles.
Le fichier web ne fournit pas de moteur OCR : la saisie manuelle reste ouverte.
Toujours vérifier le texte reconnu et choisir les champs série/référence ;
O/0 et I/1 ne sont pas corrigés automatiquement. Les images OCR ne sont pas
conservées dans la sauvegarde. Réglages > Interface > Langue propose Français
et English pour les parcours essentiels.

Dans les éditions Store, la découverte comprend une liste et 30 codes
distincts présents simultanément. Relire un code ne prend pas de nouvelle
place ; le supprimer en libère une. Un achat permanent débloque la capacité
technique, avec un prix cible de 2,99 EUR en France ; seul le prix affiché par
le magasin fait foi. Les achats sont distincts entre Apple, Google et Microsoft.
Consultation, copie, exports et restauration personnelle restent accessibles
au-delà du quota. Le web et les éditions gratuites conservées n'appliquent pas
ce quota. Voir docs/commercial/HELP-FAQ.md et STORE-READINESS.md dans le pack DEV.

1. Extraire entièrement ce ZIP dans un dossier de votre PC.
2. Clic droit sur ScanCam.html > Ouvrir avec > Microsoft Edge ou Google Chrome.
3. Cliquer sur Activer la webcam et autoriser la caméra.
   Sur mobile, ce bouton s'appelle Activer la caméra.
4. Au premier usage, le mode Manuel est sélectionné : viser le code entier
   dans le cadre central, attendre une image nette, puis appuyer sur Scanner.
   Un nouvel appui lance la lecture suivante.
5. Pour lire en continu, choisir explicitement Auto. Pour un fichier, utiliser
   Ouvrir une image (Image sur mobile) : toute l'image est analysée et tous
   les codes reconnus sont conservés, quel que soit le mode de la caméra.
6. Si nécessaire, ouvrir Réglages > Lecture pour choisir le format :
   Tous les formats, Data Matrix, QR code ou Codes-barres 1D.

Le moteur est inclus. Aucun compte, abonnement, installation de Python,
de Node.js ou serveur local n'est nécessaire pour utiliser ce fichier HTML.

NAVIGATION

Trois écrans : Scanner, Listes et Réglages. Sur mobile, la barre fixée en bas
de l'écran les ouvre. L'application reste fixe dans la fenêtre, sans
défilement global des pages, sur PC comme sur mobile.
Scanner donne la place à l'aperçu et à un seul gros bouton, toujours au même
endroit en bas, sous le pouce : Activer la caméra, puis Scanner en Manuel,
ou Pause / Reprendre en Auto. Les commandes secondaires sont en haut, loin du
pouce, et ne bougent pas : Manuel / Auto, Image, le bouton caméra (lecture
caméra éteinte, Arrêter quand elle tourne) et, dans le coin, Lampe. Sous le
gros bouton : le dernier code lu et sa liste. Téléphone en paysage (grands
téléphones compris), l'aperçu passe à gauche, les commandes sur une ligne
et le gros bouton à droite.
Sur PC, la colonne de droite montre la liste active : ses compteurs, ses
dernières lectures et Nouvelle liste.
Réglages se parcourt par catégories : Lecture, Déclenchement, Caméra,
Commandes, Son, Copie et listes, Interface. Ouvrir une catégorie puis
revenir au menu pour en choisir une autre.
Les fenêtres (détails d'un code, choix de liste, confirmations) s'ouvrent en
bas de l'écran sur mobile et au centre sur PC. Sur mobile, elles remontent
au-dessus du clavier pendant la saisie. Le bouton Retour d'Android ou du
navigateur les ferme avant de changer d'écran.

SCANNER SANS REGARDER

Appuyer sur Scanner, balayer l'étiquette pendant la recherche, et l'appareil
répond par un son et, si le navigateur le permet, une vibration :
- bip montant, vibration courte : nouveau code, ajouté à la liste ;
- deux bips, deux vibrations : code déjà dans la liste, son compteur augmente ;
- son grave, vibration longue : aucun code lu.
Sur iPhone, Safari ne donne pas accès au vibreur et coupe le son en mode
silencieux. Pendant que la caméra est active, une note inaudible garde la
sortie audio allumée pour que le premier bip ne soit pas coupé.

Une lecture caméra affiche brièvement une coche verte. Le dernier code lu
s'affiche sous le gros bouton :
format, heure, liste qui l'a reçu et, pour une relecture, le nombre de
lectures (×2, ×3...).
Annuler retire cette lecture de la liste et du journal. Un appui sur la carte
ouvre les détails : Contenu / Champs, liste, nombre de lectures, première et
dernière lecture, Copier, Ouvrir le lien et Retirer de la liste.

VISER ET DÉCLENCHER

En Manuel, la caméra sert d'abord à viser : aucun décodage n'a lieu avant
l'appui sur Scanner ou sur le raccourci choisi. Garder le code entier et ses
marges dans le cadre central. Une tentative enregistre un seul code, le plus
proche du centre parmi ceux reconnus, puis s'arrête immédiatement.
Dans Réglages > Déclenchement, choisir la durée maximale d'une tentative :
1,5 seconde, 3 secondes par défaut ou 5 secondes. Sans résultat, ajuster
la visée puis réessayer. Les appuis pendant la recherche ne s'empilent pas.
Un nouvel appui réaffiche le cadre et peut relire le même article sans le
retirer : son compteur augmente d'une lecture. Les anciens contours ne restent
pas sur la vidéo. Avec les animations réduites, la coche reste statique et brève.

Auto lance la lecture continue. Le choix Manuel / Auto est mémorisé.
Pause suspend la lecture automatique sans couper la caméra ; Reprendre la
relance. Un code restant devant la caméra en Auto ne compte pas à chaque
image ; le retirer quelques secondes puis le représenter pour le relire.
La zone de recherche choisie dans Réglages > Lecture s'applique en Auto.
Le mode Manuel utilise toujours le cadre central.

BOUTON OU TOUCHE

Dans Réglages > Déclenchement, choisir Bouton à l'écran uniquement,
Barre d'espace, Entrée ou Touche associée. Associer un bouton attend une
vraie touche reçue du clavier ou d'une télécommande. Tester le bouton vérifie
sa réception sans enregistrer de scan. Les raccourcis déclenchent en mode
Manuel dans Scanner, caméra active, hors des champs et autres commandes.
Un appui maintenu ne produit pas plusieurs lectures.
Les boutons Volume du téléphone restent souvent réservés au système.
Leur fonctionnement dans une page web n'est pas garanti : effectuer le test
sur l'appareil concerné. L'application Android, elle, les utilise pour
déclencher la lecture. Dans l'application iPhone, ce réglage n'est pas
affiché : le bouton Scanner est le seul déclencheur.

LAMPE ET CAMÉRA

Le bouton Lampe, en haut de Scanner, est disponible seulement si la caméra et
le navigateur exposent une commande utilisable. Son état suit les valeurs
confirmées ; une commande refusée ou ignorée est signalée. Attendre la fin
d'une recherche manuelle ou d'un réglage en cours pour le basculer.
Arrêter ou remplacer la caméra libère sa piste vidéo et son éclairage.
Un flash physique ne garantit pas que le navigateur puisse le commander.
Le bouton Lampe est plus large que ses voisins : jaune ambré quand la lampe
peut s'allumer, jaune plein quand elle est allumée (icône seule sur un petit
téléphone).
Quand l'image reste sombre, la lampe s'allume seule (option Lampe
automatique, activée par défaut dans Réglages > Lecture). Elle s'éteint quand
elle ne sert plus : à la Pause du mode Auto, ou après 15 secondes sans code
lu ni appui sur Scanner. Elle se rallume à l'appui sur Scanner, à Reprendre,
au code lu suivant, ou quand on vise autre chose (une fois tant que rien
n'est lu) ; sinon la pastille en bas de l'aperçu propose de la rallumer.
Allumée à la main, elle reste allumée. Éteinte à la main, elle reste éteinte
jusqu'à l'arrêt de la caméra, ou jusqu'à Allumer la lampe dans la pastille,
qui relance la lampe automatique. La puissance de la lampe n'est pas réglable.

Écarter deux doigts sur l'aperçu zoome (pincement du pavé tactile sur PC).
Le zoom de la caméra est utilisé quand le navigateur l'expose ; sinon l'image
est agrandie à l'écran jusqu'à ×4 et seule la partie visible est analysée.
La pastille ×2,0 indique le zoom ; la toucher revient à ×1. Sur iPhone, ×1
est l'objectif principal ; l'ultra grand-angle (×0,5) se choisit dans
Réglages > Commandes.

Si l'image reste floue, la pastille le signale. Sur Android, toucher l'aperçu
fait la mise au point à cet endroit (un carré jaune le montre) ; le bouton
Mise au point la refait au centre. Sur iPhone, ou si l'image reste floue,
reculer un peu : chaque objectif a une distance minimale de mise au point.
Pour un petit code, reculer et zoomer plutôt qu'approcher le téléphone.

Réglages > Caméra permet de choisir la source vidéo, la résolution et la
cadence. Full HD est proposé au départ. Les informations de capture indiquent
les valeurs réellement obtenues. Dernière analyse indique la définition
analysée et sa durée, y compris après un import d'image.
Réglages > Commandes présente les réglages disponibles sur le matériel actif :
mise au point, zoom, exposition, etc. Les flèches changent de page si nécessaire.
Les réglages refusés ou ignorés sont signalés. Réinitialiser restaure
les valeurs de départ de cette session caméra.

LECTURE, SON ET AFFICHAGE

Dans Réglages > Lecture, choisir le format, le profil de lecture,
la zone de recherche du mode Auto, l'option Lecture renforcée et la Lampe
automatique.
Essayer Précision pour une petite étiquette. Les profils Équilibré et Précision
renforcent aussi le contraste local des étiquettes pâles ; conserver Lecture
renforcée activée pour ces codes. Une image floue ou masquée par un reflet
peut nécessiter une nouvelle prise de vue. Les fichiers importés sont toujours
analysés en entier.

Dans Réglages > Son, ajuster Volume du bip entre 0 et 100 %, puis Tester le son.
À 0 %, le bip est muet. Le niveau dépend aussi du volume du système et des enceintes.
Le bouton Changer de thème choisit clair ou sombre. Dans Réglages > Interface,
choisir la taille 100 à 200 %, la densité Confortable/Compacte et les
animations :
Suivre l'appareil, Expressives ou Réduites. Les préférences sont mémorisées
dans ce navigateur ; la densité compacte concerne surtout le PC.

LISTES

Chaque lecture est rangée dans la liste active, nommée dans la carte du
dernier code lu. Sur mobile, l'onglet Listes la change : Utiliser pour les
lectures dans le menu ⋯ d'une liste, ou Nouvelle liste, aussitôt active.
Sur PC, la colonne de droite la montre ; Changer permet d'en choisir une
autre, d'en renommer une avec le crayon ou d'en créer une. Au premier lancement, la liste s'appelle
« Liste 1 » ; l'historique d'une version précédente y est repris, avec ses
dates et ses compteurs.
Une liste contient au plus 2 000 codes distincts, identifiés par leur format
et leur contenu ; l'application garde au plus 100 listes. Relire un code déjà
présent n'ajoute pas de ligne : son compteur augmente, sa date de dernière
lecture change et il remonte en tête. Une liste pleine refuse les nouveaux
codes et propose Nouvelle liste ; aucune lecture n'est effacée pour faire de
la place.

L'écran Listes montre une carte par liste : nombre de codes et de lectures,
date de la dernière lecture. Le menu ⋯ d'une carte propose Ouvrir, Utiliser
pour les lectures, Renommer, Exporter en CSV, Vider la liste et Supprimer la
liste. Vider et supprimer demandent confirmation ; la dernière liste ne peut
pas être supprimée. Nouvelle liste crée une liste vide et l'active. Importer
lit un CSV de ScanCam, de n'importe quelle version, et en fait de nouvelles
listes. Tout exporter réunit toutes les listes dans un seul fichier.

Une liste s'affiche en tableau compact : case à cocher, contenu, format et
date de la dernière lecture (heure locale, fuseau dans l'en-tête), sans
bouton dans la ligne ; les actions sont dans la barre du haut. Toucher une
ligne ouvre ses détails ; dès qu'une case est cochée, toucher une ligne la
coche ou la décoche. Tout sélectionner agit sur toute la liste ; avec une
recherche, Sélectionner les résultats agit sur TOUS les résultats du filtre,
sur toutes les pages. La sélection reste active en changeant de page ou de
filtre ; les scans cochés hors de la page ou du filtre sont indiqués par
« non affichés ». La croix Tout désélectionner retire toute la sélection.
Vers une liste déplace les scans cochés dans une autre liste, ou les y copie
avec Garder aussi dans la liste actuelle. Supprimer demande confirmation du
nombre de scans. Avec des lignes cochées, Exporter la sélection contient
seulement ces lignes ; sans sélection, Exporter CSV contient toute la liste,
quelle que soit la page ou la recherche.
Le CSV est en UTF-8, séparé par ; avec les colonnes Liste, Date (ISO, en UTC,
avec millisecondes), Format, Contenu, Numéro de série, Référence produit et
Lectures.

JOURNAL

Le journal, en bas de l'écran Listes, garde les 1 000 dernières lectures,
toutes listes confondues, la plus récente en premier, avec la liste qui les a
reçues. Il se recherche, s'exporte en CSV et s'efface après confirmation.
Supprimer un code d'une liste, ou une liste entière, ne l'efface pas du journal.

MÉMORISATION

Dans le navigateur, listes et journal restent par défaut en mémoire pendant
la session. L'écran Listes propose Mémoriser sur cet appareil, qui active
Mémoriser les listes dans Réglages > Copie et listes. Désactiver cette option
supprime la copie enregistrée et garde la session ouverte. Les réglages et les
listes enregistrés restent accessibles à la même adresse, dans le même profil
de navigateur.

COPIE

La copie sert surtout sur PC, pour coller un code dans un autre logiciel.
Le bouton Copier est dans les détails d'un code. Dans Réglages > Copie et
listes, Contenu à copier choisit le contenu complet, le numéro de série ou la
référence produit. Les champs nommés (S/N, P/N, serial, product...) et
certaines paires structurées sont reconnus sans supposer une marque ; sinon
le contenu complet est copié. Copie automatique met chaque nouveau résultat
dans le presse-papiers. Coller avec Ctrl+V dans le logiciel cible.

RACCOURCIS ET REPRISE

Ctrl+O : ouvrir une image. Ctrl+V : coller une capture.
Échap pendant une recherche manuelle annule la tentative et conserve l'aperçu ;
hors recherche, il arrête la caméra. Arrêter libère toujours la webcam.
La caméra s'arrête dans Listes et quand l'onglet passe en arrière-plan.
Revenir dans Scanner et la réactiver pour reprendre. Elle reste active dans
Réglages pour observer les ajustements, mais quitter Scanner annule une
tentative manuelle en cours.
Si la webcam est occupée, fermer Caméra Windows, Teams ou l'autre application.
Si le code reste flou, reculer légèrement ; éviter les reflets sur le métal.
Le dossier examples contient trois images synthétiques pour essayer le lecteur.

APPLICATIONS ANDROID, IPHONE ET WINDOWS

Les enveloppes natives du candidat ajoutent les fichiers CSV/JSON/XLSX et
l'OCR local disponible sur leur plateforme. Android utilise ML Kit latin
embarqué, iPhone Vision, et Windows Windows.Media.Ocr sous une identité de
package et avec les langues requises. Les services de paiement contactent
leur magasin. Le SDK ML Kit peut envoyer des métriques d'usage et de performance
à Google ; les images et résultats OCR restent traités sur l'appareil.
Les projets sont dans le pack DEV ; les candidats compilés sont dans les
artefacts Actions de la branche dédiée, pas une nouvelle release publique.
Une IPA non signée n'est pas directement installable ni envoyable à TestFlight.
Les archives Windows portables n'activent pas les achats Store sans identité
Microsoft valide. Consulter les notes natives et les étapes encore à qualifier.

Ce pack utilise le navigateur et ne contient pas d'exécutable EXE.
L'image est analysée sur l'appareil ; aucun fichier n'est envoyé à un serveur.
Un lien détecté ne s'ouvre que sur une action explicite de votre part.

Site : https://scan.estrasse.fr/
Alternative privée : https://scanlibre-test-m4d135.garden-lake-2660.chatgpt.site
Pour cette alternative, utiliser le compte ChatGPT associé au projet si demandé.
Une connexion est nécessaire pour charger cette page. Le fichier HTML du pack
fonctionne sans compte et hors ligne ; la mise en cache du site n'est pas garantie.

Source : https://github.com/M4D135/ScanCam
Licence du projet : MIT. Licences du moteur : THIRD_PARTY_NOTICES.txt.
"""


def files_in(relative):
    return sorted(path for path in (ROOT / relative).rglob("*")
                  if path.is_file() and "__pycache__" not in path.parts
                  and path.name != ".DS_Store" and path.suffix != ".pyc")


# Android sources only: no build output, no local SDK path, no production key.
ANDROID_EXCLUDED = {".gradle", ".kotlin", "build", ".idea"}


def android_sources():
    for path in files_in("android"):
        parts = path.relative_to(ROOT / "android").parts
        if ANDROID_EXCLUDED.intersection(parts) or path.name == "local.properties":
            continue
        if parts[0] == "signing" and path.name != "debug.keystore":
            continue
        yield path


# iPhone sources only: the Xcode project and Web/index.html are generated (ios/.gitignore).
IOS_EXCLUDED = {"ScanCam.xcodeproj", "build", "DerivedData", "xcuserdata"}


def ios_sources():
    for path in files_in("ios"):
        parts = path.relative_to(ROOT / "ios").parts
        if IOS_EXCLUDED.intersection(parts) or parts[:2] == ("ScanCam", "Web") or path.name == ".DS_Store":
            continue
        yield path


def windows_sources():
    excluded = {"bin", "obj", "output", ".vs", "packages"}
    for path in files_in("windows"):
        parts = path.relative_to(ROOT / "windows").parts
        if excluded.intersection(parts) or path.name == "store-config.json" or path.suffix.lower() in {".pfx", ".p12", ".cer", ".msix", ".msixbundle"}:
            continue
        yield path


prod = OUTPUT / f"ScanCam-{VERSION}-PROD.zip"
with ZipFile(prod, "w", ZIP_DEFLATED, compresslevel=9) as archive:
    archive.write(READER, "ScanCam/ScanCam.html")
    archive.writestr("ScanCam/LIRE-MOI.txt", GUIDE)
    for name in ("LICENSE", "THIRD_PARTY_NOTICES.txt"):
        archive.write(ROOT / name, f"ScanCam/{name}")
    for folder in ("examples", "licenses"):
        for path in files_in(folder):
            archive.write(path, f"ScanCam/{path.relative_to(ROOT).as_posix()}")

dev = OUTPUT / f"ScanCam-{VERSION}-DEV.zip"
with ZipFile(dev, "w", ZIP_DEFLATED, compresslevel=9) as archive:
    for name in ("README.md", "LICENSE", "THIRD_PARTY_NOTICES.txt", "package.json", "package-lock.json", ".gitignore"):
        archive.write(ROOT / name, f"ScanCam-DEV/{name}")
    for folder in ("src", "scripts", "tests", "docs", "licenses", "examples", "deploy", ".github"):
        for path in files_in(folder):
            archive.write(path, f"ScanCam-DEV/{path.relative_to(ROOT).as_posix()}")
    for path in (*android_sources(), *ios_sources(), *windows_sources()):
        archive.write(path, f"ScanCam-DEV/{path.relative_to(ROOT).as_posix()}")
    archive.write(READER, "ScanCam-DEV/dist/ScanCam.html")

checksums = OUTPUT / "SHA256SUMS.txt"
checksums.write_text("".join(
    f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}\n"
    for path in (prod, dev, READER)
), encoding="utf-8")
for path in (prod, dev, checksums):
    print(f"{path.name}: {path.stat().st_size} bytes")
