# ScanCam 1.8.0 — aide / help

Guide du candidat. Les parcours essentiels sont disponibles en français et anglais ; la qualification des appareils et des achats natifs reste décrite dans [STORE-READINESS.md](STORE-READINESS.md).

## Français

### Commencer un inventaire

Dans **Listes**, choisissez la liste active. Définissez son contexte si les prochaines entrées partagent un emplacement, un état, un type de matériel ou une note. Le contexte ne modifie pas les fiches déjà présentes.

Dans **Scanner**, activez la caméra, visez le code entier et appuyez sur **Scanner** en mode Manuel. Utilisez **Image** pour une photo ou **Saisir / lire du texte** pour une saisie. Ouvrez ensuite la fiche pour contrôler la série et la référence. Une relecture du même code actualise le compteur ; elle n’ajoute pas un appareil à une quantité de stock.

### Pourquoi la découverte s’arrête-t-elle à 30 codes ?

Une nouvelle édition Store permet **1 liste et 30 codes distincts stockés en même temps**. Relire le même code dans sa liste ne consomme pas une place. Supprimer une entrée en libère une. Un code est distingué par son format et son contenu, pas seulement par sa série.

Dans **Réglages → Copie et listes → Édition et achat**, le déblocage permanent utilise un achat unique du magasin. Le prix réel est celui renvoyé par le magasin ; 2,99 € est la cible France à configurer, pas un prix déjà publié. Aucun abonnement, publicité ou compte ScanCam. L’achat n’est pas transféré d’un magasin à un autre. Le fichier web et les anciennes installations gratuites reconnues gardent leur fonctionnement gratuit.

### Puis-je récupérer mes données sans acheter ?

Oui. Consultation, copie, exports et restauration ne dépendent pas de l’achat. Une restauration au-delà du quota conserve toutes les données valides ; elle peut empêcher les nouveaux ajouts. Les suppressions et corrections restent possibles. Les capacités ordinaires sont 100 listes de 2 000 codes et un journal de 1 000 lectures ; les données restaurées plus volumineuses ne sont pas tronquées.

**Restaurer les achats** recherche un droit du même magasin. **Restaurer une sauvegarde** récupère l’inventaire d’un fichier JSON. Ces deux opérations sont différentes. Un achat en attente ne donne pas encore le droit ; une annulation n’efface aucune liste. Si un droit connu est disponible hors connexion, il est conservé par le service natif ; une vérification distante peut rester indisponible jusqu’au retour du réseau. Les ZIPs Windows de prévisualisation ne permettent pas un achat réel.

### Quel format de fichier choisir ?

| Besoin | Format et précaution |
| --- | --- |
| Ouvrir directement dans un tableur | **XLSX** : séries, références et contenus sont des cellules texte. Vérifiez le fichier exporté dans votre tableur. |
| Échanger avec un autre outil | **CSV** : UTF-8, séparateur point-virgule. Importez explicitement les identifiants comme texte pour garder zéros et longues séries. Gardez la colonne `Encodage ScanCam` pour une réimportation fidèle des exports actuels. |
| Sauvegarder, changer d’appareil ou récupérer | **JSON** : sauvegarde complète avec listes, contexte, journal et métadonnées. Les achats n’y sont pas inclus. Prévisualisez le remplacement ou la fusion avant confirmation. |

Une confirmation **Enregistrer** arrive après l’écriture native. Un partage indique la remise au système ou à l’application choisie, pas nécessairement la conservation définitive par cette destination. Sur Windows, utilisez **Enregistrer** ; aucun partage natif n’est annoncé. Les fichiers natifs sont limités à 16 Mio par opération. Un dépassement refuse l’export sans tronquer l’inventaire. Gardez aussi une sauvegarde JSON dans un emplacement que vous maîtrisez.

### Que vérifier avec l’OCR ?

Lisez le texte proposé avant validation, en particulier **O/0, I/1, zéros initiaux, tirets et espaces**. ScanCam ne transforme pas automatiquement ces caractères en supposant une série. Le texte OCR et les corrections confirmées sont distincts. Aucune précision OCR mesurée n’est annoncée.

La disponibilité dépend de l’édition native. L’OCR Windows exige un paquet avec identité et une langue OCR installée ; le ZIP portable ne le propose pas. Si l’OCR est indisponible ou échoue, utilisez la saisie manuelle. Le traitement d’une image est borné et peut être annulé. Ne créez pas de nouvelle fiche avant d’avoir vérifié la proposition.

### Caméra, mémoire et problèmes courants

