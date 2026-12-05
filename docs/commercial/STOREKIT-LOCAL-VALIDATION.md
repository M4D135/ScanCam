# Validation locale StoreKit

## Résultat et portée

Le parcours natif d’achat du produit non consommable ScanCam a réussi dans **StoreKit Testing local dans Xcode**, lors de CI6 puis de CI7. CI7 exécute ce test seul sur une VM et un simulateur neufs. La répétition CI9 a ensuite échoué pendant la restauration. Après le correctif de fermeture du service, **CI12 valide les deux tests de cycle mais échoue pendant l’achat**, avant la restauration. Les réussites antérieures restent rattachées à leurs commits ; elles ne qualifient pas automatiquement le candidat courant.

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

Le correctif postérieur à CI9 ferme les publications et mutations, invalide les générations et garde la finalisation des transactions vérifiées du produit non consommable configuré, même reçues après fermeture. Une garde du pont empêche aussi l’envoi à une page fermée. [NativePurchasesLifecycleTests.swift](../../ios/ScanCamTests/NativePurchasesLifecycleTests.swift) suspend un catalogue, ferme le service puis libère sa réponse afin de vérifier ce cycle. L’attente de remboursement est créée après la restauration et le test local trace désormais l’entrée/sortie du véritable chargeur StoreKit. Les bornes restent inchangées. Les deux tests de cycle passent dans CI12 ; le parcours StoreKit complet reste en échec, comme décrit ci-dessous.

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

**L’attente se situe après le catalogue.** D’après l’ordre du [code d’achat](../../ios/ScanCam/NativePurchases.swift) et des traces, elle précède le retour observable de `Product.purchase()`, la publication `purchased` et la finalisation du chemin d’achat. L’origine de cette attente n’est pas établie. Les six messages génériques XPC `DownloadFailed` présents dans le journal n’identifient pas à eux seuls une erreur StoreKit ni sa cause. Aucun nouveau passage à l’identique, allongement de délai ou achat injecté par `session.buyProduct()` n’a été utilisé pour transformer ce résultat en réussite.

La lecture du démarrage montre aussi un service de l’application créé par `ScannerViewController` avant le chargement de la page, avec son propre observateur `Transaction.updates`. Le message « Page prête, pont actif » précède l’événement de trace `local session configured`. Ce chevauchement avec la préparation de `SKTestSession` mérite un diagnostic ; il ne démontre pas qu’il provoque l’échec. Aucune configuration du schéma ni source de production n’a été modifiée à partir de cette seule hypothèse.

### Tests distincts de fermeture du service

La [suite Swift ordinaire CI12, job 145603797234](https://github.com/M4D135/ScanCam/actions/runs/47497492170/job/145603797234), réussit au même commit : **12 tests effectifs réussis et un test de capture ignoré**, zéro échec. Elle exécute les deux nouveaux tests de cycle :

- `testLateCatalogueCannotPublishAfterClose`, **0,013 s** : un catalogue maintenu en attente reçoit sa réponse après `close()` ; aucun événement ni changement du snapshot n’est autorisé. Les appels ultérieurs d’achat, de restauration et de catalogue ne relancent aucune opération sur ce service fermé.
- `testClosePreservesExistingLegacyEntitlement`, **0,005 s** : la fermeture répétée conserve le droit hérité et n’émet aucun événement ni chargement de catalogue.

Ces tests apportent une preuve déterministe du comportement de fermeture qu’ils couvrent. Le journal StoreKit CI12 ne contient par ailleurs aucun callback de service après son événement `cleanup`. Cette absence observée ne prouve pas tous les scénarios de réponse StoreKit tardive ; notamment, CI12 n’a pas atteint l’achat vérifié puis sa fermeture, la restauration ou la révocation.

### Intégrité des preuves CI12

- [Artefact StoreKit 15923352207](https://github.com/M4D135/ScanCam/actions/runs/47497492170/artifacts/15923352207) : **62 442 993 octets**, SHA-256 téléchargé et vérifié `b53073ea8dcf7a1bbb733ebf7aa1ec1958752c66cc711af1b2613277dcbb40da`.
- Journal `tmp/scancam-ios-storekit.log`, SHA-256 `3178ce1ea537a8c63073e9a784d2c0f21ac3bb0d861d79ad1d60a38ecd4ba0de` ; **16 événements JSON** de transition, dont l’état au timeout et le nettoyage.
- Rapport Xcode : `Test-ScanCam-2026.12.05_08-08-54-+0000.xcresult`. Ses diagnostics texte ont également été lus ; les traces système binaires restent disponibles dans l’archive pour analyse avec les outils macOS.
- [Artefact de la suite ordinaire 15923710361](https://github.com/M4D135/ScanCam/actions/runs/47497492170/artifacts/15923710361) : SHA-256 vérifié `b0a258a8f78b6f5819472013280acfe91277bcbcc1fbcf666e40f0f855a943ba`. Son journal `tmp/scancam-ios-test.log` porte le SHA-256 `68394d3068691632d653ca00363806362ffc117541ae95be0d3c0f37a50448ea`.

La chronologie versionnée CI7 reste intacte et décrit uniquement sa réussite historique. Les résultats CI12 ne sont pas assimilés à une preuve sandbox ou à un achat de production.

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

Les artefacts GitHub sont soumis à leur durée de rétention. Les métadonnées relevées indiquent une expiration le 5 mars 2027 ; le JSON versionné conserve les références et la chronologie même après cette échéance.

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
