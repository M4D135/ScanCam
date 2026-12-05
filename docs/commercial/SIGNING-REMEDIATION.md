# Signature Android — plan de remédiation

Plan établi le **4 décembre 2026** pour ScanCam. **Aucune rotation, réinitialisation de clé, inscription à Play App Signing, suppression de fichier, réécriture Git ou publication n’a été effectuée dans ce travail.** Les étapes ci-dessous préparent une décision portant sur des certificats et des appareils réels.

## 1. Constat et périmètre établi

L’audit local a confirmé qu’un conteneur versionné contient une **clé privée** correspondant au certificat de production attendu par l’ancien workflow. Le dépôt est public. Voir [NATIVE.md](NATIVE.md#signature-android--blocage-vérifié). Le risque concerne la possibilité de signer d’autres APK avec cette identité ; cela ne prouve ni intrusion dans le compte Play, ni diffusion d’un APK malveillant.

| Élément public | État vérifié |
| --- | --- |
| Identifiant Android de production | `fr.estrasse.scancam` |
| Identifiant de développement | `fr.estrasse.scancam.debug`, application distincte |
| Empreinte SHA-256 du certificat attendue par le workflow historique | `fca795e784bb16ecab133f6f976d6f3dfac0636ef5e42a364bfc191dc23aa786` |
| Source de cette empreinte publique | Vérification `apksigner` dans `.github/workflows/android.yml`, corroborée par l’audit du conteneur ; aucun mot de passe ni clé privée reproduit ici |
| Inscription effective à Play App Signing | **Non vérifiée** ; ne pas supposer que la clé exposée est seulement une clé d’envoi |
| APK GitHub publiés | Cinq APK vérifiés le 5 décembre 2026 ; même paquet et certificat historique. Versions, sommes et schémas sont dans l'[inventaire public](ANDROID-DISTRIBUTION-INVENTORY.md). |
| Certificats réellement installés, parc et autres canaux | À inventorier ; aucun appareil utilisateur ni état de compte Play n’a été inspecté pour ce plan |

Une modification du mot de passe du conteneur, sa suppression du dernier commit ou le passage du dépôt en privé ne rendraient pas secrètes les copies déjà disponibles. La nouvelle politique de signature doit donc être traitée séparément du nettoyage du dépôt.

## 2. Contenir la réutilisation et constituer l’inventaire

La CI commerciale utilise déjà `scancamUnsigned=true` et les builds Store ne lisent pas la configuration historique. **L’ancien workflow `android.yml` reste un chemin de signature/publication** sur `main`, `android` et les tags `v*` : avant toute reprise de ces circuits, préparer et faire appliquer son remplacement ou sa suspension. Ne pas déclencher une release historique pour « tester » la remédiation.

L’inventaire doit contenir seulement des métadonnées et certificats publics : canal d’origine de chaque famille d’installation (APK GitHub, MDM, Play, autre magasin), version/code de version, OS/API, identifiant du paquet, empreinte SHA-256 de l’APK et de son signataire, schémas de signature, éventuelle lignée de rotation, dépendances à des permissions de signature et propriétaire de la distribution. Garder les sauvegardes métier hors des tickets publics.

L'[inventaire des distributions publiques](ANDROID-DISTRIBUTION-INVENTORY.md)
complète désormais ce plan pour les APK GitHub. La stable 1.7.2 et la préversion
ont des octets différents mais le même paquet, le même certificat et le même
`versionCode` 10702. Une recette de migration doit identifier le fichier de
départ par son empreinte, puis couvrir les deux variantes. Le candidat 1.8.0
déclare 10800 ; ce numéro supérieur ne suffit pas à démontrer une mise à jour
compatible avant choix de la signature finale et essai de conservation des données.

Pour un APK déjà obtenu légitimement, le contrôle suivant est en lecture seule ; remplacer le nom indicatif par le fichier réel :

```sh
apksigner verify --verbose --print-certs APK_A_INVENTORIER.apk
```

Cette commande affiche les **certificats publics**, sans ouvrir un magasin de clés privées. Conserver le rapport et le hash du fichier avec la version de Build Tools. Vérifier également l’APK extrait d’un appareil de recette ou fourni par le canal de distribution, et pas seulement l’APK du dépôt. [Référence apksigner](https://developer.android.com/tools/apksigner).

Un administrateur autorisé doit relever dans la console réelle : existence de l’application, inscription à Play App Signing, certificat de **clé de signature d’application**, certificat de **clé d’envoi**, historique de mises à niveau, options actuellement proposées et date d’éligibilité. Comparer les empreintes avec celle ci-dessus. La clé publique RSA utilisée pour vérifier les achats Play dans ScanCam est un autre objet : elle ne remplace aucun de ces certificats de signature.

## 3. Choisir le traitement correspondant à l’état réel

| Situation confirmée par l’inventaire | Action à préparer | Effet et limite |
| --- | --- | --- |
| Play App Signing actif ; seule la clé d’envoi correspond à la clé exposée, la clé de signature d’application est distincte | Préparer une nouvelle clé d’envoi dans un stockage privé contrôlé, son certificat public PEM et une demande de réinitialisation Play | La réinitialisation de la clé d’envoi ne change pas la clé utilisée par Play pour signer les APK distribués. Elle ne répare pas les anciens APK directs qui auraient été signés avec la clé exposée. |
| Play App Signing actif ; la clé exposée correspond à une clé de signature d’application, ou aux deux rôles | Préparer une demande de mise à niveau de la clé d’application selon les options réelles de la console, et une nouvelle clé d’envoi distincte si elle est également compromise | Un simple reset de la clé d’envoi est insuffisant. Il faut relever les clés et règles utilisées pour chaque famille d’Android et chaque canal. |
| Application existante sans Play App Signing | Évaluer l’inscription officielle avec continuité de la clé historique, suivie du chemin de mise à niveau proposé ; sinon établir une rotation APK compatible et son plan de migration | Ne pas inscrire d’emblée le même paquet avec une clé sans relation avec les installations. L’inscription seule ne supprime pas l’exposition de la clé d’origine. |
| APK directs / MDM / autre magasin, avec ou sans Play | Préparer une lignée de rotation lorsqu’elle est prise en charge, ou un circuit d’APK signés par Play téléchargés officiellement si ce choix convient ; tester les mises à jour du canal réel | Le reset de la clé d’envoi Play n’affecte pas la vérification Android des APK installés directement. La compatibilité dépend de la signature/lignée et de la version Android. |
| Aucune transition compatible sur un segment du parc | Préparer une migration explicite vers une autre application signée proprement, ou une politique de maintien limitée de l’ancienne édition | Une nouvelle identité crée un autre stockage et ne reprend pas automatiquement les données ni le droit hérité. Aucun nom de paquet de remplacement n’est décidé ici. |

Distinction des deux clés et effet d’un reset : [Android — signature d’application](https://developer.android.com/studio/publish/app-signing). Inscription, mise à niveau et APK hors Play : [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756?hl=en).

### Éligibilité et anciens appareils

Les règles ne sont pas uniformes. Au jour de consultation, le guide Android décrit la rotation v3.1 à partir d’Android 13 ; la page Play actuelle décrit aussi une mise à niveau annuelle hybride pour Android 17/API 37 et distingue les clés classiques utilisées par les versions précédentes. **La console de cette application n’a pas été vérifiée : aucune option ni date d’éligibilité n’est promise.** Archiver ses options réelles avant de décider. [Android](https://developer.android.com/studio/publish/app-signing), [Play](https://support.google.com/googleplay/android-developer/answer/9842756?hl=en).

| Segment à couvrir, ScanCam visant Android 8+ | Vérification requise |
| --- | --- |
| Android 8 / API 26–27 | Ne reconnaît pas la rotation v3 introduite avec Android 9. Une nouvelle clé seule ne fournit pas une mise à jour transparente de l’APK historique. Prévoir explicitement continuité résiduelle ou migration. |
| Android 9–12L / API 28–32 | v3 existe, avec limites de compatibilité ; AOSP déconseille la rotation sur Android 12/API 31 et antérieur. Qualifier les versions réellement présentes, la lignée, les permissions et le comportement du canal. |
| Android 13+ / API 33+ | v3.1 permet de cibler la clé renouvelée par version ; les appareils plus anciens peuvent continuer à utiliser l’ancienne signature. Vérifier les APK effectivement servis et la politique retenue. |
| Circuit Play avec mise à niveau récente | Vérifier les certificats applicables par version. La protection supplémentaire Play Protect sur les anciens systèmes n’est pas une garantie universelle, notamment si elle est désactivée. Ne pas annoncer une révocation totale de l’ancienne clé sur tout le parc. |

Sources : [AOSP v3](https://source.android.com/docs/security/features/apksigning/v3), [AOSP v3.1](https://source.android.com/docs/security/features/apksigning/v3-1), [options de rotation apksigner](https://developer.android.com/tools/apksigner), [règles Play](https://support.google.com/googleplay/android-developer/answer/9842756?hl=en). Le changement de certificat doit aussi être reporté dans les services qui utilisent une empreinte, s’il en existe. Une rotation ne permet pas de présumer qu’un APK signé par l’ancienne clé sera partout refusé.

## 4. Préserver les données et qualifier la transition

Avant toute installation de remplacement, exporter les données disponibles et vérifier leur ouverture. **Une version 1.7.x fournit du CSV, pas la sauvegarde JSON complète de 1.8.0** : exporter toutes les listes et le journal séparément, relever les réglages, conserver l’application et ses données intactes. Le CSV ne doit pas être présenté comme une copie intégrale du stockage. Une éventuelle version de transition proposant une sauvegarde plus complète aurait son propre examen et sa propre autorisation de signature.

Sur des appareils de recette distincts, reproduire chaque famille OS/canal : installer l’APK historique vérifié, créer un jeu fictif (listes, relectures, accents, zéros initiaux, série longue), puis mettre à jour **sans désinstaller** avec le candidat signé selon le plan retenu. Vérifier identifiant et certificat réellement installés, listes/journal/préférences, droits gratuits hérités, fermeture forcée/relance, export puis réimportation. Vérifier également l’installation neuve, le canal de mise à jour suivant et le comportement hors réseau. Les conditions de version/code et de signature participent à la possibilité d’une mise à jour ; voir [fonctionnement des mises à jour Android](https://developer.android.com/google/play/app-updates).

Pour une nouvelle identité, organiser export/import avec les deux applications conservées jusqu’au contrôle des données. Définir comment maintenir les fonctions promises aux anciennes installations gratuites ; un JSON métier n’est pas une preuve d’achat et ne transporte pas un droit natif. Aucun utilisateur ne doit être invité à désinstaller sa seule copie avant validation du transfert. Une marche arrière ne doit pas présumer que l’ancienne version sait lire le schéma v2 ou accepter une signature/version antérieure.

## 5. Dossier à approuver avant l’action externe

Le responsable du compte doit recevoir un dossier contenant le cas retenu, les empreintes publiques anciennes/nouvelles, les canaux et OS couverts, les résultats de migration, le risque résiduel pour les anciens systèmes, le mode de garde de la nouvelle clé, les versions/paquets concernés et les modalités de reprise. Aucun secret privé ne doit apparaître dans Git, un log CI ou ce dossier.

L’autorisation doit viser **l’action exacte**, une fois ces éléments remplis : réinitialiser la clé d’envoi de l’application réelle vers le certificat public vérifié ; demander la mise à niveau de sa clé d’application avec l’option et la date proposées ; transférer une clé à Play pour une inscription ; ou publier la version de transition/migration identifiée. Ces choix ne sont pas interchangeables et ne sont pas autorisés par la seule rédaction du présent plan.

Après validation du traitement des clés, préparer séparément le retrait des fichiers sensibles des branches actives, le remplacement du workflow historique et l’éventuel nettoyage d’historique/artefacts. Une réécriture et ses force-pushs devront préciser les références touchées et la coordination des clones ; elle exige une autorisation distincte. Préserver la preuve publique et une copie de continuité dans un emplacement privé contrôlé selon le plan retenu. Le nettoyage ne garantit pas la disparition de copies déjà téléchargées.

**Critère de clôture :** nouveau circuit de signature opérationnel sans secret versionné, empreintes et tests de transition consignés, décision explicite pour les anciens appareils, données et droits hérités préservés, anciens automatismes neutralisés, puis autorisation de diffusion distincte. En attendant, les builds candidats non signés et les tests peuvent continuer.
