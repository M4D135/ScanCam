# Validation locale StoreKit

## Résultat et portée

Le parcours natif d’achat du produit non consommable ScanCam a réussi dans **StoreKit Testing local dans Xcode**, lors de CI6, CI7 puis **CI13, CI14 et CI15**. À partir de CI7, ce test s’exécute seul sur une VM et un simulateur neufs. Entre ces réussites, CI9 a échoué pendant la restauration et CI12 pendant l’achat ; CI12 a néanmoins validé les deux tests déterministes de fermeture du service. **CI13, CI14 et CI15 réussissent avec les mêmes sources natives et la même fixture que CI12.** Ces réussites ne démontrent ni la cause ni la correction des expirations antérieures. Les preuves restent rattachées à leurs commits.

La lecture ultérieure des diagnostics CI12 apporte un fait plus précis : le serveur local confirme l’achat, puis `storekitd` signale une réponse invalide lors de sa prise en charge. La cause de cette réponse invalide reste inconnue. Cette lecture reste explicitement **incomplète** : un suffixe de chemin n’est pas accepté par le parseur et la limite de sortie omet 550 événements intermédiaires ; la séquence d’achat citée est conservée. CI14 et CI15 produisent aussi deux erreurs SDK de finalisation pendant ou après le nettoyage, malgré leurs assertions réussies ; ces observations sont conservées séparément.

Le test appelle directement le service Swift de production `NativePurchases`. Il vérifie l’achat, la fin de transaction, la restauration dans une nouvelle instance du service, puis la réception d’un remboursement simulé et la révocation du droit. La fixture est locale ; son prix **0,01 USD, affiché `$0.01`, est fictif**. Il ne prouve aucun tarif réel, notamment le tarif commercial envisagé de 2,99 €.

