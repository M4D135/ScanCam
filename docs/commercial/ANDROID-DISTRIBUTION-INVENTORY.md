# Inventaire de distribution Android — preuves publiques

## Résultat et périmètre

L'inventaire des releases GitHub comporte **cinq APK publiés**, tous sous l'identifiant `fr.estrasse.scancam`, avec le même certificat public historique. La version stable la plus élevée est **1.7.2 / 10702**. La release `android-preview` distribue aussi **1.7.2 / 10702**, mais son APK est différent. Le candidat commercial **1.8.0 / 10800** existe dans les artefacts de CI ; son APK de production est **non signé** et ne constitue pas encore une mise à jour distribuable.

Ce relevé complète [SIGNING-REMEDIATION.md](SIGNING-REMEDIATION.md). Il repose sur les métadonnées GitHub et la lecture des binaires téléchargés, sans ouverture de clé privée, de mot de passe ou de console de magasin. Aucune signature, installation, rotation, publication ou modification des APK n'a été effectuée.

- Relevé des fichiers et de l'API : **2026-12-05 UTC** ; les dates de publication ci-dessous proviennent de GitHub et sont exprimées en UTC.
- Dépôt : [`M4D135/ScanCam`](https://github.com/M4D135/ScanCam).
- Branche inspectée : `work/scancam-commercial-2-99` ; HEAD local et API vérifiés : [`1cfc279183ee664198ebdfde9e4221981093696f`](https://github.com/M4D135/ScanCam/commit/1cfc279183ee664198ebdfde9e4221981093696f).
- Source de l'inventaire : [API des releases, 100 résultats maximum](https://api.github.com/repos/M4D135/ScanCam/releases?per_page=100&page=1), **7 releases retournées**, dont les cinq comportant un APK ci-dessous.
- Les releases [`ios-preview`](https://github.com/M4D135/ScanCam/releases/tag/ios-preview) et [`v1.4.1`](https://github.com/M4D135/ScanCam/releases/tag/v1.4.1) ne listent pas d'APK autonome. Le contenu de leurs ZIP n'a pas été inventorié ici. Aucun asset AAB ou `.idsig`, ni release 1.8.0, ne figure dans cette réponse API.

Ce périmètre ne permet pas de dresser la liste des appareils installés, des diffusions privées ou des versions distribuées par un magasin. Les compteurs de téléchargement GitHub ne permettent pas d'en déduire un parc installé.

## 1. APK réellement publiés

Les métadonnées de version ont été lues dans **chaque manifeste compilé**, avec `aapt dump badging`. La taille et le SHA-256 ont été recalculés après téléchargement. Les cinq tailles et empreintes correspondent exactement aux valeurs de l'API GitHub.

| Release / canal public | Publication de la release UTC | Asset GitHub | Fichier | Octets | `versionName` | `versionCode` |
|---|---|---:|---|---:|---|---:|
| [v1.6.0, stable](https://github.com/M4D135/ScanCam/releases/tag/v1.6.0) | 2026-12-04 09:48:51 | 831521346 | [ScanCam-1.6.0.apk](https://github.com/M4D135/ScanCam/releases/download/v1.6.0/ScanCam-1.6.0.apk) | 799 053 | 1.6.0 | 10600 |
| [v1.7.0, stable](https://github.com/M4D135/ScanCam/releases/tag/v1.7.0) | 2026-12-04 14:12:43 | 832473185 | [ScanCam-1.7.0.apk](https://github.com/M4D135/ScanCam/releases/download/v1.7.0/ScanCam-1.7.0.apk) | 801 161 | 1.7.0 | 10700 |
| [v1.7.1, stable](https://github.com/M4D135/ScanCam/releases/tag/v1.7.1) | 2026-12-04 16:38:32 | 833044659 | [ScanCam-1.7.1.apk](https://github.com/M4D135/ScanCam/releases/download/v1.7.1/ScanCam-1.7.1.apk) | 801 325 | 1.7.1 | 10701 |
| [v1.7.2, stable](https://github.com/M4D135/ScanCam/releases/tag/v1.7.2) | 2026-12-04 18:45:25 | 833501086 | [ScanCam-1.7.2.apk](https://github.com/M4D135/ScanCam/releases/download/v1.7.2/ScanCam-1.7.2.apk) | 802 477 | 1.7.2 | 10702 |
| [android-preview, préversion](https://github.com/M4D135/ScanCam/releases/tag/android-preview) | 2026-12-04 22:24:50 | 834223681 | [ScanCam-1.7.2.apk](https://github.com/M4D135/ScanCam/releases/download/android-preview/ScanCam-1.7.2.apk) | 807 129 | 1.7.2 | 10702 |

Valeurs communes réellement lues : paquet **`fr.estrasse.scancam`**, `minSdkVersion` **26**, `targetSdkVersion` **36**, `compileSdkVersion` **36**. Aucun de ces cinq fichiers n'utilise le suffixe `.debug`.

### Empreintes SHA-256 des fichiers complets

| Asset / canal | SHA-256 calculé et confirmé par le digest GitHub |
|---|---|
| 1.6.0 stable | `849378ceea23a61f130bf41d8861f9198928de5846add5e66cd69c3d3c46d206` |
| 1.7.0 stable | `f64b833d73fe4fcdf3d546d54bb3d755b9dbff409bde525a13870705b607d9c7` |
| 1.7.1 stable | `f269d196577cd275724d5710363640978c1f6e5e8c8d0b7b584497c20f8305c9` |
| 1.7.2 stable | `529e343f4ff194b39799f069ffabe2d3c944451b5f0de0cf20e571ad127d8c3c` |
| 1.7.2 android-preview | `77179c33f5142912231b844be4b62ae980caa6f63c4d2283760f6e9451b16ddd` |

Les deux noms `ScanCam-1.7.2.apk` doivent toujours être accompagnés de leur canal et de leur empreinte. Les copies de travail ont été nommées `v1.7.2--ScanCam-1.7.2.apk` et `android-preview--ScanCam-1.7.2.apk` pour éviter leur écrasement mutuel.

## 2. Certificat et schémas de signature vérifiés

La commande `apksigner verify --verbose --print-certs` des **Android SDK Build Tools 36.0.0** a retourné `Verifies`, code de sortie **0**, pour chacun des cinq APK. Elle a trouvé **un seul signataire**, identique pour tous.

| Propriété publique | Valeur observée |
|---|---|
| Sujet du certificat | `CN=ScanCam, O=estrasse.fr, C=FR` |
| SHA-256 du certificat | `fca795e784bb16ecab133f6f976d6f3dfac0636ef5e42a364bfc191dc23aa786` |
| Algorithme et taille de la clé publique | RSA, 4096 bits |
| SHA-256 de la clé publique | `e53450c5198bed17a7d90749ceef18cb5399f814f0f53b6cda618679c4058811` |

Cette empreinte de certificat correspond à celle déjà consignée dans [SIGNING-REMEDIATION.md](SIGNING-REMEDIATION.md). Lire et vérifier ce certificat public ne nécessite pas la clé privée. La vérification cryptographique d'un APK ne résout pas l'exposition historique traitée par ce plan.

| Contrôle `apksigner` | Résultat pour les cinq APK |
|---|---|
| v1 / JAR | `false` |
| v2 | **`true`** |
| v3 | `false` |
| v3.1 | `false` |
| v4 | `false` ; aucun fichier externe `.idsig` fourni à la vérification |
| SourceStamp | `false` |

Les fichiers inspectés démontrent donc une signature v2 valide et ne démontrent pas de lignée de rotation v3/v3.1. Le résultat v4 est limité à ces fichiers : ce schéma utilise un `.idsig` externe, absent des assets listés. Il ne faut pas transformer ce constat en affirmation sur d'éventuels fichiers privés ou une future stratégie de signature. [Référence officielle : apksigner](https://developer.android.com/tools/apksigner).

### Permission dépendant d'une signature

Les manifestes des cinq APK listent `CAMERA`, `VIBRATE` et `fr.estrasse.scancam.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. Une lecture XML du manifeste compilé des **deux APK 1.7.2** confirme que cette dernière permission est déclarée avec `protectionLevel=0x2`, soit `signature`. Cela identifie un point à vérifier lors d'une future qualification de changement de certificat ; aucune application externe dépendante n'a été identifiée dans cet audit. [Définition Android des permissions de type signature](https://developer.android.com/guide/topics/manifest/permission-element).

## 3. Ambiguïté entre stable et préversion 1.7.2

La release stable indique `target_commitish=ba3ed907534a0efe0d41873a63eb4994bc3f663c` ; `android-preview` indique `632ba886adbf6c5f7fe80c98fcf8af3988b11955`. Ce sont les métadonnées des releases, pas une preuve indépendante de reconstruction depuis ces commits.

La comparaison SHA-256 du **contenu décompressé de chaque entrée ZIP** des deux APK trouve les mêmes noms d'entrées et un seul contenu différent : `assets/index.html`. Les autres entrées comparées, dont le manifeste et les fichiers natifs, ont un contenu identique. Ce contrôle ne compare pas le bloc de signature APK situé hors des entrées ZIP.

| HTML embarqué | SHA-256 de `assets/index.html` |
|---|---|
| 1.7.2 stable | `c152b936a96de642a2bf37cd6bc5f66609bbf8a599debc1bb263f2e834e61b7c` |
| 1.7.2 android-preview | `e7f58e181344706a7b9c7860c3b26daec801c3bb84bc1565a031368d8bbeab16` |

Conséquences établies ou limitées :

- Le nom affiché **1.7.2**, le code **10702**, le paquet et le certificat ne permettent pas à eux seuls d'identifier le contenu installé. Il faut relever le canal d'origine et, si nécessaire, l'empreinte du fichier réellement installé.
- Le libellé GitHub « préversion » ne crée pas une application distincte. Les deux APK portent le même identifiant ; ils occupent donc le même emplacement d'application dans un même profil Android. Ce n'est pas le candidat `.debug` indépendant de 1.8.0.
- L'égalité des codes ne démontre ni quel APK a été installé en premier, ni un remplacement effectif, ni une migration réussie. Android exige notamment un paquet identique, un certificat compatible et un code supérieur ou égal ; ces conditions seules ne prouvent pas qu'un parcours a été exécuté.
- Pour le critère de version de Google Play, une version disponible est plus récente lorsque son code est **strictement supérieur**. Deux codes 10702 ne distinguent donc pas un nouvel incrément. Cela ne présume pas que ScanCam soit publié ou configuré dans Play.

Source de ces règles générales : [How app updates work](https://developer.android.com/google/play/app-updates). Aucun appareil ni historique d'installation n'a été observé pour établir un parcours réel stable → préversion ou préversion → stable.

## 4. Candidat 1.8.0 : version et limite de mise à jour

Le candidat qualifié référencé dans [VALIDATION.md](VALIDATION.md) a été téléchargé de nouveau : [CI 47448875342](https://github.com/M4D135/ScanCam/actions/runs/47448875342), commit `25a6a80acffd3589e7aba8d17e9a577ebfc7efb8`, [artefact Android 15902220697](https://github.com/M4D135/ScanCam/actions/runs/47448875342/artifacts/15902220697).

L'archive compte **64 797 863 octets** ; son SHA-256 calculé, identique au digest GitHub, est `fcadc63c2c4404a4b3575b4bff0025f30249063a65b6062b842e26e6484a87fa`. L'API indique une expiration de cet artefact le **2027-03-04 à 23:42:30 UTC** ; les preuves durables doivent conserver les empreintes et une copie du candidat dans le circuit de livraison prévu.

Les deux APK ont été inspectés directement, sans reconstruction :

| APK dans l'artefact | Paquet compilé | Version / code | SDK min / cible | Octets | Signature observée |
|---|---|---|---|---:|---|
| `app-release-unsigned.apk` | `fr.estrasse.scancam` | **1.8.0 / 10800** | 26 / 36 | 44 103 690 | Non signé ; `apksigner` retourne 1, `DOES NOT VERIFY`, `Missing META-INF/MANIFEST.MF` |
| `app-debug.apk` | `fr.estrasse.scancam.debug` | **1.8.0 / 10800** | 26 / 36 | 48 108 672 | v2 valide, identité Android Debug distincte |

| Fichier | SHA-256 calculé |
|---|---|
| APK release non signé | `0c2da2642c450d0c56ea0d90011213ec748037885830efc1106b9851520fddfc` |
| APK debug | `288c3e714fd5c58dfb63e756a16132697973cfe8f85265bea3f9e5b4575bc636` |
| AAB release présent dans l'archive | `77cdabc2ce96345fd2f7b4d4bcccccd42c81b1031d643c6ac2a88077eaa1785b` |

L'AAB compte **20 658 649 octets**. Son empreinte recalculée correspond au rapport `artifacts/android-audit/audit.json` embarqué, qui le qualifie de candidat non signé. Le `versionCode` ci-dessus a été lu directement dans les **APK** ; cet inventaire ne présente pas le rapport de CI comme une seconde lecture indépendante du manifeste protobuf de l'AAB.

Le certificat public du candidat debug a pour SHA-256 `2d11aebd78ca0f9e523a61db363e42032edc5654accfe29cf4cdd6ae3c1f68b8`, sujet `CN=Android Debug, O=Android, C=US`, RSA 2048 bits. Cette identité publique de test est versionnée pour la reproductibilité des builds. Elle reste distincte de la signature de production et ne prouve aucune compatibilité de mise à jour des APK historiques.

Le code source à HEAD concorde : `package.json` indique `1.8.0` ; `android/app/build.gradle.kts` calcule `major × 10000 + minor × 100 + patch`, soit **10800**, puis l'assigne à `versionCode`. [Source du calcul à ce commit](https://github.com/M4D135/ScanCam/blob/1cfc279183ee664198ebdfde9e4221981093696f/android/app/build.gradle.kts).

### Ce qui est acquis et ce qui reste à qualifier

| Question | Conclusion justifiée |
|---|---|
| Le candidat conserve-t-il le paquet historique ? | **Oui pour l'APK release compilé** : `fr.estrasse.scancam`. |
| Son code dépasse-t-il les APK publics recensés ? | **Oui** : 10800 > 10702 > 10701 > 10700 > 10600. Cela ne couvre pas d'éventuelles versions privées. |
| L'APK release actuel peut-il déjà mettre à jour une installation ? | **Non en l'état** : il est non signé. |
| La signature finale sera-t-elle acceptée sur les installations historiques ? | **Inconnu** : examiner le certificat final et, si applicable, la preuve de rotation, puis vérifier les versions Android réellement prises en charge. |
| L'APK debug démontre-t-il le parcours de mise à jour ? | **Non** : son paquet et son certificat sont distincts. Il permet une qualification de développement séparée. |
| Les données survivent-elles à cette future mise à jour ? | **Non démontré par cet inventaire** : il faut une installation de départ identifiée, des données témoins, une sauvegarde vérifiée et un essai du candidat final sans désinstallation. |
| Google Play pourra-t-il distribuer la mise à jour ? | **Inconnu** : état de publication, propriété, Play App Signing, certificat de signature, ciblage et historique de codes non consultés. |

Ces limites appliquent les conditions Android de [mise à jour](https://developer.android.com/google/play/app-updates). Elles ne recommandent pas de réutiliser la clé historique ; le choix de remédiation reste celui de [SIGNING-REMEDIATION.md](SIGNING-REMEDIATION.md).

## 5. Données nécessaires pour fermer l'inventaire de distribution

| Canal ou propriété | Preuve disponible maintenant | Élément encore nécessaire |
|---|---|---|
| Releases GitHub listées | Cinq fichiers, versions, paquets, certificats et signatures vérifiés ci-dessus | Confirmer si d'autres fichiers ont été distribués hors de ces assets ; conserver leur provenance et leurs empreintes. |
| Appareils et profils Android existants | Aucun inventaire d'installation consulté | Pour un échantillon autorisé : OS/API, canal/installateur, paquet, versionCode, SHA-256 de l'APK installé et du certificat, données témoins. Distinguer les deux 10702 par leur contenu. |
| Diffusion privée, MDM, magasins tiers | Aucun fichier ou catalogue de ce type fourni | Relever propriétaire, versions et binaires réellement servis ; ne pas assimiler absence de preuve à absence de diffusion. |
| Google Play / Play App Signing | Aucun accès à la console ni certificat de magasin obtenu | Dans la console du propriétaire : existence de l'application, inscription à Play App Signing, certificat(s) de signature et d'envoi, éventuelle mise à niveau de clé, versions/pistes actives et codes déjà utilisés. |
| Certificat de la future production | APK release actuel non signé | Fournir le certificat public final et les fichiers signés dans le cadre de la décision de remédiation ; vérifier leur relation avec le certificat historique sans exposer de clé. |
| Permission de type signature | Permission interne relevée dans les manifestes 1.7.2 | Vérifier les dépendances éventuelles sur le parc concerné ; aucune dépendance externe n'est démontrée ici. |
| Préservation des données | Formats et migrations documentés dans [DATA-FILES.md](DATA-FILES.md) | Recette de mise à jour réelle depuis chaque contenu 1.7.2 pertinent, avec sauvegarde préalable et comparaison des données après redémarrage. |

**Clé d'envoi et clé de signature d'application sont deux rôles distincts avec Play App Signing.** Un certificat d'envoi, un APK GitHub ou le nom du paquet ne permettent pas de déduire le certificat des APK servis par Google Play. Ce point exige les éléments publics de certificat consultés dans la console du propriétaire ou les binaires effectivement servis. [Documentation officielle : signature d'application et Play App Signing](https://developer.android.com/studio/publish/app-signing).

## 6. Reproduction en lecture seule et provenance des outils

Les téléchargements, sorties texte et synthèses JSON de cette inspection ont été conservés dans le répertoire de travail `artifacts/distribution-audit/`. Les empreintes et résultats essentiels figurent dans ce document ; ce répertoire de travail n'est pas une nouvelle publication des APK et n'est pas nécessaire pour consulter les sources publiques.

Outils utilisés : Android SDK Build Tools **36.0.0**, `apksigner version` **0.9**, Java OpenJDK **21.0.13.1**. L'archive provient de [Google : build-tools_r36_linux.zip](https://dl.google.com/android/repository/build-tools_r36_linux.zip), référencée dans [l'index officiel du SDK](https://dl.google.com/android/repository/repository2-1.xml).

| Contrôle de l'archive des outils | Valeur |
|---|---|
| Taille | 63 737 259 octets |
| SHA-1 annoncé par l'index, vérifié | `b0b6376977657e8ad9b969bacf4093601da2c6fb` |
| SHA-256 calculé | `5d9ac77fb6ff43d9da518a337b4fcf8f9097113df531d99ccefe80ef7ce8250b` |

Exemple de contrôles, depuis la racine du dépôt, sur les deux fichiers déjà téléchargés sous des noms distincts. `SCANCAM_TOOLS` désigne uniquement les exécutables publics du SDK :

```sh
SCANCAM_TOOLS="$PWD/artifacts/distribution-audit/tools/android-16"
sha256sum artifacts/distribution-audit/v1.7.2--ScanCam-1.7.2.apk
sha256sum artifacts/distribution-audit/android-preview--ScanCam-1.7.2.apk
LD_LIBRARY_PATH="$SCANCAM_TOOLS/lib64" "$SCANCAM_TOOLS/aapt" dump badging artifacts/distribution-audit/v1.7.2--ScanCam-1.7.2.apk
LD_LIBRARY_PATH="$SCANCAM_TOOLS/lib64" "$SCANCAM_TOOLS/aapt" dump badging artifacts/distribution-audit/android-preview--ScanCam-1.7.2.apk
"$SCANCAM_TOOLS/apksigner" verify --verbose --print-certs artifacts/distribution-audit/v1.7.2--ScanCam-1.7.2.apk
"$SCANCAM_TOOLS/apksigner" verify --verbose --print-certs artifacts/distribution-audit/android-preview--ScanCam-1.7.2.apk
```

Ces commandes ne signent ni ne réécrivent les fichiers. Les SHA-256 des cinq APK publics ont été revérifiés après inspection et sont restés identiques.
