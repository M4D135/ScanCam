# Pont natif v2

L'objet `ScanCamHost` expose `platform`, `protocolVersion: 2` et `postMessage(string)`.
Il est injecté uniquement dans la page principale locale autorisée. Les hôtes
valident aussi chaque origine, navigation et message à la réception.

Requête : `{v:2,type:"request",id,action,...}` ; `id` correspond à
`[A-Za-z0-9._:-]{1,64}`. Actions : `capabilities`, `ocr`, `save-file`, `share-file`,
`purchase`, `restore`, `entitlement`.
Réponse : `{v:2,type:"response",id,status,...}` où status vaut `ok`, `cancelled`,
`unavailable` ou `failed`. Annulation : `{v:2,type:"cancel",id}`.
Événement de droits : `{v:2,type:"entitlement",state,owned,source,price?}`.

Capacités : `platform`, `edition` (`store`/`free`), `ocr` (booléen), `files`
(liste de MIME autorisés), `purchases` (booléen), `limits` :
`maxFileBytes=16777216`, `maxImageBytes=4194304`, `maxImagePixels=4000000`.

OCR : `mime` JPEG/PNG et `base64` d'une image droite déjà recadrée sur la visée.
Résultat : `text`, `lines:[{text,confidence?}]`. Un seul traitement ; délai maximal,
annulation et contrôle de session côté page et natif. Aucun score n'est une preuve.

Fichiers : `name`, `mime`, `base64` ou `text`. MIME : `text/csv`, `application/json`,
`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. Noms sans chemin,
taille avant décodage et après décodage, sélecteur système. Succès uniquement après
écriture ou remise effective au système ; annulation distincte d'échec.

Droits : `state` parmi `discovery`, `purchasing`, `pending`, `purchased`, `cancelled`,
`unavailable`, `revoked` ; `owned` natif, `source` parmi `store`, `legacy`, `none`.
`price` est le prix localisé du produit retourné par le magasin. Jamais de droit
déclaré par une requête de la page. Aucun reçu ni secret ne traverse le pont.