Apple distingue cet environnement local, qui ne nécessite ni configuration App Store Connect ni compte sandbox, des essais sandbox et TestFlight. Les transactions locales sont signées par Xcode. Ces environnements de test ne débitent pas l’utilisateur. Voir la [comparaison officielle des environnements de test](https://developer.apple.com/documentation/storekit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox).

## Exécutions vérifiées

Les horaires suivants sont convertis en heure de Paris (`Europe/Paris`, UTC+1 le 5 décembre 2026). Les journaux bruts, noms de rapports et horodatages du JSON conservent leur valeur UTC d’origine. Chaque réussite représente **un test exécuté, zéro échec et aucune exclusion de ce test**.

| Preuve | CI6 | CI7 |
| --- | --- | --- |
| Run | [47492043510](https://github.com/M4D135/ScanCam/actions/runs/47492043510) | [47493731972](https://github.com/M4D135/ScanCam/actions/runs/47493731972) |
| Job | [iOS, 145586752891](https://github.com/M4D135/ScanCam/actions/runs/47492043510/job/145586752891) | [StoreKit indépendant, 145592024086](https://github.com/M4D135/ScanCam/actions/runs/47493731972/job/145592024086) |
| Commit | `f23d615e1521e33fa6771944e67f64f1f898958a` | `6fd6b84fa636f15c0a41374d71c267a172a4d896` |
| Organisation | Étape dédiée après les tests ordinaires et les trois séries de captures | Job dédié sur VM neuve, sans tests ordinaires ni captures préalables |
| Début de suite | 08:28:36,472 | 08:33:11,452 |
| Fin de suite | 08:28:41,985 | 08:33:16,032 |
| Durée du test XCTest | 5,510 s | 4,578 s |
| Appel complet d’achat natif | 2,119222 s | 1,082837 s |
| Restauration explicite | 0,187866 s | 0,244303 s |
| Résultat | Réussi | Réussi |

La durée d’achat inclut les opérations effectuées par `NativePurchases.purchase()`, dont son rafraîchissement préalable et la fin de transaction. Les durées d’opération sont calculées entre les événements `start` et `complete` des traces ; elles ne sont pas des objectifs de performance.

Les exécutions utilisent Xcode 26.2, build `17C52`, et un simulateur iPhone 17 Pro sous iOS 26.2. L’édition magasin est activée par `SCANCAM_STORE_EDITION=YES`, la signature est désactivée pour ce test de simulateur et les tests sont exécutés en série.

## Répétition CI9 : échec de restauration

Le [job StoreKit CI9, 145596772949](https://github.com/M4D135/ScanCam/actions/runs/47495236739/job/145596772949), au commit `1e1967e464c680c53d3343666e7f89cb579c42cb`, a terminé en échec : **un test, trois assertions en échec**, durée 31,250 s. La suite va de 08:44:35,437 à 08:45:06,688 en heure de Paris le 5 décembre 2026 ; les journaux bruts restent en UTC. Le test, sa fixture et `NativePurchases.swift` étaient strictement identiques à CI7, avec l’interface HTML mise à jour.

L’achat natif a terminé en 2,207759 s. Les assertions sur la transaction vérifiée `.xcode` et l’absence de transaction inachevée ont passé. La nouvelle instance a ensuite publié `purchased`, `owned=true`, `source=store`, mais l’appel complet `refresh(restore: true)` a dépassé sa borne de 20 secondes. Ce callback ne prouve pas l’achèvement de la restauration. Le remboursement n’a pas été atteint ; l’état final de nettoyage contient bien `transactions: []`.

La troisième assertion, « unwaited expectation » pour le remboursement, est secondaire : l’attente était créée avant la restauration susceptible de lever une erreur. Une notification `unavailable`, toujours `owned=true`, apparaît aussi après la fermeture. Le code autorisait notamment une publication tardive du catalogue : `close()` annulait sa tâche sans invalider sa génération. **Ce défaut de fermeture est distinct de la cause initiale du timeout, qui reste indéterminée.**

Preuve téléchargée et vérifiée : [artefact 15923005566](https://github.com/M4D135/ScanCam/actions/runs/47495236739/artifacts/15923005566), **65 949 855 octets**, SHA-256 `1021e8042607d7527c3500346954b29b04e6f9a21d29af1b6ee3c60846b9cd9d`. Le journal est `tmp/scancam-ios-storekit.log` ; le xcresult se termine par `Test-ScanCam-2026.12.05_07-41-09-+0000.xcresult`. La [preuve CI7 versionnée](evidence/storekit-ci7.json) reste inchangée et décrit sa propre réussite.

Le correctif postérieur à CI9 ferme les publications et mutations, invalide les générations et garde la finalisation des transactions vérifiées du produit non consommable configuré, même reçues après fermeture. Une garde du pont empêche aussi l’envoi à une page fermée. [NativePurchasesLifecycleTests.swift](../../ios/ScanCamTests/NativePurchasesLifecycleTests.swift) suspend un catalogue, ferme le service puis libère sa réponse afin de vérifier ce cycle. L’attente de remboursement est créée après la restauration et le test local trace désormais l’entrée/sortie du véritable chargeur StoreKit. Les bornes restent inchangées. Les deux tests de cycle passent dans CI12 ; son parcours StoreKit complet échoue, comme décrit ci-dessous.

## CI12 : fermeture vérifiée, achat encore en échec

Le [job StoreKit CI12, 145603797036](https://github.com/M4D135/ScanCam/actions/runs/47497492170/job/145603797036), au commit `6d446c2a62ec1fb82d0a05bc3cb4169e090ca11b`, compile les sources corrigées puis échoue : **un test, deux assertions en échec, zéro échec inattendu**, durée XCTest **25,609 s**. La suite va de **09:13:05,735 à 09:13:31,345**, heure de Paris le 5 décembre 2026 ; les journaux bruts restent en UTC.

Les nouvelles traces du chargeur appellent le véritable `Product.products(for:)`. Elles distinguent cette fois le chargement du catalogue de l’appel d’achat :

| Étape observée | Résultat CI12 |
| --- | --- |
| Catalogue initial | Produit trouvé, tâche non annulée ; 0,131298 s |
| État initial | `discovery`, `owned=false`, `source=none`, prix fictif `$0.01` |
| Catalogue relu avant l’achat | Produit trouvé, tâche non annulée ; 0,069895 s |
| Dernier événement du service avant timeout | `purchasing`, `owned=false`, `source=none` |
| Appel complet `purchase()` | Aucun résultat avant l’expiration de l’attente configurée à 20 s |
| Restauration et remboursement | Non atteints |
| Nettoyage local | `transactions: []` |

Au timeout, `SKTestSession` contient une transaction du produit `fr.estrasse.scancam.unlock`, identifiant `0`, état brut `1` (`SKPaymentTransactionState.purchased`), sans incident de paiement déclaré, sans attente Ask to Buy et sans remboursement. Le service n’a pourtant pas reçu de résultat d’achat observable : il n’émet ni `purchased` ni `unavailable`. L’application et sa scène sont actives, la fenêtre clé est visible, aucun contrôleur n’est présenté, `disableDialogs=true` et les achats interrompus sont désactivés. L’état d’une transaction locale ne remplace pas le retour complet du service : les assertions sur la vérification `.xcode` et les transactions inachevées n’ont pas été atteintes dans CI12.

**L’attente se situe après le catalogue.** D’après l’ordre du [code d’achat](../../ios/ScanCam/NativePurchases.swift) et des traces, elle précède le retour observable de `Product.purchase()`, la publication `purchased` et la finalisation du chemin d’achat. L’origine de cette attente n’est pas établie. Les six messages génériques XPC `DownloadFailed` présents dans le journal n’identifient pas à eux seuls une erreur StoreKit ni sa cause. Aucun délai n’a été allongé et aucun achat n’a été injecté par `session.buyProduct()`. Le passage CI13 du candidat suivant est conservé séparément ; il ne remplace pas l’échec CI12.

La lecture du démarrage montre aussi un service de l’application créé par `ScannerViewController` avant le chargement de la page, avec son propre observateur `Transaction.updates`. Le message « Page prête, pont actif » précède l’événement de trace `local session configured`. Ce chevauchement avec la préparation de `SKTestSession` mérite un diagnostic ; il ne démontre pas qu’il provoque l’échec. Aucune configuration du schéma ni source de production n’a été modifiée à partir de cette seule hypothèse.

### Tests distincts de fermeture du service

La [suite Swift ordinaire CI12, job 145603797234](https://github.com/M4D135/ScanCam/actions/runs/47497492170/job/145603797234), réussit au même commit : **12 tests effectifs réussis et un test de capture ignoré**, zéro échec. Elle exécute les deux nouveaux tests de cycle :

- `testLateCatalogueCannotPublishAfterClose`, **0,013 s** : un catalogue maintenu en attente reçoit sa réponse après `close()` ; aucun événement ni changement du snapshot n’est autorisé. Les appels ultérieurs d’achat, de restauration et de catalogue ne relancent aucune opération sur ce service fermé.
- `testClosePreservesExistingLegacyEntitlement`, **0,005 s** : la fermeture répétée conserve le droit hérité et n’émet aucun événement ni chargement de catalogue.

Ces tests apportent une preuve déterministe du comportement de fermeture qu’ils couvrent. Le journal StoreKit CI12 ne contient par ailleurs aucun callback de service après son événement `cleanup`. Cette absence observée ne prouve pas tous les scénarios de réponse StoreKit tardive ; notamment, CI12 n’a pas atteint l’achat vérifié puis sa fermeture, la restauration ou la révocation.

### Intégrité des preuves CI12

- [Artefact StoreKit 15923352207](https://github.com/M4D135/ScanCam/actions/runs/47497492170/artifacts/15923352207) : **62 442 993 octets**, SHA-256 téléchargé et vérifié `b53073ea8dcf7a1bbb733ebf7aa1ec1958752c66cc711af1b2613277dcbb40da`.
- Journal `tmp/scancam-ios-storekit.log`, SHA-256 `3178ce1ea537a8c63073e9a784d2c0f21ac3bb0d861d79ad1d60a38ecd4ba0de` ; **16 événements JSON** de transition, dont l’état au timeout et le nettoyage.
- Rapport Xcode : `Test-ScanCam-2026.12.05_08-08-54-+0000.xcresult`. Ses diagnostics texte puis ses traces système ont été lus avec les outils macOS, dans les limites décrites ci-dessous.
- [Artefact de la suite ordinaire 15923710361](https://github.com/M4D135/ScanCam/actions/runs/47497492170/artifacts/15923710361) : SHA-256 vérifié `b0a258a8f78b6f5819472013280acfe91277bcbcc1fbcf666e40f0f855a943ba`. Son journal `tmp/scancam-ios-test.log` porte le SHA-256 `68394d3068691632d653ca00363806362ffc117541ae95be0d3c0f37a50448ea`.

La chronologie versionnée CI7 reste intacte et décrit uniquement sa réussite historique. Les résultats CI12 ne sont pas assimilés à une preuve sandbox ou à un achat de production.

### Lectures macOS des diagnostics CI12

Le [diagnostic séparé, run 47500141310 et job 145612082796](https://github.com/M4D135/ScanCam/actions/runs/47500141310/job/145612082796), au commit `b1d43408c48bca65c635dfc6a5055c7925247cc3`, a téléchargé l’archive CI12 existante sans relancer le test, une application ou un simulateur. Les métadonnées GitHub, le SHA-256 du ZIP, son arborescence et l’identité exacte du journal ont été vérifiés. Xcode répond `26.2`, build `17C52`.

Ce premier diagnostic s’arrête **avant l’export et le décodage des traces système** : `/usr/bin/log help show` fournit l’aide attendue mais retourne `64`, que le script traitait comme une erreur. Son contenu complet est conservé dans `summary.json`, champ `tools[2].stderr`. Il décrit une archive positionnelle et les options `--[no-]info` et `--[no-]debug`. Le correctif du seul script admet ce retour pour l’aide, valide son contenu puis utilise la syntaxe annoncée ; la commande de décodage continue d’exiger un retour `0`.

L’[artefact diagnostic 15924321797](https://github.com/M4D135/ScanCam/actions/runs/47500141310/artifacts/15924321797), **3 482 octets**, a été téléchargé et vérifié : SHA-256 `8badaba058a1e1b834e38f509258ac5b0b80550d2d887668e61b19fdedd7a35d`. Il contient les métadonnées, la synthèse de cet arrêt et l’aide `xcresulttool`. Il n’apporte **aucun nouveau message du service StoreKit ni aucune explication causale** à l’échec d’achat CI12. L’échec du script de lecture reste distinct de l’échec natif déjà établi.

La [seconde lecture, job 145615175111 du run 47501130343](https://github.com/M4D135/ScanCam/actions/runs/47501130343/job/145615175111), au commit `5b244e734c7002a3fbf3037836304d70fcf7276d`, vérifie à nouveau la même archive CI12. L’export `xcresulttool` et la première commande `log show` terminent cette fois avec **code 0 et stderr vide**. La lecture cible toujours uniquement StoreKit entre **08:12:55 et 08:13:35 UTC** — 09:12:55 à 09:13:35 en heure de Paris — sans relancer aucun scénario natif.

Le parseur s’arrête ensuite sur `Extra data: line 78794 column 3 (char 3562537)` : la sortie de **3 562 751 octets** contient du texte supplémentaire après une première valeur JSON complète. Son SHA-256 est `d7e5eabb77237b73096273cf8f0acab7385a89fd4a11160be1189a39404148b4`. Le suffixe et les événements n’ont pas été conservés par cette version ; leur nature ne pouvait pas être déduite de la seule erreur. Le correctif suivant du parseur conserve la première valeur après validation stricte, consigne le suffixe borné et expurgé, puis maintient un état incomplet et une sortie en échec tant que ce suffixe reste inconnu. Il ne change ni commande ni format.

L’[artefact de seconde lecture 15924417530](https://github.com/M4D135/ScanCam/actions/runs/47501130343/artifacts/15924417530) a été téléchargé et vérifié : **4 537 octets**, SHA-256 `2e0fb5524c5d08bf500877841a073df1d35ce4919131270a30bba382f19bba95`. Les deux commandes natives réussies établissent la possibilité d’extraire ces diagnostics ; elles n’établissent pas encore la cause du timeout CI12.

### Troisième lecture : erreur native après confirmation locale

La [troisième lecture, job 145617842932 du run 47501982304](https://github.com/M4D135/ScanCam/actions/runs/47501982304/job/145617842932), au commit `d7f68e93c1f0a2956861b0ff295fe7df00259d50`, lit toujours **le même résultat CI12**, sans réexécuter le test. `xcresulttool export diagnostics` et `log show` retournent `0`, avec stderr vide. La sortie native conserve les mêmes taille et empreinte que la seconde lecture.

Le premier document JSON contient **2 550 événements correspondant au filtre StoreKit**. La limite de sortie conserve les 1 000 premiers et les 1 000 derniers : **550 événements intermédiaires sont omis**, entre les bornes retenues **09:13:07,957966 et 09:13:09,305582**, heure de Paris. La séquence d’achat ci-dessous se trouve dans la dernière fenêtre conservée. Les messages peuvent aussi porter les masquages natifs de macOS ; il ne s’agit pas d’une reproduction exhaustive des traces système.

La [sélection versionnée des événements CI12](evidence/storekit-ci12-diagnostic.json) conserve leurs champs, leurs indices dans le tableau extrait, la provenance, les empreintes, les 16 transitions du test et les limites de lecture. Les heures de ce tableau sont en **Europe/Paris** ; celles du JSON restent en UTC.

| Heure de Paris, 5 décembre 2026 | Événement natif observé |
| --- | --- |
| 09:13:06,283704 | Le service local indique que `fr.estrasse.scancam` utilise StoreKit Testing dans Xcode. |
| 09:13:09,325150 | `storekitd` ajoute le paiement du produit attendu, requête `71AF484E_SK2`. |
| 09:13:09,476726 → 09:13:09,496996 | Le serveur local reçoit la demande puis simule sa confirmation parce que les dialogues sont désactivés. |
| 09:13:09,521334 | La même requête reçoit un statut HTTP `200`. |
| 09:13:09,618111 → 09:13:09,618493 | Les couches natives annoncent successivement la réussite du paiement, sa fin et une transaction dans la réponse. |
| **09:13:09,619756** | **`storekitd` émet un Fault pour la même requête : `Invalid response for purchase intake`.** |
| 09:13:09,666265 → 09:13:09,666311 | La synchronisation locale signale `Did fail to synchronize due to missing response data`, puis enregistre une transaction inachevée. |
| 09:13:10,731764 | La même requête annonce la fin de la synchronisation serveur ; ce message ne prouve pas le retour Swift de l’achat. |
| 09:13:31,315342 → 09:13:31,322279 | Après l’expiration observée par le test, le nettoyage supprime les transactions locales. |

Ces événements localisent un échec **dans le traitement natif de la réponse d’achat locale, après le catalogue et la confirmation locale**. Ils ne révèlent ni les données invalides ou absentes, ni pourquoi `Product.purchase()` ne retourne pas au service dans la borne. L’annonce interne de fin d’une tâche StoreKit à 09:13:14,940511 n’est pas assimilée à un retour de cette API. Les autres messages de configuration ou de réseau n’établissent pas de lien causal avec ce Fault. La présence d’un observateur de l’application avant `SKTestSession`, la fermeture du service et un défaut précis du SDK restent des hypothèses non démontrées. Aucune correction du produit ou du test n’est déduite de cette lecture.

Le suffixe qui empêchait le parsing complet est désormais visible : **196 octets**, un bandeau de chemin délimité par des signes `=`, désignant le `system.logarchive` exporté. Il ne contient pas de nouveau message StoreKit. Son empreinte est `85b667acd15481668ffe9e0d29cbc02b2690ec7dbfabcef5db3056c6b4b4cbd2`. Le script conserve néanmoins le statut **`incomplete_unparsed_suffix` et un code de sortie en échec** : le premier document a été validé, mais la sortie complète n’est pas acceptée. Cette limite du diagnostic et l’échec natif d’origine restent distincts ; aucune relance du scénario n’a été faite pour ce décodage.

L’[artefact de troisième lecture 15925550056](https://github.com/M4D135/ScanCam/actions/runs/47501982304/artifacts/15925550056), **69 644 octets**, a été téléchargé et vérifié : SHA-256 `ad2b3498ae68c5082fb30d6675db558976732ce8cfe1084b0c1b11cdf5d4ba9f`. Il contient la synthèse, les métadonnées et les 2 000 événements retenus ; son expiration relevée est le 4 janvier 2027. Le JSON versionné conserve la sélection utile sans recopier l’ensemble du journal.

## CI13 : parcours complet réussi, causes antérieures ouvertes

Le [job StoreKit CI13, 145612104953](https://github.com/M4D135/ScanCam/actions/runs/47500141182/job/145612104953), au commit `b1d43408c48bca65c635dfc6a5055c7925247cc3`, réussit : **un test, zéro échec et aucune exclusion**, durée XCTest **5,499 s**. La suite va de **09:42:39,966 à 09:42:45,466**, heure de Paris le 5 décembre 2026. Le simulateur est neuf, sous iOS 26.2, avec Xcode 26.2 (`17C52`) ; aucun test ordinaire ni capture ne précède StoreKit dans ce job.

Les **29 événements** du journal établissent le parcours complet :

| Étape observée | Résultat CI13 |
| --- | --- |
| Catalogue et droits initiaux | `discovery`, `owned=false`, `source=none`, prix fictif `$0.01` ; aucune transaction |
| Achat par `NativePurchases.purchase()` | Appel complet terminé en **2,633929 s**, résultat `ok`, droit `purchased` |
| Vérification et fin de transaction | Exactement un achat non consommable ; droit vérifié avec environnement `.xcode`, sans révocation ; `Transaction.unfinished` vide |
| Restauration explicite | Nouvelle instance, appel complet `refresh(restore: true)` terminé en **0,110725 s** ; même transaction, sans achat supplémentaire |
| Remboursement local | Notification `revoked`, `owned=false`, `source=none` ; transaction locale marquée remboursée |
| Nettoyage | Services fermés, réglages réinitialisés, `transactions: []` ; aucun événement de service après `cleanup` dans ce journal |

Les trois appels au véritable chargeur `Product.products(for:)` terminent avec le produit trouvé et sans annulation : **0,089413 s** initialement, **0,034641 s** avant l’achat, puis **0,045554 s** pendant la restauration. Les limites restent **20 s** par opération et **15 s** pour le callback de remboursement. Les durées ci-dessus sont des observations de ce passage, pas des garanties de délai.

Les blobs Git de `NativePurchases.swift`, `NativeServices.swift`, `StoreKitIntegrationTests.swift`, `NativePurchasesLifecycleTests.swift` et `ScanCamLocal.storekit` ont été comparés entre CI12 et CI13 : ils sont **identiques octet pour octet**. Le nouveau candidat met notamment à jour le HTML d’accessibilité ; aucune correction d’achat n’a été introduite entre ces deux exécutions. Une alternance de réussite et d’expiration avec ces sources ne permet pas de désigner une cause SDK, de dialogue, de démarrage ou de fermeture. Les attentes CI9 dans l’appel de restauration et CI12 après le catalogue restent à expliquer par leurs propres diagnostics.

Preuves conservées :

- [Artefact StoreKit CI13 15923553786](https://github.com/M4D135/ScanCam/actions/runs/47500141182/artifacts/15923553786) : **81 504 octets**, SHA-256 téléchargé et vérifié `100f5b4e399fed08b4292b24cd5a09dcb2374ea105b7c54e497ceece2824d7da`.
- Journal `tmp/scancam-ios-storekit.log`, SHA-256 `6621f450a73816f54b154b552cff36f013479440a376cf7b2cdc74209b344792` ; résultat Xcode `Test-ScanCam-2026.12.05_08-39-04-+0000.xcresult`.
- [Synthèse et chronologie CI13 versionnées](evidence/storekit-ci13.json) : contexte, assertions, durées, empreintes des sources et les 29 événements extraits sans modification de leurs champs. La [preuve CI7](evidence/storekit-ci7.json) reste inchangée.

Cette preuve demeure locale : elle ne qualifie ni le sandbox App Store ni TestFlight, ni le pont d’achat depuis l’interface, ni un tarif ou paiement réel. L’absence de callback après `cleanup` est une observation de ce journal ; les tests déterministes de cycle apportent la vérification ciblée de la fermeture.

## CI14 et CI15 : réussites et messages SDK de nettoyage

Les deux passages suivants réussissent le même parcours local sur leur VM et leur simulateur neufs. Les cinq sources natives, de tests et de fixture comparées pour CI13 sont aussi identiques dans ces commits. Aucun délai ni critère d’achat n’a été changé.

| Preuve | CI14 | CI15 |
| --- | --- | --- |
| Job | [145615202052, run 47501130333](https://github.com/M4D135/ScanCam/actions/runs/47501130333/job/145615202052) | [145617883829, run 47501982455](https://github.com/M4D135/ScanCam/actions/runs/47501982455/job/145617883829) |
| Commit | `5b244e734c7002a3fbf3037836304d70fcf7276d` | `d7f68e93c1f0a2956861b0ff295fe7df00259d50` |
| Suite, heure de Paris | 09:56:48,076 → 09:56:56,681 | 10:05:11,005 → 10:05:15,370 |
| XCTest | 1 test, 0 échec ; **8,603 s** | 1 test, 0 échec ; **4,364 s** |
| Appel complet d’achat natif | **1,073488 s** | **0,439227 s** |
| Restauration explicite | **0,137379 s** | **0,821617 s** |
| Vérification, remboursement et nettoyage | Assertions `.xcode` et transactions inachevées passées, droit révoqué, transactions locales vidées | Mêmes assertions passées, droit révoqué, transactions locales vidées |

Ces résultats XCTest sont distincts des **deux messages SDK `Error finishing transaction: Error Domain=storekitd.Request.RequestError Code=1`** présents dans chaque journal :

- **CI14 :** les messages sont horodatés **09:56:56,667186** et **09:56:56,667344**, heure de Paris. Le premier s’insère au milieu de l’impression JSON `cleanup`, le second suit immédiatement cette impression. Le résultat XCTest réussi est ensuite écrit à 09:56:56,681. Le journal fournit 28 événements JSON complets sur une ligne ; les deux fragments adjacents du dernier événement, séparés par ce message SDK, donnent `cleanup` avec `transactions: []`. Cette reconstitution explicitement identifiée ne modifie aucun caractère des fragments, et les lignes originales restent dans le journal vérifié.
- **CI15 :** les 29 événements JSON sont complets. Les erreurs SDK apparaissent à **10:05:15,449865** et **10:05:15,472838**, après le `cleanup` vide et après la ligne de succès de la suite à 10:05:15,370.

Le `defer` du test appelle, dans cet ordre, `close()` sur ses services, `clearTransactions()`, `resetToDefaultState()`, puis imprime `cleanup`. Les lignes d’erreur sont donc observées pendant ou après cette dernière impression, sans mesure individuelle de la fin des opérations internes au SDK. Dans le service, le callback de révocation précède l’attente `transaction.finish()` de l’observateur : la réception de ce callback ne mesure pas à elle seule la fin de toutes les finalisations. Les identifiants des messages SDK ne permettent pas d’attribuer avec certitude ces deux erreurs à un observateur ou à une transaction précis. Aucun callback du service n’apparaît après `cleanup` dans ces journaux.

Cette chronologie rend les messages de nettoyage visibles sans les transformer en cause des timeouts CI9 ou CI12, ni en échec des assertions d’achat ou de restauration déjà terminées. Aucune source de production, borne ou assertion n’a été modifiée à partir de cette observation.

Preuves téléchargées et vérifiées :

- **CI14 :** [artefact 15923909975](https://github.com/M4D135/ScanCam/actions/runs/47501130333/artifacts/15923909975), **82 893 octets**, SHA-256 `23547165f6b9f01b24b1464a7e73aebf38db6a8abe6f848ba37cb41534e3f20f`. Journal `tmp/scancam-ios-storekit.log`, SHA-256 `3606a59b42ba7d3eb9c4130c9a6aa08c6611dd5b22559fb96e85f9517c7fd37f` ; xcresult `Test-ScanCam-2026.12.05_08-52-17-+0000.xcresult`.
- **CI15 :** [artefact 15925167356](https://github.com/M4D135/ScanCam/actions/runs/47501982455/artifacts/15925167356), **82 545 octets**, SHA-256 `25bf6d6b950951c9b14e45c91ac047269c10f58e182afeccf462bb894b523b1d`. Journal `tmp/scancam-ios-storekit.log`, SHA-256 `9d425a9f98eca473e48e043193dcb2dd655158341435072a6518b7796691487d` ; xcresult `Test-ScanCam-2026.12.05_09-01-26-+0000.xcresult`.

La preuve JSON détaillée CI13 reste la référence d’un parcours réussi ; les nouveaux diagnostics sélectionnés CI12 documentent son échec sans le remplacer par une réussite ultérieure.

## Assertions passées dans CI6 et CI7

Le scénario est défini dans [StoreKitIntegrationTests.swift](../../ios/ScanCamTests/StoreKitIntegrationTests.swift), avec la [fixture ScanCamLocal.storekit](../../ios/ScanCamTests/Fixtures/ScanCamLocal.storekit). Il utilise le produit `fr.estrasse.scancam.unlock`, de type non consommable, et crée les services avec `legacy: false`.

1. **État initial.** La session est réinitialisée et vidée. Le catalogue local charge un prix non vide. Le service reste `discovery`, `owned=false`, `source=none`, sans transaction.
2. **Achat réel du service natif.** Le test appelle `NativePurchases.purchase()`, qui appelle l’API StoreKit de production. L’opération retourne `ok` ; le service devient `purchased`, `owned=true`, `source=store`. La session contient exactement une transaction du produit attendu, à l’état acheté. `SKTestSession.buyProduct()` n’est pas utilisé pour accorder le droit.
3. **Vérification et finalisation.** `Transaction.currentEntitlements` fournit une transaction vérifiée, non consommable, sans révocation, dont l’environnement est `.xcode`. `Transaction.unfinished` est ensuite vide.
4. **Restauration.** Le premier service est fermé. Un nouveau service démarre sans droit, puis `refresh(restore: true)` appelle `AppStore.sync()` et retrouve le droit. La session conserve le même identifiant de transaction, sans achat supplémentaire.
5. **Révocation.** `SKTestSession.refundTransaction(identifier:)` simule le remboursement. L’observateur du nouveau service reçoit `revoked`, `owned=false`, `source=none` ; la transaction locale porte une date d’annulation.
6. **Nettoyage.** Les services sont fermés, les transactions supprimées et les réglages de session réinitialisés. Dans les deux traces, le dernier événement `cleanup` contient `transactions: []`.

Les opérations asynchrones gardent leur borne de **20 secondes**, et l’attente de notification de révocation sa borne de **15 secondes**. Une expiration fait échouer le test. Aucune borne n’a été allongée pour obtenir ces réussites.

Les traces confirment avant chaque achat : application active, scène au premier plan, fenêtre clé visible, aucun contrôleur présenté, `disableDialogs=true`, `askToBuyEnabled=false`, `interruptedPurchasesEnabled=false`. La [documentation Apple de SKTestSession](https://developer.apple.com/documentation/storekittest/sktestsession) précise que les sessions partagent un environnement et recommande l’exécution en série. Le nettoyage est placé dans un `defer`, et son résultat est constaté dans les deux passages.

## Preuves conservées et intégrité

### CI7 : archive StoreKit distincte

- [Artefact 15921654810](https://github.com/M4D135/ScanCam/actions/runs/47493731972/artifacts/15921654810), nom `ScanCam-ios-storekit-6fd6b84fa636f15c0a41374d71c267a172a4d896` ; [métadonnées GitHub](https://api.github.com/repos/M4D135/ScanCam/actions/artifacts/15921654810).
- ZIP : **81 733 octets** ; SHA-256 téléchargé et vérifié : `33b935e636717037c6e43aa69f77f928ecaf866b1ca38e378ae497437c21d296`.
- Journal dans l’archive : `tmp/scancam-ios-storekit.log`.
- Rapport Xcode : `Users/runner/work/ScanCam/ScanCam/build/sim/Logs/Test/Test-ScanCam-2026.12.05_07-30-08-+0000.xcresult`.
- [Synthèse et chronologie CI7 versionnées](evidence/storekit-ci7.json) : contexte, identifiants, empreintes, résultats et événements JSON extraits du journal complet, sans recopier ses lignes de compilation.

### CI6 : archive iOS globale

- [Artefact 15921878209](https://github.com/M4D135/ScanCam/actions/runs/47492043510/artifacts/15921878209), nom `ScanCam-ios-candidats-f23d615e1521e33fa6771944e67f64f1f898958a` ; [métadonnées GitHub](https://api.github.com/repos/M4D135/ScanCam/actions/artifacts/15921878209).
- ZIP : **13 712 502 octets** ; SHA-256 téléchargé et vérifié : `4335cebe8ec152a828a0e3b3669611cedf1585cc7247bc765e3e690f4a1f2683`.
- Journal : `tmp/scancam-ios-storekit.log`.
- Rapport StoreKit : `Users/runner/work/ScanCam/ScanCam/build/sim/Logs/Test/Test-ScanCam-2026.12.05_07-26-21-+0000.xcresult`. L’autre xcresult de cette archive correspond à la suite ordinaire.

Les fichiers du test et de la fixture sont identiques dans les deux commits, après comparaison de leur contenu :

| Fichier | SHA-256 commun à CI6 et CI7 |
| --- | --- |
| `StoreKitIntegrationTests.swift` | `6ef8216707a420f2bdc80aaa6d7f96ffcc66cb13dc329b32b8329322c7639c74` |
| `ScanCamLocal.storekit` | `f9d07f37653ea1e345e80183eeb20a5b6e28fbe728b0996d91ee2babdf37582c` |

Les artefacts GitHub sont soumis à leur durée de rétention. Pour les deux archives CI6 et CI7 ci-dessus, les métadonnées relevées indiquent une expiration le 5 mars 2027 ; le JSON versionné conserve les références et la chronologie même après cette échéance.

## Incident CI5 : timeout, cause indéterminée

Le [job iOS CI5, 145581721685](https://github.com/M4D135/ScanCam/actions/runs/47490442697/job/145581721685), au commit `a670161d120ea928b6e2c903c1474bf8ac7854d4`, a compilé le test et atteint l’appel d’achat après les vérifications initiales du catalogue. L’attente « Purchase the local non-consumable » a dépassé 20 secondes. XCTest a enregistré deux assertions en échec dans ce même test : expiration de l’attente, puis absence de résultat à déballer. Le test a duré 27,066 secondes.

Les traces disponibles à ce stade ne distinguaient pas l’attente du rafraîchissement interne, de `Product.purchase()` ou de `transaction.finish()`. La restauration et la révocation n’avaient pas été atteintes. Ce passage ne les valide donc pas.

Des diagnostics de transitions, d’état de scène/fenêtre et de transactions ont ensuite été ajoutés ; StoreKit a été séparé de la suite ordinaire, puis placé dans un job indépendant. CI6 et CI7 réussissent avec le véritable achat et les mêmes bornes. **La cause du timeout CI5 n’est pas établie** : ces réussites ne démontrent ni un défaut produit corrigé ni un problème précis de dialogue ou de SDK. Le [journal CI5 est conservé dans l’artefact 15920467888](https://github.com/M4D135/ScanCam/actions/runs/47490442697/artifacts/15920467888).

## Ce qui reste à qualifier

Ce rapport porte sur un test Swift hébergé dans l’application, qui appelle directement le service natif. Il ne qualifie pas encore :

- le clic depuis l’interface et le pont JavaScript jusqu’au magasin, ni la présentation réelle des dialogues de paiement ;
- la configuration du produit dans App Store Connect, son prix ou sa disponibilité par pays ;
- un achat ou une restauration dans le sandbox App Store ou TestFlight, une transaction signée par l’App Store, ou un paiement de production ;
- la restauration entre appareils ou comptes, ni le comportement hors ligne après un achat en magasin ;
- les scénarios d’achat refusé, en attente, interrompu, annulé ou Ask to Buy ;
- les achats Google Play ou Microsoft Store.

La restauration vérifiée ici concerne une nouvelle instance du service dans le même environnement local. Le droit `source=store` est l’état renvoyé par le service sous simulation ; l’assertion `.xcode` en délimite explicitement l’origine.

## Reproduire le test local

Sur macOS avec Xcode 26.2 et le simulateur iOS 26.2, reconstruire le web (`npm ci`, `npm run build`), copier `dist/ScanCam.html` vers `ios/ScanCam/Web/index.html`, puis générer le projet avec `xcodegen generate` dans `ios/`. Le dossier `Fixtures` doit rester une ressource du seul bundle `ScanCamTests`.

Depuis la racine du dépôt, remplacer `<UDID_SIMULATEUR>` par l’identifiant du simulateur choisi :

```sh
xcodebuild test \
  -project ios/ScanCam.xcodeproj \
  -scheme ScanCam \
  -destination 'id=<UDID_SIMULATEUR>' \
  -parallel-testing-enabled NO \
  -only-testing:ScanCamTests/StoreKitIntegrationTests \
  -derivedDataPath build/sim \
  SCANCAM_STORE_EDITION=YES \
  CODE_SIGNING_ALLOWED=NO
```

Le lancement CI7 correspondant est défini par le mode `storekit` de [qualify-ios.yml](../../.github/workflows/qualify-ios.yml). Le code de sortie de `xcodebuild` reste bloquant ; les journaux et xcresult sont téléversés même en cas d’échec. La [préparation officielle de StoreKit Testing dans Xcode](https://developer.apple.com/documentation/xcode/setting-up-storekit-testing-in-xcode) décrit la distinction entre fixture locale et configuration synchronisée avec App Store Connect.