| Symptôme | Action |
| --- | --- |
| Caméra refusée ou occupée | Vérifiez l’autorisation du système/navigateur et fermez l’application qui utilise la caméra. Image et saisie restent disponibles. |
| Arrêt après arrière-plan ou verrouillage | Revenez dans Scanner et réactivez la caméra ; l’arrêt libère la ressource. |
| Étiquette non reconnue | Montrez tout le code, réduisez les reflets, vérifiez la netteté et essayez Tous les formats ou une image nette. |
| Écriture impossible / données non modifiables | N’effacez pas le stockage pour tenter de réparer. Exportez la sauvegarde ou la copie de récupération proposée ; libérez de la place et conservez l’original avant une restauration. |
| Changement d’appareil, navigateur ou édition Windows | Exportez puis restaurez le JSON. Les profils et conteneurs distincts ne partagent pas automatiquement leurs listes. |

Les images et inventaires sont traités localement, mais ML Kit peut envoyer des métriques et les achats utilisent les magasins. Les destinations d’export cloud sont celles que vous choisissez. Voir [Confidentialité](PRIVACY.md).

Pour un signalement, relevez version, appareil, OS et étapes avec un exemple fictif. Le [dépôt du projet](https://github.com/M4D135/ScanCam) est la référence existante ; le contact de support public du candidat reste à confirmer. N’exposez pas dans un ticket public de numéros de série réels, reçu complet, sauvegarde métier ou secret de signature.

## English

### Start collecting

Choose the active list in **Lists** and set defaults for upcoming records. Defaults do not rewrite older records. In **Scan**, start the camera, aim at the whole code and press **Scan** in Manual mode. Use **Image** for a photo or **Enter / read text** for manual input. Review the record’s serial and reference. Repeated scans increase a read count, not equipment quantity.

### Discovery and purchase

A fresh Store edition allows **1 list and 30 distinct codes stored at a time**. The same code read again in its list uses no extra slot; deleting an entry frees one. Identity depends on code format and content, not just its serial number.

**Settings → Copy and lists → Edition and purchase** offers a one-time permanent unlock through that store, at its displayed price. €2.99 is the working France target, not a confirmed live price. There are no subscriptions, advertisements or ScanCam accounts. Purchases are separate across stores. The web file and recognized existing free installations retain free use.

Viewing, copying, exporting and restoring remain available without buying. Restored data above quota is preserved; new additions may be blocked, while corrections and deletions remain possible. Ordinary capacity is 100 lists, 2,000 codes per list and a 1,000-read journal. Larger restored data is not truncated.

**Restore purchases** retrieves a store right; **Restore a backup** loads inventory JSON. Pending payment is not ownership. Cancelling leaves your data intact. Native services retain verified rights for offline use when available; remote verification may need connectivity. Windows preview ZIPs cannot perform real purchases.

### Files and recovery

Choose **XLSX** for a workbook with text identifiers; **CSV** for exchange, explicitly importing identifier columns as text; **JSON** for full backup and transfer. Keep the CSV `Encodage ScanCam` column for faithful round trips of current exports. Preview replacement/merge before restoring. JSON does not contain purchase rights.

Native Save confirms a completed write. Share confirms a system/destination handoff, which does not guarantee permanent storage there. Windows offers Save rather than native sharing. Native file operations are limited to 16 MiB and fail explicitly above that limit, without truncating the inventory.

If storage fails, preserve your data and export the offered backup/recovery copy before attempting repair. Do not clear storage as a first step. Different devices, browsers and Windows editions can use separate storage; transfer a JSON backup explicitly.

### OCR and camera

Review OCR text, especially **O/0, I/1, leading zeroes, hyphens and spaces**. These characters are not automatically substituted. Original OCR text and confirmed corrections remain distinct. No measured OCR accuracy is claimed. Native availability varies; Windows OCR requires package identity and an installed OCR language, and is unavailable in portable ZIPs. Manual input remains available.

For camera refusal, check system/browser permission and close other camera apps. Reactivate it after backgrounding or locking. For difficult labels, show the full code, improve focus, avoid reflections or open a clearer photo.

Images/inventory are processed locally, but ML Kit may send metrics and purchases contact stores. Export destinations can be cloud services you choose. Read [Privacy](PRIVACY.md). For a report, collect version, device, OS and reproducible steps with fictional data. The [project repository](https://github.com/M4D135/ScanCam) is the existing reference; a public support contact for this candidate is still to be confirmed. Do not publish real serials, full receipts, business backups or signing secrets.
