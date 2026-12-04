# Décisions produit et techniques

1. **Prix cible France : 2,99 € en achat unique**, par magasin. Téléchargement gratuit,
   découverte 1 liste/30 codes distincts stockés ; suppression libérant une place.
   Les relectures ne consomment pas un nouveau code. Cette limite est configurable
   et constitue une hypothèse produit. Prix affiché fourni par le magasin.
2. **Web et anciennes éditions gratuites conservés.** Les hôtes natifs disposent
   d'une configuration de compilation Store explicite. Aucun droit acheté n'est
   accepté du JavaScript ou de localStorage ; le pont natif gère les magasins.
   Un droit hérité est identifié séparément d'un achat.
3. **Données toujours accessibles.** Consultation, copie, export complet et
   restauration restent disponibles après quota ou révocation. Une restauration
   dépassant les limites de découverte interdit seulement les nouveaux ajouts.
4. **Schéma v2 et persistance atomique.** Une seule enveloppe localStorage rassemble
   listes et journal. Les valeurs d'origine et une copie de migration sont conservées.
   Les erreurs et versions inconnues empêchent l'écrasement. Cette solution
   synchrone s'appuie sur les plafonds existants ; sa performance WebView doit être mesurée.
5. **XLSX local sans dépendance ajoutée.** OOXML/ZIP avec cellules texte pour les
   identifiants ; refus explicite au-delà des limites Excel. Réouverture indépendante
   avec openpyxl, et non seule inspection des octets ZIP. JSON pour la fidélité totale.
6. **Pont v2 additif.** Les opérations existantes v1 sont maintenues pour les hôtes
   gratuits. Les nouvelles requêtes sont identifiées, bornées et annulables.
   Les réponses tardives ne changent jamais de liste destinataire.
7. **OCR local.** Apple Vision, ML Kit embarqué Android, Windows.Media.Ocr lorsque
   disponible. Confirmation humaine obligatoire ; aucune substitution O/0 ou I/1.
   Pas de conservation d'image de traitement. La disponibilité Windows dépend des
   langues OCR installées et de l'identité du paquet.
8. **Version candidate 1.8.0.** Aucun tag ni publication. Les statuts développé,
   construit, simulé, qualifié sur appareil et achats validés restent distincts.

Voir `NATIVE.md` et `WINDOWS.md` pour les SDK vérifiés et les limites de validation.
